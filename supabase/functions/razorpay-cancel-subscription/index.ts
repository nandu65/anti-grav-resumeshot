// Cancels the authenticated user's active Razorpay subscription.
// `cancel_at_cycle_end: 1` lets them keep access until the period ends.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const KEY_ID = Deno.env.get("RAZORPAY_KEY_ID");
    const KEY_SECRET = Deno.env.get("RAZORPAY_KEY_SECRET");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ") || !KEY_ID || !KEY_SECRET) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const token = authHeader.replace("Bearer ", "");
    const { data: userData } = await userClient.auth.getUser(token);
    const userId = userData?.user?.id as string | undefined;
    if (!userId) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
    const { data: profile } = await admin
      .from("profiles")
      .select("razorpay_subscription_id, subscription_status, current_period_end")
      .eq("user_id", userId)
      .maybeSingle();

    const subId = profile?.razorpay_subscription_id;
    if (!subId) {
      return new Response(JSON.stringify({ error: "No active subscription" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Only a running subscription has a cycle to finish. The user keeps what they
    // paid for either way.
    const atCycleEnd = !["paused", "pending", "halted"].includes(profile?.subscription_status);

    const auth = btoa(`${KEY_ID}:${KEY_SECRET}`);
    const res = await fetch(
      `https://api.razorpay.com/v1/subscriptions/${subId}/cancel`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ cancel_at_cycle_end: atCycleEnd ? 1 : 0 }),
      },
    );
    const data = await res.json();
    if (!res.ok) {
      console.error("Cancel failed", data);
      return new Response(
        JSON.stringify({ error: data?.error?.description || "Cancel failed" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Razorpay only reports a cycle-end cancellation once the cycle is over, so
    // save it now. This also notifies the user.
    const paidUntil = profile?.current_period_end
      ? Date.parse(profile.current_period_end)
      : (data?.current_end ?? 0) * 1000;
    const { error: saveErr } = await admin
      .from("profiles")
      .update({
        subscription_status: "cancelled",
        payment_failed: false,
        pending_plan: null,
        ...(paidUntil > Date.now() ? { plan_ends_at: new Date(paidUntil).toISOString() } : { plan: "free" }),
      })
      .eq("user_id", userId)
      .eq("razorpay_subscription_id", subId);
    if (saveErr) console.error("Cancelled in Razorpay but not saved", subId, saveErr);

    return new Response(JSON.stringify({ ok: true, subscription: data }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("cancel-subscription error", err);
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
