import { useCallback, useState } from "react";
import { toast } from "sonner";
import { payWithRazorpay } from "@/lib/razorpay";
import { useAuth } from "@/hooks/useAuth";
import { useNotifications } from "@/hooks/useNotifications";

export { RESUME_PRICE } from "@/lib/prices";

const PRODUCTS = {
  resume_pass: { rupees: 49, description: "One resume, paid once", item: "resume" },
  pro_pack: { rupees: 349, description: "3 months of Pro, paid once", item: "pack" },
  max_pack: { rupees: 599, description: "3 months of Max, paid once", item: "max_pack" },
} as const;

/** Buys one resume, or 3 months of Pro or Max, with a single payment. `paid` is true once Razorpay took it; `ready` once it can be used. */
export function useResumePass() {
  const { user } = useAuth();
  const { refresh, recordCheckout } = useNotifications();
  const [paying, setPaying] = useState(false);

  const buy = useCallback(async (product: keyof typeof PRODUCTS = "resume_pass"): Promise<{ paid: boolean; ready: boolean }> => {
    const { rupees, description, item } = PRODUCTS[product];
    setPaying(true);
    try {
      const result = await payWithRazorpay({
        product,
        amountInRupees: rupees,
        description,
        receipt: `${item}_${Date.now()}`,
        prefill: { email: user?.email ?? undefined },
      });
      if (!result.success) {
        const saved = result.outcome ? await recordCheckout(item, result.outcome) : false;
        if (!saved && result.outcome !== "closed") toast.error(result.error || "Payment failed");
        return { paid: false, ready: false };
      }
      if (result.recorded) void refresh();
      return { paid: true, ready: result.recorded === true };
    } finally {
      setPaying(false);
    }
  }, [user?.email, refresh, recordCheckout]);

  return { buy, paying };
}
