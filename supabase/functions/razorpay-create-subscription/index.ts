// Creates (or fetches) a Razorpay plan for the requested tier, then creates a
// subscription for the authenticated user and returns subscription_id + key_id
// to the frontend so it can open Razorpay Checkout in subscription mode.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { getMonthlyPlanId, isPaidTier, PLAN_NAME } from "../_shared/proPlan.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

async function rzpFetch(path: string, auth: string, init?: RequestInit) {
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    ...init,
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
  });
  const data = await res.json();
  if (!res.ok) {
    console.error("Razorpay error", path, res.status, data);
    throw new Error(data?.error?.description || "Razorpay request failed");
  }
  return data;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const KEY_ID = Deno.env.get("RAZORPAY_KEY_ID");
    const KEY_SECRET = Deno.env.get("RAZORPAY_KEY_SECRET");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    if (!KEY_ID || !KEY_SECRET) {
      return new Response(JSON.stringify({ error: "Razorpay not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Auth
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userErr } = await userClient.auth.getUser(token);
    if (userErr || !userData?.user?.id) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = userData.user.id;
    const userEmail = userData.user.email ?? undefined;

    const body = await req.json().catch(() => ({}));
    const tier: unknown = body?.tier;
    if (tier === "basic") {
      return new Response(JSON.stringify({ error: "The ₹49 monthly plan is no longer sold. ₹49 now buys one resume, paid once. Refresh the page to see it." }), {
        status: 410,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!isPaidTier(tier)) {
      return new Response(JSON.stringify({ error: "Invalid tier" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
    const auth = btoa(`${KEY_ID}:${KEY_SECRET}`);

    // Don't sell someone the plan they already pay for.
    const { data: profile, error: profileErr } = await admin
      .from("profiles")
      .select("plan, subscription_status, razorpay_subscription_id, plan_ends_at")
      .eq("user_id", userId)
      .maybeSingle();
    if (profileErr) throw new Error("Could not check your current plan. Please try again.");
    if (profile?.razorpay_subscription_id && profile.plan === tier && profile.subscription_status !== "cancelled") {
      return new Response(JSON.stringify({ error: `You're already on the ${PLAN_NAME[tier]} plan. Refresh the page to see it.` }), {
        status: 409,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Max includes everything in Pro, so this would only take something away.
    if (tier === "pro" && profile?.plan === "max" && !(Date.parse(profile.plan_ends_at ?? "") <= Date.now())) {
      return new Response(JSON.stringify({ error: "You already have Max, which includes everything in Pro. To change to Pro, cancel Max and come back when it ends." }), {
        status: 409,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Autopay would start now and swallow the months they already paid for.
    if (isPaidTier(profile?.plan) && profile.subscription_status === "prepaid" && Date.parse(profile.plan_ends_at ?? "") > Date.now()) {
      const until = new Date(profile.plan_ends_at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
      return new Response(JSON.stringify({ error: `You've already paid for ${PLAN_NAME[profile.plan]} until ${until}. ${tier === profile.plan ? "You can start monthly autopay after that." : "Choose 3 months of Max instead, and your unused Pro days count towards it."}` }), {
        status: 409,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const planId = await getMonthlyPlanId(admin, tier, (path, body) => rzpFetch(path, auth, { method: "POST", body: JSON.stringify(body) }));

    // Create subscription
    const subscription = await rzpFetch("/subscriptions", auth, {
      method: "POST",
      body: JSON.stringify({
        plan_id: planId,
        total_count: 120, // 10 years; effectively until cancelled
        customer_notify: 1,
        notes: { user_id: userId, tier },
      }),
    });

    // Nothing is saved on the profile until it's paid: the webhook finds the user
    // through notes.user_id. Saving it here would replace a subscription being paid for.

    return new Response(
      JSON.stringify({
        subscription_id: subscription.id,
        key_id: KEY_ID,
        tier,
        email: userEmail,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("create-subscription error", err);
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
