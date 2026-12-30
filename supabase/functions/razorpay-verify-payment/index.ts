// Razorpay - Verify Payment Signature
// HMAC-SHA256(order_id + "|" + payment_id, KEY_SECRET) and compare to razorpay_signature.
// On success completes the payment (also done by razorpay-webhook if the browser closes).

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { completeOrderPayment } from "../_shared/orderPayment.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
function eq(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const KEY_SECRET = Deno.env.get("RAZORPAY_KEY_SECRET");
    if (!KEY_SECRET) return new Response(JSON.stringify({ error: "Razorpay secret not configured" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const body = await req.json().catch(() => ({}));
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = body ?? {};
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return new Response(JSON.stringify({ error: "Missing required fields" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey("raw", enc.encode(KEY_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`${razorpay_order_id}|${razorpay_payment_id}`));
    if (!eq(toHex(sig), String(razorpay_signature))) {
      // mark payment failed
      try {
        const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
        await admin.from("payments").update({ status: "signature_failed", payment_id: razorpay_payment_id, error_desc: "signature mismatch" }).eq("order_id", razorpay_order_id).eq("status", "created");
      } catch { /* noop */ }
      return new Response(JSON.stringify({ success: false, error: "Signature mismatch" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // If saving fails, the payment is still real: the webhook will complete it.
    let recorded = false;
    try {
      const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
      recorded = (await completeOrderPayment(admin, razorpay_order_id, razorpay_payment_id)).known;
    } catch (e) { console.error("verify update failed", e); }

    return new Response(JSON.stringify({ success: true, recorded, razorpay_order_id, razorpay_payment_id }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) {
    console.error("verify-payment error:", err);
    return new Response(JSON.stringify({ error: (err as Error).message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
