import { supabase } from "@/integrations/supabase/client";

export type PricingVariant = "a49" | "b99" | "c149";

const SESSION_KEY = "rs_session_id_v1";

/**
 * Everyone sees the same price: the one in prices.ts, which razorpay-create-subscription charges.
 * Restart a price test only together with a server-side price per variant.
 */
export function getPricingVariant(): PricingVariant {
  return "c149";
}

function safeRandomUUID(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function getSessionId(): string {
  if (typeof window === "undefined") return "";
  let s = localStorage.getItem(SESSION_KEY);
  if (!s) {
    s = safeRandomUUID();
    localStorage.setItem(SESSION_KEY, s);
  }
  return s;
}

export async function trackPricingEvent(event: "view" | "click" | "success", tier?: string) {
  try {
    const variant = getPricingVariant();
    const session_id = getSessionId();
    const { data: userData } = await supabase.auth.getUser();
    await supabase.from("pricing_experiments").insert({
      variant,
      event,
      tier: tier ?? null,
      user_id: userData?.user?.id ?? null,
      session_id,
    });
  } catch (e) {
    // fail silently
    console.warn("A/B track failed", e);
  }
}
