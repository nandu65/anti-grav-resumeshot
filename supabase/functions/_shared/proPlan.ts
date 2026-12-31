// The monthly Pro price and its Razorpay plan.
export const PRO_MONTHLY_PAISE = 14900;

type Post = (path: string, body: Record<string, unknown>) => Promise<{ id: string }>;

/**
 * Razorpay plans can't change their price, so a new price gets a new plan.
 * People who joined earlier stay on their own plan and price.
 */
// deno-lint-ignore no-explicit-any
export async function getProPlanId(admin: any, post: Post): Promise<string> {
  const { data: saved, error } = await admin
    .from("razorpay_plans").select("razorpay_plan_id, amount_paise").eq("tier", "pro").maybeSingle();
  if (error) throw new Error("Could not start the subscription. Please try again.");
  if (saved?.razorpay_plan_id && saved.amount_paise === PRO_MONTHLY_PAISE) return saved.razorpay_plan_id;

  const created = await post("/plans", {
    period: "monthly",
    interval: 1,
    item: { name: "ResumeShot Pro (Monthly)", amount: PRO_MONTHLY_PAISE, currency: "INR", description: "ResumeShot Pro, billed monthly" },
  });
  const plan = { tier: "pro", razorpay_plan_id: created.id, amount_paise: PRO_MONTHLY_PAISE, currency: "INR", interval: "monthly" };
  const { error: saveError } = await admin.from("razorpay_plans").upsert(plan, { onConflict: "tier" });
  if (saveError) console.error("Could not save the Razorpay plan", created.id, saveError);
  return created.id;
}
