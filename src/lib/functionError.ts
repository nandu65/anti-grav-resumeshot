/**
 * supabase.functions.invoke() puts the raw Response on `error.context` for non-2xx
 * replies, so the server's own message has to be read from the body.
 */
export async function getFunctionErrorBody(error: unknown): Promise<{ error?: string; code?: string }> {
  const context = (error as { context?: unknown } | null)?.context as
    | { json?: () => Promise<unknown>; clone?: () => { json: () => Promise<unknown> }; error?: string; code?: string }
    | undefined;
  if (!context) return {};
  let body: unknown = context;
  if (typeof context.json === "function") {
    try {
      body = await (typeof context.clone === "function" ? context.clone() : (context as { json: () => Promise<unknown> })).json();
    } catch {
      return {};
    }
  }
  const { error: message, code } = (body ?? {}) as { error?: unknown; code?: unknown };
  return {
    ...(typeof message === "string" && message ? { error: message } : {}),
    ...(typeof code === "string" && code ? { code } : {}),
  };
}

export async function getFunctionErrorMessage(error: unknown, fallback = "Something went wrong. Please try again."): Promise<string> {
  const body = await getFunctionErrorBody(error);
  if (body.error === "Unauthorized" || body.error === "Invalid JWT") {
    await leaveEndedSession();
    return "Your sign-in has ended. Please sign in again to continue.";
  }
  return body.error || (error as { message?: string } | null)?.message || fallback;
}

/** The page can still look signed in after the sign-in was ended elsewhere. Sign out here so the person can sign in again. */
async function leaveEndedSession(): Promise<void> {
  try {
    const { supabase } = await import("@/integrations/supabase/client");
    const { error } = await supabase.auth.getUser();
    if (error && (error.status === 401 || error.status === 403 || error.name === "AuthSessionMissingError")) {
      await supabase.auth.signOut({ scope: "local" });
    }
  } catch {
    // Offline: keep the sign-in, the next request decides.
  }
}
