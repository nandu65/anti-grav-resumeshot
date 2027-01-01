import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { verifyAdmin } from "../_shared/adminAuth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const ALLOWED = ["free", "basic", "pro", "max"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authResult = await verifyAdmin(req);
    if (authResult.error) {
      return new Response(JSON.stringify({ error: authResult.error }), {
        status: authResult.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { adminClient: admin } = authResult;
    const { user_id, plan } = await req.json();
    if (!user_id || typeof user_id !== "string" || !ALLOWED.includes(plan)) {
      return new Response(JSON.stringify({ error: "A user and a valid plan are required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const updates: any = { plan, updated_at: new Date().toISOString() };
    if (plan === "free") {
      updates.subscription_status = "inactive";
    } else {
      updates.subscription_status = "active";
    }
    const { error } = await admin.from("profiles").update(updates).eq("user_id", user_id);
    if (error) throw error;

    return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
