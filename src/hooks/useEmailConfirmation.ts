import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const FAST_MS = 5_000;
const SLOW_MS = 20_000;
const FAST_FOR_MS = 5 * 60_000;
const STOP_AFTER_MS = 30 * 60_000;

export type ConfirmationCheck = "confirmed" | "waiting" | "rejected" | "failed";

/**
 * The link in the email signs in only the device it is opened on. While the
 * "Confirm your email" screen is open, keep trying the details just typed so
 * this device signs in too once the link has been used anywhere.
 */
export function useEmailConfirmation(
  email: string | null,
  password: string,
  onConfirmed: () => void,
) {
  const [checking, setChecking] = useState(false);
  const inFlight = useRef<Promise<ConfirmationCheck> | null>(null);
  const confirmed = useRef(onConfirmed);
  confirmed.current = onConfirmed;
  const waitingFor = useRef(email);
  waitingFor.current = email;

  const attempt = useCallback((): Promise<ConfirmationCheck> => {
    if (!email) return Promise.resolve("failed");
    if (inFlight.current) return inFlight.current;
    const run = (async (): Promise<ConfirmationCheck> => {
      try {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (data?.session) {
          if (waitingFor.current === email) confirmed.current();
          return "confirmed";
        }
        if (/email not confirmed/i.test(error?.message ?? "")) return "waiting";
        if (/invalid login credentials/i.test(error?.message ?? "")) return "rejected";
        return "failed";
      } catch {
        return "failed";
      } finally {
        inFlight.current = null;
      }
    })();
    inFlight.current = run;
    return run;
  }, [email, password]);

  useEffect(() => {
    if (!email) return;
    const startedAt = Date.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    const schedule = () => {
      clearTimeout(timer);
      const waited = Date.now() - startedAt;
      if (stopped || waited > STOP_AFTER_MS) return;
      timer = setTimeout(tick, waited < FAST_FOR_MS ? FAST_MS : SLOW_MS);
    };
    const tick = async () => {
      clearTimeout(timer);
      if (stopped) return;
      // A hidden tab waits; coming back to it checks straight away.
      if (document.visibilityState === "visible") {
        const result = await attempt();
        if (result === "confirmed" || result === "rejected") stopped = true;
      }
      schedule();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void tick();
    };

    schedule();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [email, attempt]);

  const checkNow = useCallback(async () => {
    setChecking(true);
    const result = await attempt();
    setChecking(false);
    return result;
  }, [attempt]);

  return { checking, checkNow };
}
