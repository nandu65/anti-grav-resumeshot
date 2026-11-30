import { assertEquals, assertExists } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { handleAtsScoreV2Request, type EdgeDbClient } from "./index.ts";
import { UserIsolatedAnalysisCache } from "../../../src/lib/ats-engine-v2/caching/analysisCache.ts";

interface MockDbState {
  flagEnabled: boolean;
  rolloutPercent: number;
  allowedPlans: string[];
  userPlan: string;
  scansRemaining: Record<string, number>;
  consumeCalls: string[];
  insertedOptimizations: Record<string, unknown>[];
  durableCache?: Record<string, Record<string, unknown>>;
}

function createMockDeps(state: MockDbState, cache = new UserIsolatedAnalysisCache()) {
  const durable = state.durableCache ?? {};
  const makeClient = (userId: string | null): EdgeDbClient => ({
    auth: {
      async getUser() {
        if (!userId) return { data: { user: null }, error: new Error("Invalid JWT") };
        return { data: { user: { id: userId } }, error: null };
      },
    },
    from(table: string) {
      return {
        select(_cols: string) {
          return {
            eq(_col: string, val: unknown) {
              return {
                eq(_col2: string, val2: unknown) {
                  return {
                    async maybeSingle() {
                      if (table === "ats_idempotency_cache") {
                        const row = durable[`${String(val)}::${String(val2)}`];
                        return { data: row ?? null, error: null };
                      }
                      return { data: null, error: null };
                    },
                  };
                },
                async maybeSingle() {
                  if (table === "feature_flags" && val === "ats_engine_v2") {
                    return {
                      data: {
                        key: "ats_engine_v2",
                        enabled: state.flagEnabled,
                        plans: state.allowedPlans,
                        rollout_percent: state.rolloutPercent,
                      },
                      error: null,
                    };
                  }
                  if (table === "profiles") {
                    return { data: { plan: state.userPlan }, error: null };
                  }
                  return { data: null, error: null };
                },
              };
            },
          };
        },
        async insert(row: Record<string, unknown>) {
          if (table === "optimizations") state.insertedOptimizations.push(row);
          return { error: null };
        },
        async upsert(row: Record<string, unknown>) {
          if (table === "ats_idempotency_cache") {
            durable[`${String(row.user_id)}::${String(row.idempotency_key)}`] = row;
          }
          return { error: null };
        },
      };
    },
    async rpc(fn: string, args: Record<string, unknown>) {
      if (fn === "consume_scan") {
        const uid = String(args._user_id);
        state.consumeCalls.push(uid);
        const rem = state.scansRemaining[uid] ?? 0;
        if (rem <= 0) {
          return {
            data: { allowed: false, reason: "limit_reached", plan: state.userPlan, used: 3, limit: 3 },
            error: null,
          };
        }
        state.scansRemaining[uid] = rem - 1;
        return { data: { allowed: true, plan: state.userPlan, used: 1, limit: 3 }, error: null };
      }
      return { data: null, error: null };
    },
  });

  return {
    envGet: (_k: string) => undefined,
    cache,
    createClients: (authHeader: string) => {
      const token = authHeader.replace("Bearer ", "").trim();
      const uid = token.startsWith("valid-") ? token.replace("valid-", "") : null;
      return { userClient: makeClient(uid), adminClient: makeClient(uid) };
    },
  };
}

const SAMPLE_RESUME = `Aarav Sharma\naarav@example.com | +91 9876543210 | Bengaluru, India\nEXPERIENCE\nSenior Software Engineer | CloudScale | Jan 2021 - Present\n- Architected microservices in Python and TypeScript serving 2M+ requests daily.\n- Deployed workloads on AWS and Kubernetes with CI/CD.\nEDUCATION\nB.Tech Computer Science | IIT Madras | 2015 - 2019\nSKILLS\nPython, TypeScript, Amazon Web Services, Kubernetes`;
const SAMPLE_JD = `Senior Backend Engineer\nRequired:\n- 3+ years Python and TypeScript\n- AWS and Kubernetes`;

Deno.test("ats-score-v2: rejects unauthenticated requests with 401", async () => {
  const deps = createMockDeps({
    flagEnabled: true, rolloutPercent: 100, allowedPlans: ["free"], userPlan: "free",
    scansRemaining: {}, consumeCalls: [], insertedOptimizations: [],
  });
  const req = new Request("http://localhost/ats-score-v2", {
    method: "POST",
    body: JSON.stringify({ resume: SAMPLE_RESUME, jobDescription: SAMPLE_JD }),
  });
  const res = await handleAtsScoreV2Request(req, deps);
  assertEquals(res.status, 401);
});

Deno.test("ats-score-v2: enforces feature flag server-side (403 when disabled)", async () => {
  const deps = createMockDeps({
    flagEnabled: false, rolloutPercent: 0, allowedPlans: ["free"], userPlan: "free",
    scansRemaining: { u1: 3 }, consumeCalls: [], insertedOptimizations: [],
  });
  const req = new Request("http://localhost/ats-score-v2", {
    method: "POST",
    headers: { Authorization: "Bearer valid-u1", "Content-Type": "application/json" },
    body: JSON.stringify({ resume: SAMPLE_RESUME, jobDescription: SAMPLE_JD }),
  });
  const res = await handleAtsScoreV2Request(req, deps);
  assertEquals(res.status, 403);
  assertEquals(deps.createClients("Bearer valid-u1") !== null, true);
});

Deno.test("ats-score-v2: invalid & oversized inputs fail (400/413) WITHOUT consuming scan credits", async () => {
  const state: MockDbState = {
    flagEnabled: true, rolloutPercent: 100, allowedPlans: ["free"], userPlan: "free",
    scansRemaining: { u1: 3 }, consumeCalls: [], insertedOptimizations: [],
  };
  const deps = createMockDeps(state);

  const shortReq = new Request("http://localhost/ats-score-v2", {
    method: "POST",
    headers: { Authorization: "Bearer valid-u1", "Content-Type": "application/json" },
    body: JSON.stringify({ resume: "too short", jobDescription: SAMPLE_JD }),
  });
  const shortRes = await handleAtsScoreV2Request(shortReq, deps);
  assertEquals(shortRes.status, 400);
  assertEquals(state.consumeCalls.length, 0);

  const hugeReq = new Request("http://localhost/ats-score-v2", {
    method: "POST",
    headers: { Authorization: "Bearer valid-u1", "Content-Type": "application/json" },
    body: JSON.stringify({ resume: "A".repeat(85_000), jobDescription: SAMPLE_JD }),
  });
  const hugeRes = await handleAtsScoreV2Request(hugeReq, deps);
  assertEquals(hugeRes.status, 413);
  assertEquals(state.consumeCalls.length, 0);
});

Deno.test("ats-score-v2: returns authoritative V2 scores, ignores client-sent scores, enforces idempotency & cross-user cache isolation", async () => {
  const state: MockDbState = {
    flagEnabled: true, rolloutPercent: 100, allowedPlans: ["free"], userPlan: "free",
    scansRemaining: { u1: 2, u2: 1 }, consumeCalls: [], insertedOptimizations: [],
  };
  const cache = new UserIsolatedAnalysisCache();
  const deps = createMockDeps(state, cache);

  // 1. User 1 first request (includes tampered client score=100)
  const req1 = new Request("http://localhost/ats-score-v2", {
    method: "POST",
    headers: { Authorization: "Bearer valid-u1", "Content-Type": "application/json" },
    body: JSON.stringify({
      resume: SAMPLE_RESUME,
      jobDescription: SAMPLE_JD,
      scores: { jobCompatibility: { score: 100 } },
    }),
  });
  const res1 = await handleAtsScoreV2Request(req1, deps);
  assertEquals(res1.status, 200);
  const body1 = await res1.json();
  assertEquals(body1.engineVersion, "2.1.0");
  assertExists(body1.scores.jobCompatibility);
  assertExists(body1.scores.atsReadiness);
  assertExists(body1.scores.recruiterQuality);
  assertEquals(body1.scores.jobCompatibility.score < 100, true);
  assertEquals(state.consumeCalls.length, 1);
  assertEquals(state.insertedOptimizations.length, 1);
  assertEquals(state.insertedOptimizations[0].engine_version, "2.1.0");

  // 2. Duplicate identical request from User 1 -> cache hit, NO extra credit consumed
  const req1Dup = new Request("http://localhost/ats-score-v2", {
    method: "POST",
    headers: { Authorization: "Bearer valid-u1", "Content-Type": "application/json" },
    body: JSON.stringify({ resume: SAMPLE_RESUME, jobDescription: SAMPLE_JD }),
  });
  const res1Dup = await handleAtsScoreV2Request(req1Dup, deps);
  assertEquals(res1Dup.status, 200);
  const body1Dup = await res1Dup.json();
  assertEquals(body1Dup.performance.cacheHit, true);
  assertEquals(state.consumeCalls.length, 1);

  // 3. Same resume/JD from User 2 -> MUST NOT hit User 1 cache
  const req2 = new Request("http://localhost/ats-score-v2", {
    method: "POST",
    headers: { Authorization: "Bearer valid-u2", "Content-Type": "application/json" },
    body: JSON.stringify({ resume: SAMPLE_RESUME, jobDescription: SAMPLE_JD }),
  });
  const res2 = await handleAtsScoreV2Request(req2, deps);
  assertEquals(res2.status, 200);
  const body2 = await res2.json();
  assertEquals(body2.performance.cacheHit, false);
  assertEquals(state.consumeCalls.length, 2);

  // 4. User 2 second (different) request -> quota exhausted (402)
  const req2Over = new Request("http://localhost/ats-score-v2", {
    method: "POST",
    headers: { Authorization: "Bearer valid-u2", "Content-Type": "application/json" },
    body: JSON.stringify({ resume: SAMPLE_RESUME + "\nExtra", jobDescription: SAMPLE_JD }),
  });
  const res2Over = await handleAtsScoreV2Request(req2Over, deps);
  assertEquals(res2Over.status, 402);
});

Deno.test("ats-score-v2: durable DB idempotency survives cold-start / new instance without burning scan credits", async () => {
  const durableCache: Record<string, Record<string, unknown>> = {};
  const state: MockDbState = {
    flagEnabled: true, rolloutPercent: 100, allowedPlans: ["free"], userPlan: "free",
    scansRemaining: { u1: 1 }, consumeCalls: [], insertedOptimizations: [], durableCache,
  };

  // Cold instance 1
  const res1 = await handleAtsScoreV2Request(
    new Request("http://localhost/ats-score-v2", {
      method: "POST",
      headers: { Authorization: "Bearer valid-u1", "Content-Type": "application/json" },
      body: JSON.stringify({ resume: SAMPLE_RESUME, jobDescription: SAMPLE_JD }),
    }),
    createMockDeps(state, new UserIsolatedAnalysisCache())
  );
  assertEquals(res1.status, 200);
  assertEquals(state.consumeCalls.length, 1);
  assertExists(state.insertedOptimizations[0].v2_result);
  assertEquals(state.insertedOptimizations[0].scoring_config_version, "2.1.0");

  // Cold instance 2 (empty in-memory cache) hits durableCache & consumes 0 credits
  const res2 = await handleAtsScoreV2Request(
    new Request("http://localhost/ats-score-v2", {
      method: "POST",
      headers: { Authorization: "Bearer valid-u1", "Content-Type": "application/json" },
      body: JSON.stringify({ resume: SAMPLE_RESUME, jobDescription: SAMPLE_JD }),
    }),
    createMockDeps(state, new UserIsolatedAnalysisCache())
  );
  assertEquals(res2.status, 200);
  const body2 = await res2.json();
  assertEquals(body2.performance.cacheHit, true);
  assertEquals(state.consumeCalls.length, 1);
});

Deno.test("ats-score-v2: atomic reservation prevents double-charge on simultaneous identical requests & invalidates on AI config change", async () => {
  const atomicStore = new Map<string, { status: "reserved" | "completed"; v2_result: Record<string, unknown> | null }>();
  let consumeCount = 0;

  const createConcurrentDeps = (cache: UserIsolatedAnalysisCache, withAi: boolean): Parameters<typeof handleAtsScoreV2Request>[1] => ({
    envGet: (k: string) => (k === "ATS_ENGINE_V2_ROLLOUT_PERCENT" ? "100" : undefined),
    cache,
    aiProvider: withAi
      ? { enrichAnalysis: async () => ({ inputTokens: 12, outputTokens: 8, costInr: 0.01 }) }
      : undefined,
    createClients: (authHeader: string | null) => {
      const uid = authHeader?.includes("valid-u1") ? "11111111-1111-1111-1111-111111111111" : null;
      return {
        userClient: {
          auth: { getUser: async () => ({ data: { user: uid ? { id: uid } : null }, error: uid ? null : { message: "bad" } }) },
          from: () => ({
            select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }),
            insert: async () => ({ error: null }),
          }),
          rpc: async () => ({ data: null, error: null }),
        },
        adminClient: {
          auth: { getUser: async () => ({ data: { user: null }, error: null }) },
          from: (_t: string) => ({
            select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { enabled: true, rollout_percent: 100 }, error: null }) }) }),
            insert: async () => ({ error: null }),
          }),
          rpc: async (fn: string, params: Record<string, unknown>) => {
            if (fn === "reserve_ats_idempotency") {
              const k = `${params._user_id}:${params._idempotency_key}`;
              const existing = atomicStore.get(k);
              if (!existing) {
                atomicStore.set(k, { status: "reserved", v2_result: null });
                return { data: { outcome: "acquired", v2_result: null }, error: null };
              }
              if (existing.status === "completed") {
                return { data: { outcome: "hit", v2_result: existing.v2_result }, error: null };
              }
              return { data: { outcome: "in_flight", v2_result: null }, error: null };
            }
            if (fn === "complete_ats_idempotency") {
              const k = `${params._user_id}:${params._idempotency_key}`;
              atomicStore.set(k, { status: "completed", v2_result: params._v2_result as Record<string, unknown> });
              return { data: null, error: null };
            }
            if (fn === "release_ats_idempotency") {
              const k = `${params._user_id}:${params._idempotency_key}`;
              atomicStore.delete(k);
              return { data: null, error: null };
            }
            if (fn === "consume_scan") {
              consumeCount++;
              return { data: { allowed: true, used: consumeCount, limit: 10, plan: "starter" }, error: null };
            }
            return { data: null, error: null };
          },
        },
      };
    },
  });

  // Two simultaneous identical requests on separate backend instances
  const [r1, r2] = await Promise.all([
    handleAtsScoreV2Request(
      new Request("http://localhost/ats-score-v2", {
        method: "POST",
        headers: { Authorization: "Bearer valid-u1", "Content-Type": "application/json" },
        body: JSON.stringify({ resume: SAMPLE_RESUME, jobDescription: SAMPLE_JD }),
      }),
      createConcurrentDeps(new UserIsolatedAnalysisCache(), false)
    ),
    handleAtsScoreV2Request(
      new Request("http://localhost/ats-score-v2", {
        method: "POST",
        headers: { Authorization: "Bearer valid-u1", "Content-Type": "application/json" },
        body: JSON.stringify({ resume: SAMPLE_RESUME, jobDescription: SAMPLE_JD }),
      }),
      createConcurrentDeps(new UserIsolatedAnalysisCache(), false)
    ),
  ]);

  assertEquals(r1.status, 200);
  assertEquals(r2.status, 200);
  assertEquals(consumeCount, 1);

  // Changing AI enrichment configuration MUST invalidate cache key
  const r3 = await handleAtsScoreV2Request(
    new Request("http://localhost/ats-score-v2", {
      method: "POST",
      headers: { Authorization: "Bearer valid-u1", "Content-Type": "application/json" },
      body: JSON.stringify({ resume: SAMPLE_RESUME, jobDescription: SAMPLE_JD }),
    }),
    createConcurrentDeps(new UserIsolatedAnalysisCache(), true)
  );
  assertEquals(r3.status, 200);
  assertEquals(consumeCount, 2);
});
