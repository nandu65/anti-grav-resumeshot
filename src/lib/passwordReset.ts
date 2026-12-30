import { supabase } from "@/integrations/supabase/client";

/** Emails a reset link. Returns what to tell the user when it couldn't be sent. */
export async function sendPasswordReset(email: string): Promise<string | null> {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${window.location.origin}/reset-password`,
  });
  if (!error) return null;
  if (error.status === 429) return "Too many emails were sent just now. Please wait a while and try again.";
  return error.message;
}

// Supabase doesn't say whether an account exists, so this can't promise an email.
export const resetSentMessage = (email: string) =>
  `If ${email.trim()} has an account, a reset link is on its way. Check your spam folder too.`;
