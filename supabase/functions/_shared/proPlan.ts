// The monthly prices and their Razorpay plans.
export const MONTHLY_PAISE = { pro: 14900, max: 24900 } as const;
export type PaidTier = keyof typeof MONTHLY_PAISE;
export const PLAN_NAME = { pro: "Pro", max: "Max" } as const;
export const isPaidTier = (tier: unknown): tier is PaidTier => tier === "pro" || tier === "max";

type Post = (path: string, body: Record<string, unknown>) => Promise<{ id: string }>;

/**
 * Razorpay plans can't change their price, so a new price gets a new plan.
 * People who joined earlier stay on their own plan and price.
 */
// deno-lint-ignore no-explicit-any
export async function getMonthlyPlanId(admin: any, tier: PaidTier, post: Post): Promise<string> {
  const amount = MONTHLY_PAISE[tier];
  const name = `ResumeShot ${PLAN_NAME[tier]}`;
  const { data: saved, error } = await admin
    .from("razorpay_plans").select("razorpay_plan_id, amount_paise").eq("tier", tier).maybeSingle();
  if (error) throw new Error("Could not start the subscription. Please try again.");
  if (saved?.razorpay_plan_id && saved.amount_paise === amount) return saved.razorpay_plan_id;

  const created = await post("/plans", {
    period: "monthly",
    interval: 1,
    item: { name: `${name} (Monthly)`, amount, currency: "INR", description: `${name}, billed monthly` },
  });
  const plan = { tier, razorpay_plan_id: created.id, amount_paise: amount, currency: "INR", interval: "monthly" };
  const { error: saveError } = await admin.from("razorpay_plans").upsert(plan, { onConflict: "tier" });
  if (saveError) console.error("Could not save the Razorpay plan", created.id, saveError);
  return created.id;
}
