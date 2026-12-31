import { useCallback, useState } from "react";
import { toast } from "sonner";
import { payWithRazorpay } from "@/lib/razorpay";
import { useAuth } from "@/hooks/useAuth";
import { useNotifications } from "@/hooks/useNotifications";

export const RESUME_PRICE = "₹49";

/** Buys one resume with a single payment. `paid` is true once Razorpay took it; `ready` once it can be used. */
export function useResumePass() {
  const { user } = useAuth();
  const { refresh, recordCheckout } = useNotifications();
  const [paying, setPaying] = useState(false);

  const buy = useCallback(async (): Promise<{ paid: boolean; ready: boolean }> => {
    setPaying(true);
    try {
      const result = await payWithRazorpay({
        product: "resume_pass",
        amountInRupees: 49,
        description: "One resume, paid once",
        receipt: `resume_${Date.now()}`,
        prefill: { email: user?.email ?? undefined },
      });
      if (!result.success) {
        const saved = result.outcome ? await recordCheckout("resume", result.outcome) : false;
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
