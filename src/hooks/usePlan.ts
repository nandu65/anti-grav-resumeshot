import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export type Plan = "free" | "basic" | "pro" | "max";

/** Max includes everything in Pro. */
export const hasPro = (plan: string | null | undefined) => plan === "pro" || plan === "max";

/** The signed-in person's plan. `null` until it is known, so paid features are never shown as locked by mistake. */
export function usePlan(): Plan | null {
  const { user, loading } = useAuth();
  const [plan, setPlan] = useState<Plan | null>(null);
  const userId = user?.id;

  useEffect(() => {
    if (loading) return;
    if (!userId) {
      setPlan("free");
      return;
    }
    let current = true;
    setPlan(null);
    const read = () => supabase.from("profiles").select("plan").eq("user_id", userId).maybeSingle();
    (async () => {
      let answer = await read();
      if (answer.error) answer = await read();
      if (current) setPlan((answer.data?.plan as Plan) || "free");
    })();
    return () => { current = false; };
  }, [userId, loading]);

  return plan;
}
