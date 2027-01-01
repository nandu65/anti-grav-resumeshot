import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { getDevice } from "@/lib/device";
import { getFunctionErrorMessage } from "@/lib/functionError";

/** Pro tools everyone can try once. */
export interface FreeTries {
  /** The check result whose new wording was opened, or null while the try is unused. */
  rewrite: string | null;
  compare: boolean;
  skill_gap: boolean;
}

const ALL_USED: FreeTries = { rewrite: "-", compare: true, skill_gap: true };

/** Which free tries the signed-in person has used. `null` until it is known. Only asks when `wanted`. */
export function useFreeTries(wanted: boolean) {
  const { user, loading } = useAuth();
  const userId = user?.id;
  const [tries, setTries] = useState<FreeTries | null>(null);

  useEffect(() => {
    if (!wanted || loading) return;
    // Without an answer the tool stays locked, as it was before there were free tries.
    if (!userId) { setTries(ALL_USED); return; }
    let current = true;
    setTries(null);
    Promise.resolve(supabase.rpc("my_free_tries"))
      .then(({ data, error }) => { if (current) setTries(error || !data ? ALL_USED : (data as unknown as FreeTries)); })
      .catch(() => { if (current) setTries(ALL_USED); });
    return () => { current = false; };
  }, [wanted, loading, userId]);

  return { tries, setTries };
}

/** Uses the free try. Returns why not, in words for the person, or null when it worked. */
export async function spendFreeTry(kind: "rewrite" | "compare", resultId?: string): Promise<string | null> {
  const { data, error } = await supabase.functions.invoke("resume-access", {
    body: { kind, ref: resultId, commit: true, device: await getDevice() },
  });
  if (error) return getFunctionErrorMessage(error, "We couldn't open your free try. Please try again.");
  if (data?.allowed) return null;
  return data?.counted_by === "device"
    ? "The free try on this device is already used. This comes with Pro."
    : "You've used your free try. This comes with Pro.";
}
