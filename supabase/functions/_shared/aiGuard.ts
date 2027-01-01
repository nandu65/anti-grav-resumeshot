// Shared access checks for functions that spend AI credits.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { UserError } from "./aiErrors.ts";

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

/** Throws unless the user has Pro or Max right now. Returns which one, as Max has higher limits. */
export async function requirePro(userId: string, what: string): Promise<"pro" | "max"> {
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data, error } = await admin.from("profiles").select("plan, plan_ends_at").eq("user_id", userId).maybeSingle();
  if (error) throw new Error(`plan check: ${error.message}`);
  const ended = data?.plan_ends_at && Date.parse(data.plan_ends_at) <= Date.now();
  if ((data?.plan !== "pro" && data?.plan !== "max") || ended) throw new UserError(`${what} with the Pro plan. See the Pricing page.`, 402);
  return data.plan;
}

const MONTH_MS = 30 * 24 * 60 * 60 * 1000;

/** Throws once the user has made `max` of these in the last 30 days, and says when the next one opens up. */
export async function requireMonthlyRoom(userId: string, feature: string, max: number, what: string): Promise<void> {
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data, error } = await admin
    .from("ai_usage_logs")
    .select("created_at")
    .eq("user_id", userId)
    .eq("feature", feature)
    .gte("created_at", new Date(Date.now() - MONTH_MS).toISOString())
    .order("created_at", { ascending: false })
    .limit(max);
  if (error) throw new Error(`monthly limit check: ${error.message}`);
  if ((data?.length ?? 0) < max) return;
  const next = new Date(Date.parse(data![max - 1].created_at) + MONTH_MS)
    .toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" });
  throw new UserError(`You've used your ${max} ${what} for this month. The next one opens up on ${next}.`, 429);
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
