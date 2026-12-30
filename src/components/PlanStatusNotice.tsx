import { AlertTriangle, PauseCircle } from "lucide-react";

const SUPPORT_EMAIL = "support.resumeshot@gmail.com";
const PLAN_NAMES: Record<string, string> = { basic: "Basic", pro: "Pro" };

interface Props {
  profile: {
    plan: string;
    subscription_status: string;
    payment_failed: boolean;
    plan_ends_at: string | null;
  } | null;
}

/** Says why a subscription isn't renewing and how long the paid plan still lasts. */
export function PlanStatusNotice({ profile }: Props) {
  if (!profile) return null;
  const planName = PLAN_NAMES[profile.plan];
  const until = planName && profile.plan_ends_at
    ? new Date(profile.plan_ends_at).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })
    : null;
  const support = <a className="underline text-emerald-400" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>;

  if (profile.subscription_status === "cancelled") {
    if (!until) return null;
    return (
      <Notice title="Your subscription is cancelled">
        You have {planName} until {until}. You won't be charged again.
      </Notice>
    );
  }

  if (profile.subscription_status === "paused") {
    return (
      <Notice title="Your subscription is paused">
        {until ? `You have ${planName} until ${until}, then you'll move to Free unless you resume. ` : "You're on the Free plan for now. "}
        You won't be charged while it's paused. To resume, email {support}.
      </Notice>
    );
  }

  if (profile.payment_failed) {
    return (
      <Notice title="Payment failed" failed>
        {until
          ? `Your latest autopay charge didn't go through. You have ${planName} until ${until}, then you'll move to Free unless it's paid. `
          : planName
            ? "Your latest autopay charge didn't go through. "
            : "Your autopay charge didn't go through, so you're on the Free plan. You can subscribe again from the Pricing page. "}
        Check your card or UPI autopay, or email {support}.
      </Notice>
    );
  }

  return null;
}

function Notice({ title, failed = false, children }: { title: string; failed?: boolean; children: React.ReactNode }) {
  const Icon = failed ? AlertTriangle : PauseCircle;
  return (
    <div className={`mb-6 rounded-xl border p-4 flex items-start gap-3 ${failed ? "border-destructive/40 bg-destructive/10" : "border-amber-500/30 bg-amber-500/10"}`}>
      <Icon className={`h-5 w-5 shrink-0 mt-0.5 ${failed ? "text-destructive" : "text-amber-400"}`} />
      <div className="flex-1 text-sm">
        <div className={`font-semibold ${failed ? "text-destructive" : "text-amber-300"}`}>{title}</div>
        <div className="text-zinc-300 mt-1">{children}</div>
      </div>
    </div>
  );
}
