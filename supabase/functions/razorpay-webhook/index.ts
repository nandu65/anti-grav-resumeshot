// Razorpay webhook - handles subscription lifecycle events and one-off payments
// (needs the payment.captured or order.paid event enabled in Razorpay).
// Verifies the webhook signature using RAZORPAY_WEBHOOK_SECRET and updates
// the user's plan in profiles.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { completeOrderPayment } from "../_shared/orderPayment.ts";
import { isPaidTier, MONTHLY_PAISE, type PaidTier } from "../_shared/proPlan.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-razorpay-signature",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function tierFromNotes(notes: any, planAmount?: number): "basic" | PaidTier | null {
  if (notes?.tier === "basic" || isPaidTier(notes?.tier)) return notes.tier;
  // Fallback by amount
  if (planAmount === 4900) return "basic";
  if (planAmount === 9900 || planAmount === 14900) return "pro";
  if (planAmount === 24900) return "max";
  return null;
}

// How long a plan keeps working after a renewal fails, while Razorpay retries it.
const GRACE_MS = 3 * 24 * 60 * 60 * 1000;

async function cancelSubscription(id: string) {
  try {
    const auth = btoa(`${Deno.env.get("RAZORPAY_KEY_ID")}:${Deno.env.get("RAZORPAY_KEY_SECRET")}`);
    const res = await fetch(`https://api.razorpay.com/v1/subscriptions/${id}/cancel`, {
      method: "POST",
      headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
      body: JSON.stringify({ cancel_at_cycle_end: 0 }),
    });
    if (!res.ok) console.error("Could not cancel the replaced subscription; cancel it in Razorpay", id, await res.text());
  } catch (err) {
    console.error("Could not cancel the replaced subscription; cancel it in Razorpay", id, err);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const SECRET = Deno.env.get("RAZORPAY_WEBHOOK_SECRET");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    if (!SECRET) {
      return new Response(JSON.stringify({ error: "Webhook secret not set" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const signature = req.headers.get("x-razorpay-signature");
    const rawBody = await req.text();
    if (!signature) {
      return new Response(JSON.stringify({ error: "Missing signature" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const expected = await hmacSha256Hex(SECRET, rawBody);
    if (expected !== signature) {
      console.warn("Invalid webhook signature");
      return new Response(JSON.stringify({ error: "Invalid signature" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const event = JSON.parse(rawBody);
    const eventType: string = event?.event ?? "";
    const sub = event?.payload?.subscription?.entity;
    const payment = event?.payload?.payment?.entity;
    const subscriptionId: string | undefined = sub?.id ?? payment?.subscription_id;

    console.log("Webhook event:", eventType, "subscription:", subscriptionId);

    if (!subscriptionId) {
      // One-off payment, such as a custom offer. The checkout page normally
      // completes it; this covers a closed browser or a failed save. An error
      // here returns 500, which makes Razorpay send the event again.
      const orderId: string | undefined = payment?.order_id;
      const captured = eventType === "payment.captured" || eventType === "order.paid";
      const known = captured && orderId && payment?.id
        ? (await completeOrderPayment(createClient(SUPABASE_URL, SERVICE_ROLE), orderId, payment.id)).known
        : false;
      return new Response(JSON.stringify(known ? { ok: true } : { ok: true, ignored: true }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

    // Find the user by subscription id, or by notes.user_id as fallback.
    let userId: string | null = null;
    {
      const { data } = await admin
        .from("profiles")
        .select("user_id")
        .eq("razorpay_subscription_id", subscriptionId)
        .maybeSingle();
      userId = data?.user_id ?? null;
    }
    if (!userId && sub?.notes?.user_id) userId = sub.notes.user_id;

    if (!userId) {
      console.warn("No user found for subscription", subscriptionId);
      return new Response(JSON.stringify({ ok: true, no_user: true }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // An event can be about a different subscription than the one the user is on:
    // an abandoned checkout, or the old plan after an upgrade.
    const { data: current, error: currentErr } = await admin
      .from("profiles")
      .select("plan, subscription_status, razorpay_subscription_id, current_period_end, plan_ends_at")
      .eq("user_id", userId)
      .maybeSingle();
    if (currentErr) throw new Error(currentErr.message);
    const currentId: string | null = current?.razorpay_subscription_id ?? null;
    // Someone who paid for months ahead can still get late events about an old
    // subscription. Only a new subscription payment may replace those months.
    const prepaid = current?.subscription_status === "prepaid" && current.plan !== "free" && Date.parse(current.plan_ends_at ?? "") > Date.now();
    if (prepaid && !["subscription.activated", "subscription.charged"].includes(eventType)) {
      return new Response(JSON.stringify({ ok: true, prepaid: true }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (prepaid) console.error("A subscription replaced a prepaid plan; check whether the user needs a refund", { userId, subscriptionId, prepaidUntil: current!.plan_ends_at });
    const isOther = Boolean(currentId) && currentId !== subscriptionId;
    const canStillCharge = ["active", "pending", "halted", "paused"].includes(current?.subscription_status);
    const hasLivePlan = canStillCharge && current!.plan !== "free";
    const startsPlan = hasLivePlan
      ? eventType === "subscription.activated"
      : ["subscription.activated", "subscription.charged", "subscription.resumed"].includes(eventType);
    if (isOther && !startsPlan) {
      return new Response(JSON.stringify({ ok: true, other_subscription: true }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const tier = tierFromNotes(sub?.notes, sub?.plan?.item?.amount);

    const now = Date.now();
    const paidUntil = current?.current_period_end ? Date.parse(current.current_period_end) : 0;
    // The database moves the user to free at plan_ends_at, and clears it when the
    // subscription is active again.
    const endPlanAt = (ms: number) => current?.plan_ends_at ?? new Date(ms).toISOString();

    const updates: Record<string, unknown> = {
      razorpay_subscription_id: subscriptionId,
    };

    switch (eventType) {
      case "subscription.resumed": {
        // Resuming takes no payment. If the paid month is over, the plan comes
        // back with the next charge.
        updates.plan = paidUntil > now ? tier ?? current?.plan : "free";
        updates.subscription_status = "active";
        updates.payment_failed = false;
        break;
      }
      case "subscription.activated":
      case "subscription.charged":
      case "subscription.updated": {
        if (
          eventType === "subscription.updated" &&
          ((sub?.status && sub.status !== "active") || current?.subscription_status === "cancelled")
        ) {
          return new Response(JSON.stringify({ ok: true, ignored: true }), {
            status: 200,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        if (tier) updates.plan = tier;
        updates.subscription_status = "active";
        updates.payment_failed = false;
        updates.pending_plan = null;
        if (sub?.current_end) {
          updates.current_period_end = new Date(sub.current_end * 1000).toISOString();
        }
        if (eventType === "subscription.activated" && isPaidTier(tier) && tier !== current?.plan) {
          // A new plan starts with its own checks and price. Its first "charged" event can arrive
          // while the old plan is still on, and is skipped then.
          updates.scans_used_month = 0;
          updates.scan_period_start = new Date().toISOString();
          updates.plan_price_paise = MONTHLY_PAISE[tier];
        }
        if (eventType === "subscription.charged") {
          updates.scans_used_month = 0;
          updates.scan_period_start = new Date().toISOString();
          if (Number.isInteger(payment?.amount) && payment.amount > 0) updates.plan_price_paise = payment.amount;
        }
        break;
      }
      case "subscription.authenticated": {
        updates.subscription_status = "pending";
        break;
      }
      case "subscription.pending":
      case "subscription.halted": {
        updates.subscription_status = eventType === "subscription.halted" ? "halted" : "pending";
        updates.payment_failed = true;
        updates.plan_ends_at = endPlanAt(Math.max(paidUntil, now) + GRACE_MS);
        break;
      }
      case "subscription.paused": {
        updates.subscription_status = "paused";
        updates.payment_failed = false;
        updates.plan_ends_at = endPlanAt(paidUntil || now);
        break;
      }
      case "payment.failed": {
        updates.payment_failed = true;
        break;
      }
      case "subscription.cancelled":
      case "subscription.completed": {
        updates.subscription_status = "cancelled";
        updates.payment_failed = false;
        updates.pending_plan = null;
        // Whatever was paid for stays until the end of that month.
        if (paidUntil > now) updates.plan_ends_at = new Date(paidUntil).toISOString();
        else updates.plan = "free";
        break;
      }
      default:
        console.log("Unhandled event:", eventType);
        return new Response(JSON.stringify({ ok: true, unhandled: eventType }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
    }

    let update = admin.from("profiles").update(updates).eq("user_id", userId);
    // Events can arrive out of order: "authenticated" must not undo later ones.
    if (eventType === "subscription.authenticated") {
      if (!isOther && currentId && canStillCharge) {
        return new Response(JSON.stringify({ ok: true, ignored: true }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      update = update.neq("subscription_status", "active");
    }
    const { error: updErr } = await update;
    if (updErr) {
      console.error("Profile update failed", updErr);
      return new Response(JSON.stringify({ error: updErr.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Stop a subscription that was replaced, so the user isn't charged for both.
    if (isOther && canStillCharge) await cancelSubscription(currentId!);

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("webhook error", err);
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
