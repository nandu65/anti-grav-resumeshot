// Shared access checks for functions that spend AI credits.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

/** Returns the signed-in user's id, or null for guests (the anon key is not a user). */
export async function getCallerId(req: Request): Promise<string | null> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return null;
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data } = await sb.auth.getUser();
    return data?.user?.id ?? null;
  } catch {
    return null;
  }
}

/** True while the user has made fewer than `max` AI calls to `feature` in the last hour. */
export async function isUnderHourlyLimit(userId: string, feature: string, max: number): Promise<boolean> {
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { count, error } = await admin
    .from("ai_usage_logs")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("feature", feature)
    .gte("created_at", new Date(Date.now() - 3_600_000).toISOString());
  if (error) {
    console.error("AI limit check failed", error);
    return false;
  }
  return (count ?? 0) < max;
}
