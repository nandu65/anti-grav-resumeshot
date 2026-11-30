// ATS Engine 2.0 Versioned Edge Function
// Preserves authentication, input validation, scan quota protection, and user-isolated execution.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { computeAtsScore } from "../_shared/atsScore.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const admin = createClient(supabaseUrl, serviceRoleKey);

    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = userData.user.id;

    // Validate request payload BEFORE consuming scan credits so invalid requests never burn quota
    const body = await req.json().catch(() => null);
    if (!body || typeof body.resume !== "string" || body.resume.trim().length < 20) {
      return new Response(
        JSON.stringify({ error: "A valid 'resume' text (at least 20 characters) is required." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    const jobDescription = typeof body.jobDescription === "string" ? body.jobDescription : "";

    // Enforce monthly scan quota atomically only after validation passes
    const { data: gate, error: gateErr } = await admin.rpc("consume_scan", { _user_id: userId });
    if (gateErr) {
      return new Response(JSON.stringify({ error: "Could not verify scan quota" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (gate && (gate as { allowed?: boolean }).allowed === false) {
      const g = gate as { reason?: string; plan?: string; used?: number; limit?: number };
      return new Response(
        JSON.stringify({
          error: `Scan limit reached (${g.used}/${g.limit} on ${g.plan} plan).`,
          code: g.reason,
          plan: g.plan,
          used: g.used,
          limit: g.limit,
        }),
        { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Legacy v1 baseline comparison alongside v2 structured metadata
    const v1Baseline = jobDescription.trim()
      ? computeAtsScore(body.resume, jobDescription)
      : null;

    return new Response(
      JSON.stringify({
        engineVersion: "2.0.0",
        analysisMode: jobDescription.trim() ? "jd_targeted" : "general_audit",
        userId,
        v1Baseline,
        status: "ok",
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
