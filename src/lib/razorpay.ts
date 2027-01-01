import { supabase } from "@/integrations/supabase/client";
import { getFunctionErrorBody } from "@/lib/functionError";
import { MAX_PRICE, PRO_PRICE } from "@/lib/prices";

declare global {
  interface Window {
    Razorpay: any;
  }
}

const SCRIPT_SRC = "https://checkout.razorpay.com/v1/checkout.js";

/** The server's reason for refusing a checkout, in words that make sense to a customer. */
async function checkoutError(error: unknown, data: { error?: string } | null, fallback: string): Promise<string> {
  const reason = error ? (await getFunctionErrorBody(error)).error : data?.error;
  if (reason && /not configured/i.test(reason)) {
    return "Online payments aren't available yet. You haven't been charged.";
  }
  if (reason === "Unauthorized") return "Your session has expired. Please sign in again.";
  return reason || fallback;
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if (window.Razorpay) return resolve(true);
    const existing = document.querySelector(
      `script[src="${SCRIPT_SRC}"]`,
    ) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", () => resolve(true));
      existing.addEventListener("error", () => resolve(false));
      return;
    }
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export interface PayOptions {
  /** What is being bought, when the server sets the price itself. */
  product?: "resume_pass" | "pro_pack" | "max_pack";
  /** Amount in rupees (will be converted to paise). */
  amountInRupees: number;
  currency?: string;
  receipt?: string;
  name?: string;
  description?: string;
  prefill?: { name?: string; email?: string; contact?: string };
  notes?: Record<string, string>;
  theme?: { color?: string };
}

export interface PayResult {
  success: boolean;
  /** Why the payment window ended without a payment. */
  outcome?: "failed" | "closed";
  razorpay_payment_id?: string;
  razorpay_order_id?: string;
  /** False when the payment went through but is still waiting to be recorded. */
  recorded?: boolean;
  error?: string;
}

export async function payWithRazorpay(opts: PayOptions): Promise<PayResult> {
  const loaded = await loadRazorpayScript();
  if (!loaded) {
    return { success: false, error: "Failed to load Razorpay checkout" };
  }

  const amount = Math.round(opts.amountInRupees * 100);
  if (amount < 100) {
    return { success: false, error: "Amount must be at least ₹1" };
  }

  // 1) Create order
  const { data: orderData, error: orderErr } = await supabase.functions.invoke(
    "razorpay-create-order",
    {
      body: {
        product: opts.product,
        amount,
        currency: opts.currency ?? "INR",
        receipt: opts.receipt,
        notes: opts.notes,
      },
    },
  );

  if (orderErr || !orderData?.order_id) {
    return {
      success: false,
      error: await checkoutError(orderErr, orderData, "Could not start the payment. Please try again."),
    };
  }

  // 2) Open Razorpay modal & verify on success
  return new Promise<PayResult>((resolve) => {
    let lastFailure: string | null = null;
    let paid = false;
    const rzp = new window.Razorpay({
      key: orderData.key_id,
      amount: orderData.amount,
      currency: orderData.currency,
      order_id: orderData.order_id,
      name: opts.name ?? "ResumeShot",
      description: opts.description ?? "ResumeShot",
      prefill: opts.prefill ?? {},
      notes: opts.notes ?? {},
      theme: opts.theme ?? { color: "#6366f1" },
      modal: {
        ondismiss: () => {
          if (!paid) resolve({ success: false, error: lastFailure ?? "Payment cancelled", outcome: lastFailure ? "failed" : "closed" });
        },
      },
      handler: async (response: {
        razorpay_payment_id: string;
        razorpay_order_id: string;
        razorpay_signature: string;
      }) => {
        paid = true;
        const { data: verifyData, error: verifyErr } =
          await supabase.functions.invoke("razorpay-verify-payment", {
            body: response,
          });

        const rejected = verifyErr ? (await getFunctionErrorBody(verifyErr)).error : verifyData?.error;
        if (rejected === "Signature mismatch") {
          resolve({ success: false, error: "We couldn't verify this payment. Please contact support before paying again." });
          return;
        }

        // Razorpay took the payment. If we couldn't confirm it here, the webhook records it.
        resolve({
          success: true,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_order_id: response.razorpay_order_id,
          recorded: verifyData?.recorded === true,
        });
      },
    });

    // The customer can try again in the same window, so this doesn't end the checkout.
    rzp.on("payment.failed", (resp: any) => {
      lastFailure = resp?.error?.description || "Payment failed";
    });

    rzp.open();
  });
}

// ---------- Subscriptions (autopay) ----------

export interface SubscribeOptions {
  tier: "pro" | "max";
  name?: string;
  description?: string;
  prefill?: { name?: string; email?: string; contact?: string };
  theme?: { color?: string };
}

export interface SubscribeResult {
  success: boolean;
  /** Why the payment window ended without a payment. */
  outcome?: "failed" | "closed";
  razorpay_payment_id?: string;
  razorpay_subscription_id?: string;
  error?: string;
}

export async function subscribeWithRazorpay(
  opts: SubscribeOptions,
): Promise<SubscribeResult> {
  const loaded = await loadRazorpayScript();
  if (!loaded) return { success: false, error: "Failed to load Razorpay" };

  const { data, error } = await supabase.functions.invoke(
    "razorpay-create-subscription",
    { body: { tier: opts.tier } },
  );

  if (error || !data?.subscription_id) {
    return {
      success: false,
      error: await checkoutError(error, data, "Could not start the subscription. Please try again."),
    };
  }

  return new Promise<SubscribeResult>((resolve) => {
    let lastFailure: string | null = null;
    const rzp = new window.Razorpay({
      key: data.key_id,
      subscription_id: data.subscription_id,
      name: opts.name ?? "ResumeShot",
      description:
        opts.description ?? (opts.tier === "max" ? `Max · ${MAX_PRICE}/month (autopay)` : `Pro · ${PRO_PRICE}/month (autopay)`),
      prefill: opts.prefill ?? { email: data.email },
      theme: opts.theme ?? { color: "#6366f1" },
      modal: {
        ondismiss: () =>
          resolve({ success: false, error: lastFailure ?? "Checkout cancelled", outcome: lastFailure ? "failed" : "closed" }),
      },
      handler: (response: {
        razorpay_payment_id: string;
        razorpay_subscription_id: string;
        razorpay_signature: string;
      }) => {
        // For subscriptions, plan activation is confirmed by the webhook
        // (subscription.activated / subscription.charged). The handler just
        // confirms the auth/charge succeeded client-side.
        resolve({
          success: true,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_subscription_id: response.razorpay_subscription_id,
        });
      },
    });

    // The customer can try again in the same window, so this doesn't end the checkout.
    rzp.on("payment.failed", (resp: any) => {
      lastFailure = resp?.error?.description || "Payment failed";
    });

    rzp.open();
  });
}

