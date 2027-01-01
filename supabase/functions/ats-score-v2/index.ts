// ATS Engine 2.0 Authoritative Backend Edge Function
// Shares pure TypeScript core directly with src/lib/ats-engine-v2/ (zero duplicated scoring logic).
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { runAtsEngineV2Core } from "../../../src/lib/ats-engine-v2/coreEngine.ts";
import {
  createGeminiEnrichmentProvider,
  type AiEnrichmentProvider,
} from "../../../src/lib/ats-engine-v2/ai/geminiEnrichment.ts";
import { UserIsolatedAnalysisCache } from "../../../src/lib/ats-engine-v2/caching/analysisCache.ts";
import { SCORING_CONFIG_VERSION } from "../../../src/lib/ats-engine-v2/scoring/scoringConfig.ts";
import { ATS_ENGINE_V2_VERSION } from "../../../src/lib/ats-engine-v2/types/canonical.ts";
import { failedScanMessage, refundScan, toUsedScan } from "../_shared/scanRefund.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const MAX_RESUME_CHARS = 80_000;
const MAX_JD_CHARS = 40_000;
const serverCache = new UserIsolatedAnalysisCache();

function bucket(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h) % 100;
}

/** Runs a query that is allowed to fail. Supabase queries have then() but no catch(). */
async function settle<T, F>(query: PromiseLike<T>, fallback: F): Promise<T | F> {
  try {
    return await query;
  } catch {
    return fallback;
  }
}

export interface EdgeDbClient {
  auth: {
    getUser(): Promise<{ data: { user: { id: string } | null }; error: unknown }>;
  };
  from(table: string): {
    select(cols: string): {
      eq(col: string, val: unknown): {
        eq?(col2: string, val2: unknown): {
          maybeSingle(): Promise<{ data: Record<string, unknown> | null; error: unknown }>;
        };
        maybeSingle(): Promise<{ data: Record<string, unknown> | null; error: unknown }>;
      };
    };
    insert(row: Record<string, unknown>): Promise<{ error: unknown }>;
    upsert?(row: Record<string, unknown>, opts?: { onConflict?: string }): Promise<{ error: unknown }>;
  };
  rpc(
    fn: string,
    args: Record<string, unknown>
  ): Promise<{ data: Record<string, unknown> | null; error: unknown }>;
}

export interface AtsScoreV2Deps {
  createClients: (authHeader: string) => { userClient: EdgeDbClient; adminClient: EdgeDbClient };
  envGet: (key: string) => string | undefined;
  cache?: UserIsolatedAnalysisCache;
  aiProvider?: AiEnrichmentProvider;
}

function jsonResponse(payload: unknown, status: number): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export async function handleAtsScoreV2Request(
  req: Request,
  deps: AtsScoreV2Deps
): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const { userClient, adminClient } = deps.createClients(authHeader);
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user?.id) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }
    const userId = userData.user.id;

    // 1. Server-side feature flag enforcement
    const { data: flagRow } = await adminClient
      .from("feature_flags")
      .select("key, enabled, plans, rollout_percent")
      .eq("key", "ats_engine_v2")
      .maybeSingle();

    if (flagRow) {
      const enabled = Boolean(flagRow.enabled);
      const rollout = typeof flagRow.rollout_percent === "number" ? flagRow.rollout_percent : 0;
      const allowedPlans = Array.isArray(flagRow.plans) ? (flagRow.plans as string[]) : [];
      const { data: profileRow } = await adminClient
        .from("profiles")
        .select("plan")
        .eq("user_id", userId)
        .maybeSingle();
      const userPlan = (typeof profileRow?.plan === "string" ? profileRow.plan : "free");

      if (
        !enabled ||
        (allowedPlans.length > 0 && !allowedPlans.includes(userPlan)) ||
        bucket(`${userId}:ats_engine_v2`) >= rollout
      ) {
        return jsonResponse(
          { error: "ATS Engine 2.0 is not enabled for this account.", code: "feature_disabled" },
          403
        );
      }
    }

    // 2. Server-side input validation BEFORE consuming scan quota
    const body = await req.json().catch(() => null) as Record<string, unknown> | null;
    if (!body || typeof body !== "object") {
      return jsonResponse({ error: "Invalid JSON request body." }, 400);
    }

    const hasBuilder = Boolean(body.builderData && typeof body.builderData === "object" && !Array.isArray(body.builderData));
    const resumeStr = typeof body.resume === "string" ? body.resume.trim() : "";

    if (!hasBuilder && resumeStr.length < 20) {
      return jsonResponse(
        { error: "A valid 'resume' text (at least 20 characters) or 'builderData' object is required." },
        400
      );
    }
    if (resumeStr.length > MAX_RESUME_CHARS) {
      return jsonResponse(
        { error: `Resume exceeds maximum allowed size of ${MAX_RESUME_CHARS} characters.` },
        413
      );
    }

    const jobDescription = typeof body.jobDescription === "string" ? body.jobDescription : "";
    if (jobDescription.length > MAX_JD_CHARS) {
      return jsonResponse(
        { error: `Job description exceeds maximum allowed size of ${MAX_JD_CHARS} characters.` },
        413
      );
    }

    // 3. Determine AI enrichment config + versioned idempotency key BEFORE consuming scan credit
    const geminiKey = deps.envGet("GEMINI_API_KEY");
    const lovableKey = deps.envGet("LOVABLE_API_KEY");
    const aiProvider =
      deps.aiProvider ??
      (geminiKey || lovableKey
        ? createGeminiEnrichmentProvider({ geminiApiKey: geminiKey, lovableApiKey: lovableKey })
        : undefined);
    const aiConfigVersion = aiProvider ? "gemini_enrichment_v1" : "deterministic_only";

    const activeCache = deps.cache ?? serverCache;
    const fingerprint = hasBuilder ? JSON.stringify(body.builderData) : resumeStr;
    const cacheKey = activeCache.buildKey(userId, fingerprint, jobDescription, aiConfigVersion);
    const cachedResult = activeCache.get(cacheKey, userId);
    if (cachedResult && body.forceReanalysis !== true) {
      return jsonResponse(cachedResult, 200);
    }

    let reservationAcquired = false;
    if (body.forceReanalysis !== true) {
      // Atomic DB-level reservation prevents duplicate credit consumption on simultaneous identical requests
      const reserveRes = await settle(adminClient.rpc("reserve_ats_idempotency", {
        _user_id: userId,
        _idempotency_key: cacheKey,
        _engine_version: ATS_ENGINE_V2_VERSION,
        _scoring_config_version: SCORING_CONFIG_VERSION,
        _ai_enrichment_version: aiConfigVersion,
      }), { data: null, error: { message: "rpc_unavailable" } });

      const reserveData = reserveRes?.data as { outcome?: string; v2_result?: Record<string, unknown> } | null;
      if (reserveData?.outcome === "hit" && reserveData.v2_result) {
        const stored = reserveData.v2_result;
        const perf = (stored.performance && typeof stored.performance === "object"
          ? stored.performance
          : {}) as Record<string, unknown>;
        return jsonResponse({ ...stored, performance: { ...perf, cacheHit: true } }, 200);
      }
      if (reserveData?.outcome === "in_flight") {
        // Wait briefly for in-flight peer instance to complete, then read durable result
        for (let attempt = 0; attempt < 15; attempt++) {
          await new Promise((r) => setTimeout(r, 30));
          const retryCheck = await settle(adminClient.rpc("reserve_ats_idempotency", {
            _user_id: userId,
            _idempotency_key: cacheKey,
            _engine_version: ATS_ENGINE_V2_VERSION,
            _scoring_config_version: SCORING_CONFIG_VERSION,
            _ai_enrichment_version: aiConfigVersion,
          }), { data: null });
          const retryData = retryCheck?.data as { outcome?: string; v2_result?: Record<string, unknown> } | null;
          if (retryData?.outcome === "hit" && retryData.v2_result) {
            const stored = retryData.v2_result;
            const perf = (stored.performance && typeof stored.performance === "object"
              ? stored.performance
              : {}) as Record<string, unknown>;
            return jsonResponse({ ...stored, performance: { ...perf, cacheHit: true } }, 200);
          }
        }
        return jsonResponse({ error: "Identical analysis is currently in progress. Please retry momentarily." }, 409);
      }
      if (reserveData?.outcome === "acquired") {
        reservationAcquired = true;
      } else {
        const dbCacheQuery = adminClient.from("ats_idempotency_cache").select("v2_result, expires_at").eq("user_id", userId);
        if (typeof dbCacheQuery.eq === "function") {
          const { data: durableHit } = await dbCacheQuery.eq("idempotency_key", cacheKey).maybeSingle();
          if (durableHit?.v2_result && typeof durableHit.v2_result === "object") {
            const stored = durableHit.v2_result as Record<string, unknown>;
            const perf = (stored.performance && typeof stored.performance === "object"
              ? stored.performance
              : {}) as Record<string, unknown>;
            return jsonResponse({ ...stored, performance: { ...perf, cacheHit: true } }, 200);
          }
        }
      }
    }

    let usedScan: ReturnType<typeof toUsedScan> | null = null;
    try {
      // 4. Atomic monthly scan quota check & consumption
      const usedAt = new Date().toISOString();
      const { data: gate, error: gateErr } = await adminClient.rpc("consume_scan", { _user_id: userId });
      if (gateErr) {
        if (reservationAcquired) {
          await settle(adminClient.rpc("release_ats_idempotency", { _user_id: userId, _idempotency_key: cacheKey }), null);
        }
        return jsonResponse({ error: "We couldn't see how many resume checks you have left. Please try again." }, 500);
      }
      if (gate && gate.allowed === false) {
        if (reservationAcquired) {
          await settle(adminClient.rpc("release_ats_idempotency", { _user_id: userId, _idempotency_key: cacheKey }), null);
        }
        return jsonResponse(
          {
            error: "You've used all your resume checks for now. ₹49 adds 3 more and one resume, paid once.",
            code: gate.reason,
            plan: gate.plan,
            used: gate.used,
            limit: gate.limit,
          },
          402
        );
      }

      usedScan = toUsedScan(gate, usedAt);

      // 5. Authoritative server-side ATS Engine 2.0 execution (ignores any client-sent scores)
      const result = await runAtsEngineV2Core({
        userId,
        input: hasBuilder
          ? { kind: "builder", data: body.builderData as Record<string, unknown> }
          : { kind: "text", text: resumeStr, fileName: typeof body.fileName === "string" ? body.fileName : undefined },
        jobDescription,
        aiProvider,
        aiConfigVersion,
        aiTimeoutMs: 7000,
        cache: activeCache,
      });

      // 6. Persist full immutable V2 result + summary to optimizations & complete durable idempotency
      if (body.persist !== false) {
        await settle(adminClient
          .from("optimizations")
          .insert({
            user_id: userId,
            ats_score: result.scores.jobCompatibility?.score ?? result.scores.atsReadiness.score,
            recruiter_score: result.scores.recruiterQuality?.score ?? null,
            engine_version: result.engineVersion,
            scoring_config_version: SCORING_CONFIG_VERSION,
            idempotency_key: cacheKey,
            v2_scores: {
              scoringConfigVersion: SCORING_CONFIG_VERSION,
              aiConfigVersion,
              analysisMode: result.analysisMode,
              mandatoryEligibilityStatus: result.mandatoryEligibilityStatus,
              jobCompatibility: result.scores.jobCompatibility?.score ?? null,
              atsReadiness: result.scores.atsReadiness.score,
              recruiterQuality: result.scores.recruiterQuality?.score ?? null,
            },
            v2_result: result,
            job_description: jobDescription || null,
          }), null);
      }

      if (reservationAcquired) {
        await settle(adminClient.rpc("complete_ats_idempotency", {
          _user_id: userId,
          _idempotency_key: cacheKey,
          _engine_version: result.engineVersion,
          _scoring_config_version: SCORING_CONFIG_VERSION,
          _ai_enrichment_version: aiConfigVersion,
          _v2_result: result,
        }), null);
      } else {
        const idempTable = adminClient.from("ats_idempotency_cache");
        if (typeof idempTable.upsert === "function") {
          await settle(idempTable
            .upsert(
              {
                user_id: userId,
                idempotency_key: cacheKey,
                engine_version: result.engineVersion,
                scoring_config_version: SCORING_CONFIG_VERSION,
                ai_enrichment_version: aiConfigVersion,
                status: "completed",
                v2_result: result,
              },
              { onConflict: "user_id,idempotency_key" }
            ), null);
        }
      }

      return jsonResponse(result, 200);
    } catch (innerErr) {
      if (reservationAcquired) {
        await settle(adminClient.rpc("release_ats_idempotency", { _user_id: userId, _idempotency_key: cacheKey }), null);
      }
      if (!usedScan) throw innerErr;
      console.error("ats-score-v2 failed after using a scan", innerErr);
      const refunded = await refundScan(adminClient, userId, usedScan);
      return jsonResponse({ error: failedScanMessage(refunded), code: "analysis_failed" }, 500);
    }
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : "Internal server error" },
      500
    );
  }
}

if (import.meta.main) {
  serve((req) =>
    handleAtsScoreV2Request(req, {
      envGet: (k) => Deno.env.get(k),
      createClients: (authHeader) => {
        const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
        const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
        const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
        const userClient = createClient(supabaseUrl, supabaseAnonKey, {
          global: { headers: { Authorization: authHeader } },
        }) as unknown as EdgeDbClient;
        const adminClient = createClient(supabaseUrl, serviceRoleKey) as unknown as EdgeDbClient;
        return { userClient, adminClient };
      },
    })
  );
}
