import { Check, ArrowLeft, Loader2, X, ArrowDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Navbar } from "@/components/Navbar";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "@/hooks/use-toast";
import { useEffect, useState } from "react";
import { subscribeWithRazorpay } from "@/lib/razorpay";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { getPricingVariant, PRO_PRICES, trackPricingEvent } from "@/lib/abTest";
import { getFunctionErrorMessage } from "@/lib/functionError";
import { useNotifications } from "@/hooks/useNotifications";
import { PlanStatusNotice } from "@/components/PlanStatusNotice";
import { PaymentThanksDialog } from "@/components/PaymentThanksDialog";

type Tier = "free" | "basic" | "pro";

const PLANS: Array<{
  tier: Tier;
  name: string;
  price: string;
  cadence: string;
  tagline: string;
  highlight?: boolean;
  features: string[];
}> = [
  {
    tier: "free",
    name: "Free",
    price: "₹0",
    cadence: "forever",
    tagline: "Try it out",
    features: [
      "1 resume scan only",
      "ATS score, without the breakdown",
      "First 2 missing keywords only",
      "Resume builder with every template",
      "Downloads from the resume builder",
    ],
  },
  {
    tier: "basic",
    name: "Basic",
    price: "₹49",
    cadence: "/month · autopay",
    tagline: "Land more interviews",
    features: [
      "10 scans / month",
      "Full ATS score breakdown",
      "All missing keywords",
      "PDF download of tailored resumes",
      "No AI writing features",
    ],
  },
  {
    tier: "pro",
    name: "Pro",
    price: "₹99",
    cadence: "/month · autopay",
    tagline: "Land your next role",
    highlight: true,
    features: [
      "50 scans / month",
      "Everything in Basic",
      "AI bullet rewrites",
      "Suggested profile summary",
      "Cover letter generator",
      "Company research brief",
      "Skill gap analysis",
      "Word, text and PDF of tailored resumes",
    ],
  },
];

export default function Pricing() {
  const navigate = useNavigate();
  const { refresh: refreshNotifications, recordCheckout } = useNotifications();
  const { user, loading: authLoading } = useAuth();
  const [loadingTier, setLoadingTier] = useState<Tier | null>(null);
  const [profile, setProfile] = useState<{
    plan: Tier;
    subscription_status: string;
    current_period_end: string | null;
    scans_used_month: number;
    bonus_scans: number;
    pending_plan: string | null;
    payment_failed: boolean;
    plan_ends_at: string | null;
  } | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [downgrading, setDowngrading] = useState(false);
  const [paidTier, setPaidTier] = useState<"basic" | "pro" | null>(null);
  const [activationDelayed, setActivationDelayed] = useState(false);

  const loadProfile = () => {
    if (!user) return;
    supabase
      .from("profiles")
      .select("plan, subscription_status, current_period_end, scans_used_month, bonus_scans, pending_plan, payment_failed, plan_ends_at")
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

  const proPrice = PRO_PRICES[getPricingVariant()].display;

  const currentPlan: Tier = (profile?.plan as Tier) ?? "free";
  const planLoading = Boolean(user) && !profile;
  const isActive = currentPlan !== "free" && profile?.subscription_status !== "cancelled";

  const handleSubscribe = async (tier: "basic" | "pro") => {
    if (!user) {
      toast({ title: "Please sign in first", description: "You need an account to subscribe." });
      navigate("/auth?redirect=/pricing");
      return;
    }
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

  const handleDowngrade = async (tier: "basic") => {
    const cycleEnd = profile?.current_period_end ? new Date(profile.current_period_end).toLocaleDateString() : "the end of your current cycle";
    if (!confirm(`Downgrade to Basic? You'll keep Pro access until ${cycleEnd}. Basic plan starts from next billing cycle.`)) return;
    setDowngrading(true);
    try {
      const { data, error } = await supabase.functions.invoke("razorpay-change-plan", { body: { tier } });
      if (error || (data as any)?.error) {
        toast({ title: "Could not schedule downgrade", description: (data as any)?.error || (await getFunctionErrorMessage(error)), variant: "destructive" });
        return;
      }
      toast({ title: "Downgrade scheduled", description: `You'll keep Pro access until ${cycleEnd}. Basic plan starts from next billing cycle.` });
      loadProfile();
    } finally {
      setDowngrading(false);
    }
  };
  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/30 selection:text-primary">
      <Navbar />
      <PaymentThanksDialog
        tier={paidTier}
        status={!waitingForPlan ? "active" : activationDelayed ? "delayed" : "waiting"}
        onClose={() => setPaidTier(null)}
        onStart={() => navigate("/dashboard")}
      />
      <div className="container py-12 max-w-6xl">
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="mb-6 -ml-2 text-muted-foreground hover:text-foreground hover:bg-surface-hover">
          <ArrowLeft className="h-4 w-4 mr-1" /> Back
        </Button>

        <div className="mb-10">
          <h1 className="font-display text-[clamp(1.8rem,3.4vw,2.5rem)] font-bold leading-tight">Pick a plan</h1>
          <p className="mt-2 max-w-[38em] text-[1.05rem] text-muted-foreground">Building and downloading a resume is free. Paid plans add more job scans and AI writing. Monthly autopay by UPI or card, cancel anytime.</p>
        </div>

        {/* Current subscription banner */}
        {user && isActive && (
          <div className="mb-8 rounded-lg border border-border bg-card p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div>
                <div className="font-display font-semibold text-base text-foreground">
                  You're on the <span className="bg-mark px-1 capitalize text-mark-foreground">{currentPlan}</span> plan
                </div>
                <div className="mt-0.5 text-sm text-muted-foreground">
                  {profile?.scans_used_month ?? 0} scans used this month
                  {(profile?.bonus_scans ?? 0) > 0 && ` · ${profile?.bonus_scans} bonus left`}
                  {profile?.current_period_end && !profile.plan_ends_at && ` · renews ${new Date(profile.current_period_end).toLocaleDateString()}`}
                </div>
              </div>
            </div>
            <Button onClick={handleCancel} variant="outline" size="sm" disabled={cancelling} className="border-border bg-surface text-foreground hover:text-foreground">
              {cancelling ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin text-primary" /> : <X className="h-3.5 w-3.5 mr-1.5" />}
              Cancel subscription
            </Button>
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
          {PLANS.map((plan) => {
            const isLoading = loadingTier === plan.tier;
            const isCurrent = user && !planLoading && plan.tier === currentPlan;

            return (
              <div key={plan.tier} className="relative">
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
                      <span className="font-display text-4xl font-bold text-foreground">{plan.tier === "pro" ? proPrice : plan.price}</span>
                      <span className="text-sm text-muted-foreground">{plan.cadence}</span>
                    </div>

                    <ul className="space-y-2.5 mb-7 flex-1">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-start gap-2.5 leading-snug">
                          {f.startsWith("No ") ? <X className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" /> : <Check className="mt-0.5 h-5 w-5 shrink-0 text-leaf" aria-hidden="true" />}
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Action button */}
                  <div className="mt-auto pt-2">
                    {isCurrent ? (
                      <Button variant="outline" disabled className="h-12 w-full text-base">
                        <Check className="h-4 w-4 mr-2 text-primary" /> Current plan
                      </Button>
                    ) : plan.tier === "free" ? (
                      <Button variant="outline" onClick={() => navigate(user ? "/dashboard" : "/auth")} className="h-12 w-full text-base">
                        {user ? "Go to dashboard" : "Get started"}
                      </Button>
                    ) : currentPlan === "pro" && plan.tier === "basic" && isActive ? (
                      <Button
                        onClick={() => handleDowngrade("basic")}
                        disabled={downgrading || profile?.pending_plan === "basic"}
                        variant="outline"
                        className="w-full h-12 text-base font-semibold"
                      >
                        {downgrading ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <ArrowDown className="h-4 w-4 mr-2" />
                        )}
                        {profile?.pending_plan === "basic" ? "Downgrade scheduled" : "Downgrade to Basic"}
                      </Button>
                    ) : (
                      <Button
                        onClick={() => handleSubscribe(plan.tier as "basic" | "pro")}
                        disabled={isLoading || authLoading || planLoading || waitingForPlan}
                        className={
                          "h-12 w-full text-base font-semibold"
                        }
                      >
                        {isLoading ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : null}
                        {isLoading ? "Opening checkout…" : user ? (currentPlan === "basic" && plan.tier === "pro" ? `Upgrade to Pro, ${plan.tier === "pro" ? proPrice : plan.price}/mo` : `Subscribe for ${plan.tier === "pro" ? proPrice : plan.price}/mo`) : "Sign in to subscribe"}
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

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
                until the end of the current billing cycle.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="limit" className="px-5">
              <AccordionTrigger className="text-left">What happens when I hit my scan limit?</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">
                Your scans reset on the first day of each billing cycle. If you run out, upgrade to a higher tier or wait for the next renewal.
                Free users get 1 scan; Basic 10/month; Pro 50/month.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="storage" className="px-5">
              <AccordionTrigger className="text-left">Is my resume data stored?</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">
                Yes — securely, only so you can revisit your past tailored versions. You can delete any version anytime, or close your
                account to wipe everything within 30 days.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="basic-vs-pro" className="px-5">
              <AccordionTrigger className="text-left">How is Basic different from Pro?</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">
                Basic (₹49/mo) gives 10 scans, full ATS breakdown, all missing keywords and PDF downloads of tailored resumes, without AI writing.
                Pro (₹99/mo) gives 50 scans plus AI bullet rewrites, profile summary, cover letter, company brief,
                skill gap analysis and Word, text and PDF downloads of tailored resumes.
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </section>

        <p className="mt-10 text-sm text-muted-foreground">
          Secure UPI / Card autopay via Razorpay · Cancel anytime · GST included ·{" "}
          <Link to="/terms-of-service" className="underline hover:text-primary">Terms</Link> ·{" "}
          <Link to="/privacy-policy" className="underline hover:text-primary">Privacy</Link> ·{" "}
          <Link to="/refund-policy" className="underline hover:text-primary">Refund Policy</Link>
        </p>
      </div>
    </div>
  );
}
