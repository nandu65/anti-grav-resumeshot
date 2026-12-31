import { Check, ArrowLeft, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Navbar } from "@/components/Navbar";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "@/hooks/use-toast";
import { useEffect, useState } from "react";
import { subscribeWithRazorpay } from "@/lib/razorpay";
import { RESUME_PRICE, useResumePass } from "@/hooks/useResumePass";
import { resumes, useFreeResumeLimit } from "@/lib/resumeAccess";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { trackPricingEvent } from "@/lib/abTest";
import { FREE_TRACKED_JOBS, PACK_PRICE, PACK_SAVING, PRO_CHECKS, PRO_PRICE, RESUME_CHECKS } from "@/lib/prices";
import { PlanTable } from "@/components/PlanTable";
import { getFunctionErrorMessage } from "@/lib/functionError";
import { useNotifications } from "@/hooks/useNotifications";
import { PlanStatusNotice } from "@/components/PlanStatusNotice";
import { PaymentThanksDialog } from "@/components/PaymentThanksDialog";

type Tier = "free" | "basic" | "pro";
type Card = "free" | "resume" | "pro";
type ProTerm = "month" | "pack";

/** Subscriptions that can still take a payment, so they can be cancelled. */
const LIVE_AUTOPAY = ["active", "pending", "paused", "halted"];
const longDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });

const plansFor = (freeLimit: number): Array<{
  id: Card;
  name: string;
  price: string;
  cadence: string;
  highlight?: boolean;
  features: string[];
}> => [
  {
    id: "free",
    name: "Free",
    price: "₹0",
    cadence: "no card needed",
    features: [
      "Build and preview, with every template",
      ...(freeLimit > 0 ? [`${resumes(freeLimit)} as PDF`] : []),
      "1 AI polish",
      "1 job check a month, with your score",
      "1 recruiter view",
      `Track ${FREE_TRACKED_JOBS} jobs`,
    ],
  },
  {
    id: "resume",
    name: "One resume",
    price: RESUME_PRICE,
    cadence: "once, no autopay",
    features: [
      "One more resume as PDF and Word",
      "Edit and download it as often as you like",
      "AI polish for that resume",
      `${RESUME_CHECKS} job checks that don't expire`,
      "Full score report, with every missing keyword",
      "Recruiter view for that resume",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: PRO_PRICE,
    cadence: "a month",
    highlight: true,
    features: [
      "Unlimited resumes as PDF and Word",
      `${PRO_CHECKS} job checks a month, with AI rewrites`,
      "Cover letters, company briefs and skill gaps",
      "Compare resumes and unlimited recruiter views",
      "Unlimited job tracker",
    ],
  },
];

export default function Pricing() {
  const navigate = useNavigate();
  const { refresh: refreshNotifications, recordCheckout } = useNotifications();
  const { user, loading: authLoading } = useAuth();
  const [loadingTier, setLoadingTier] = useState<Card | null>(null);
  const freeLimit = useFreeResumeLimit();
  const { buy } = useResumePass();
  const [bought, setBought] = useState<{ item: "resume" | "pack"; status: "active" | "delayed" } | null>(null);
  const [term, setTerm] = useState<ProTerm>("month");
  const [profile, setProfile] = useState<{
    plan: Tier;
    subscription_status: string;
    current_period_end: string | null;
    scans_used_month: number;
    bonus_scans: number;
    pending_plan: string | null;
    payment_failed: boolean;
    plan_ends_at: string | null;
    plan_price_paise: number | null;
  } | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [paidTier, setPaidTier] = useState<"pro" | null>(null);
  const [activationDelayed, setActivationDelayed] = useState(false);

  const loadProfile = () => {
    if (!user) return;
    supabase
      .from("profiles")
      .select("plan, subscription_status, current_period_end, scans_used_month, bonus_scans, pending_plan, payment_failed, plan_ends_at, plan_price_paise")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => data && setProfile(data as any));
  };

  useEffect(() => {
    loadProfile();
    trackPricingEvent("view");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // The plan can change while this page is open in the background.
  useEffect(() => {
    window.addEventListener("focus", loadProfile);
    return () => window.removeEventListener("focus", loadProfile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Razorpay confirms the payment to our server, which switches the plan on a few seconds later.
  const waitingForPlan = paidTier !== null && profile?.plan !== paidTier;
  useEffect(() => {
    if (!waitingForPlan) {
      if (paidTier) refreshNotifications();
      return;
    }
    const startedAt = Date.now();
    const timer = setInterval(() => {
      loadProfile();
      if (Date.now() - startedAt > 60_000) setActivationDelayed(true);
      if (Date.now() - startedAt > 300_000) clearInterval(timer);
    }, 2000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waitingForPlan]);

  const currentPlan: Tier = (profile?.plan as Tier) ?? "free";
  const planLoading = Boolean(user) && !profile;
  const status = profile?.subscription_status ?? "";
  const hasPlan = currentPlan !== "free" && status !== "cancelled";
  const canCancel = LIVE_AUTOPAY.includes(status) && (currentPlan !== "free" || status !== "active");
  // Pro that won't renew by itself can be made longer.
  const canExtend = currentPlan === "pro" && ["prepaid", "cancelled"].includes(status);
  const ownPrice = status === "active" && profile?.plan_price_paise ? `₹${profile.plan_price_paise / 100}` : null;

  /** True when the person was sent to sign in first. */
  const needsSignIn = () => {
    if (user) return false;
    toast({ title: "Please sign in first", description: "You need an account so we know whose plan it is." });
    navigate("/auth", { state: { from: "/pricing" } });
    return true;
  };

  const handleBuyOnce = async (item: "resume" | "pack") => {
    if (needsSignIn()) return;
    setLoadingTier(item === "pack" ? "pro" : "resume");
    trackPricingEvent("click", item);
    try {
      const { paid, ready } = await buy(item === "pack" ? "pro_pack" : "resume_pass");
      if (!paid) return;
      trackPricingEvent("success", item);
      setBought({ item, status: ready ? "active" : "delayed" });
      loadProfile();
    } finally {
      setLoadingTier(null);
    }
  };

  const handleSubscribe = async () => {
    if (needsSignIn()) return;
    const tier = "pro" as const;
    setLoadingTier(tier);
    trackPricingEvent("click", tier);
    try {
      const result = await subscribeWithRazorpay({ tier, prefill: { email: user.email ?? undefined } });
      if (result.success) {
        trackPricingEvent("success", tier);
        setActivationDelayed(false);
        setPaidTier(tier);
        loadProfile();
      } else {
        const saved = result.outcome ? await recordCheckout(tier, result.outcome) : false;
        if (!saved) {
          toast({
            title: "Checkout not completed",
            description: result.error ?? "Please try again.",
            variant: "destructive",
          });
        }
        loadProfile();
      }
    } finally {
      setLoadingTier(null);
    }
  };

  const handleCancel = async () => {
    if (!confirm("Cancel your subscription? You'll keep access until the end of your current billing cycle.")) return;
    setCancelling(true);
    try {
      const { data, error } = await supabase.functions.invoke("razorpay-cancel-subscription");
      if (error || (data as any)?.error) {
        toast({
          title: "Could not cancel",
          description: (data as any)?.error || (await getFunctionErrorMessage(error)),
          variant: "destructive",
        });
        return;
      }
      if (!(await refreshNotifications())) {
        toast({
          title: "Subscription cancelled",
          description: "You'll retain access until the end of the current billing period.",
        });
      }
      loadProfile();
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/30 selection:text-primary">
      <Navbar />
      <PaymentThanksDialog
        item={paidTier ?? bought?.item ?? null}
        status={paidTier ? (!waitingForPlan ? "active" : activationDelayed ? "delayed" : "waiting") : bought?.status ?? "active"}
        onClose={() => { setPaidTier(null); setBought(null); }}
        onStart={() => navigate(paidTier || bought?.item === "pack" ? "/dashboard" : "/tools/resume-builder")}
      />
      <div className="container py-12 max-w-6xl">
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="mb-6 -ml-2 text-muted-foreground hover:text-foreground hover:bg-surface-hover">
          <ArrowLeft className="h-4 w-4 mr-1" /> Back
        </Button>

        <div className="mb-10">
          <h1 className="font-display text-[clamp(1.8rem,3.4vw,2.5rem)] font-bold leading-tight">Pick a plan</h1>
          <p className="mt-2 max-w-[38em] text-[1.05rem] text-muted-foreground">Build your resume free. Pay ₹49 once for one more, or go Pro while you're applying to many jobs.</p>
        </div>

        {/* Current subscription banner */}
        {user && (hasPlan || canCancel) && (
          <div className="mb-8 rounded-lg border border-border bg-card p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div>
                <div className="font-display font-semibold text-base text-foreground">
                  You're on the <span className="bg-mark px-1 capitalize text-mark-foreground">{currentPlan}</span> plan
                </div>
                <div className="mt-0.5 text-sm text-muted-foreground">
                  {profile?.scans_used_month ?? 0} job checks used {hasPlan && status !== "prepaid" ? "since your last payment" : "this month"}
                  {(profile?.bonus_scans ?? 0) > 0 && ` · ${profile?.bonus_scans} extra left`}
                  {ownPrice && ` · ${ownPrice} a month`}
                  {status === "prepaid" && profile?.plan_ends_at && ` · until ${longDate(profile.plan_ends_at)}, no autopay`}
                  {hasPlan && profile?.current_period_end && !profile.plan_ends_at && ` · renews ${new Date(profile.current_period_end).toLocaleDateString()}`}
                </div>
              </div>
            </div>
            {canCancel && <Button onClick={handleCancel} variant="outline" size="sm" disabled={cancelling} className="border-border bg-surface text-foreground hover:text-foreground">
              {cancelling ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin text-primary" /> : <X className="h-3.5 w-3.5 mr-1.5" />}
              Cancel subscription
            </Button>}
          </div>
        )}

        <PlanStatusNotice profile={profile} />

        {profile?.pending_plan && profile.pending_plan !== currentPlan && (
          <div className="mb-6 rounded-xl border border-primary/30 bg-primary/10 p-4 text-sm">
            You'll keep <span className="capitalize font-semibold text-primary">{currentPlan}</span> access until{" "}
            <span className="font-semibold">{profile.current_period_end ? new Date(profile.current_period_end).toLocaleDateString() : "the end of this cycle"}</span>.{" "}
            <span className="capitalize font-semibold text-primary">{profile.pending_plan}</span> plan starts from next billing cycle.
          </div>
        )}

        <div className="grid md:grid-cols-3 gap-6">
          {plansFor(freeLimit).map((plan) => {
            const isLoading = loadingTier === plan.id;
            const isCurrent = user && !planLoading && plan.id === currentPlan;
            const waiting = loadingTier !== null || authLoading || planLoading || waitingForPlan;
            const isPro = plan.id === "pro";
            const packOnly = isPro && canExtend;
            const showPack = isPro && (packOnly || (term === "pack" && !isCurrent));
            const price = showPack ? PACK_PRICE : isPro && isCurrent && ownPrice ? ownPrice : plan.price;

            return (
              <div key={plan.id} className="relative">
                <div
                  className={`flex h-full flex-col rounded-lg border bg-card p-7 ${isCurrent || (plan.highlight && !isCurrent) ? "border-primary" : "border-border"}`}
                >
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-xl font-bold">{plan.name}</h2>
                      {isCurrent ? <span className="bg-mark px-1.5 py-0.5 text-sm font-semibold text-mark-foreground">Your plan</span>
                        : plan.highlight && <span className="bg-mark px-1.5 py-0.5 text-sm font-semibold text-mark-foreground">Most popular</span>}
                    </div>
                    <div className="mb-5 mt-2 flex items-baseline gap-1.5">
                      <span className="font-display text-4xl font-bold text-foreground">{price}</span>
                      <span className="text-sm text-muted-foreground">{showPack ? "once, for 3 months" : plan.cadence}</span>
                    </div>

                    {isPro && !isCurrent && (
                      <fieldset className="mb-5 grid grid-cols-2 gap-2">
                        <legend className="sr-only">How to pay for Pro</legend>
                        {([["month", "Monthly", "Autopay"], ["pack", "3 months", `Save ${PACK_SAVING}, no autopay`]] as const).map(([value, label, note]) => (
                          <label key={value} className={`cursor-pointer rounded-[8px] border p-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${term === value ? "border-primary bg-surface-selected" : "border-input hover:border-primary"}`}>
                            <input type="radio" name="pro-term" value={value} className="sr-only" checked={term === value} disabled={loadingTier !== null} onChange={() => setTerm(value)} />
                            <span className="block font-semibold">{label}</span>
                            <span className="block text-sm leading-snug text-muted-foreground">{note}</span>
                          </label>
                        ))}
                      </fieldset>
                    )}

                    <ul className="space-y-2.5 mb-7 flex-1">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-start gap-2.5 leading-snug">
                          <Check className="mt-0.5 h-5 w-5 shrink-0 text-leaf" aria-hidden="true" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Action button */}
                  <div className="mt-auto pt-2">
                    {isCurrent && !packOnly ? (
                      <Button variant="outline" disabled className="h-12 w-full text-base">
                        <Check className="h-4 w-4 mr-2 text-primary" /> Current plan
                      </Button>
                    ) : plan.id === "free" ? (
                      <Button variant="outline" onClick={() => navigate("/tools/resume-builder")} className="h-12 w-full text-base">Start building</Button>
                    ) : plan.id === "resume" && currentPlan !== "free" ? (
                      <Button variant="outline" disabled className="h-12 w-full text-base">Included in your plan</Button>
                    ) : (
                      <Button
                        variant={plan.id === "pro" ? "default" : "outline"}
                        onClick={() => (isPro && !showPack ? handleSubscribe() : handleBuyOnce(isPro ? "pack" : "resume"))}
                        disabled={waiting}
                        className="h-12 w-full text-base font-semibold"
                      >
                        {isLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                        {isLoading ? "Opening checkout…" : plan.id === "resume" ? `Pay ${RESUME_PRICE} once` : packOnly ? `Add 3 months for ${PACK_PRICE}` : showPack ? `Get 3 months for ${PACK_PRICE}` : `Get Pro for ${PRO_PRICE} a month`}
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <PlanTable freeLimit={freeLimit} />

        {/* FAQ */}
        <section className="mt-16 max-w-3xl">
          <h2 className="mb-5 font-display text-2xl font-bold md:text-3xl">Questions</h2>
          <Accordion type="single" collapsible className="rounded-lg border border-border bg-card divide-y">
            <AccordionItem value="ats" className="px-5">
              <AccordionTrigger className="text-left">What is an ATS score?</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">
                ATS (Applicant Tracking System) score reflects how well your resume matches a job description on the keywords, skills,
                and signals recruiters' software looks for. We benchmark against the JD and surface what's missing so you can fix it.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="data-use" className="px-5">
              <AccordionTrigger className="text-left">How is my resume data used?</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">
                Only to generate your tailored resume, ATS analysis, and AI outputs. We never sell your data and AI providers are
                contractually blocked from training on it. See our <Link className="text-primary underline" to="/privacy-policy">Privacy Policy</Link>.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="cancel" className="px-5">
              <AccordionTrigger className="text-left">Can I cancel anytime?</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">
                Yes. Cancel from your dashboard or the Pricing page. Autopay stops immediately and you keep paid features
                until the end of the current billing cycle. The 3-month pack never renews, so there is nothing to cancel.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="limit" className="px-5">
              <AccordionTrigger className="text-left">What happens when I run out of job checks?</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">
                Free gives 1 job check a month and starts again on the 1st. Pro gives 50 and starts again with each monthly payment,
                or every 30 days with the 3-month pack. If you run out, ₹49 adds one more resume and 3 checks that don't expire.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="storage" className="px-5">
              <AccordionTrigger className="text-left">Is my resume data stored?</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">
                Yes — securely, only so you can revisit your past tailored versions. You can delete any version anytime, or close your
                account to wipe everything within 30 days.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="one-resume" className="px-5">
              <AccordionTrigger className="text-left">What counts as one resume?</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">
                One person's resume, by the name on it. With ₹49 you can edit it, change the template and download it as often as you like.
                Another name counts as another resume. A free resume can be downloaded again for 24 hours, so fixing a typo costs nothing.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="device" className="px-5">
              <AccordionTrigger className="text-left">Can I make another account for more free resumes?</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">
                No. Free resumes are counted per person and per device, so a second account on the same device doesn't add more. If someone
                else used them up on a shared computer, sign in on your own phone or laptop.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="pack-end" className="px-5">
              <AccordionTrigger className="text-left">What happens when my 3 months end?</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">
                Your account moves to Free and nothing is charged. Your resumes, results and tracked jobs all stay. You can buy another 3 months
                at any time, and it starts after the days you still have.
              </AccordionContent>
            </AccordionItem>
            {currentPlan === "pro" && profile?.plan_price_paise === 9900 && (
              <AccordionItem value="old-pro" className="px-5">
                <AccordionTrigger className="text-left">I pay ₹99 a month. Does my price change?</AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  No. You joined at ₹99 and keep paying ₹99 until you cancel. If you cancel and come back later, the new price applies.
                </AccordionContent>
              </AccordionItem>
            )}
            {currentPlan === "basic" && (
              <AccordionItem value="old-basic" className="px-5">
                <AccordionTrigger className="text-left">I pay ₹49 a month. What happens to my plan?</AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  Nothing changes. You keep your 10 job checks a month and unlimited resume downloads until you cancel. We no longer sell this plan to new customers.
                </AccordionContent>
              </AccordionItem>
            )}
          </Accordion>
        </section>

        <p className="mt-10 text-sm text-muted-foreground">
          Secure UPI and card payments by Razorpay · Autopay for monthly Pro only, cancel anytime · GST included ·{" "}
          <Link to="/terms-of-service" className="underline hover:text-primary">Terms</Link> ·{" "}
          <Link to="/privacy-policy" className="underline hover:text-primary">Privacy</Link> ·{" "}
          <Link to="/refund-policy" className="underline hover:text-primary">Refund Policy</Link>
        </p>
      </div>
    </div>
  );
}
