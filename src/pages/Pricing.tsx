import { Check, Zap, Sparkles, ArrowLeft, Loader2, Lock, ShieldCheck, X, ArrowDown, HelpCircle } from "lucide-react";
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
    <div className="min-h-screen bg-[#090b0e] text-zinc-100 selection:bg-emerald-500/30 selection:text-emerald-200">
      <Navbar />
      <PaymentThanksDialog
        tier={paidTier}
        status={!waitingForPlan ? "active" : activationDelayed ? "delayed" : "waiting"}
        onClose={() => setPaidTier(null)}
        onStart={() => navigate("/dashboard")}
      />
      <div className="container py-12 max-w-6xl">
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="mb-6 -ml-2 text-zinc-400 hover:text-white hover:bg-white/5">
          <ArrowLeft className="h-4 w-4 mr-1" /> Back
        </Button>

        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold text-emerald-400 mb-4 shadow-sm">
            <Sparkles className="h-3.5 w-3.5" /> Cancel anytime · Secure UPI/Card autopay
          </div>
          <h1 className="font-display text-4xl md:text-5xl font-extrabold tracking-tight text-white">
            Pick the plan that fits your job hunt
          </h1>
          <p className="text-zinc-400 mt-3 max-w-xl mx-auto text-sm sm:text-base">
            Monthly autopay via Razorpay. One job offer pays for this{" "}
            <span className="font-semibold text-white">1000x over.</span>
          </p>
        </div>

        {/* Current subscription banner */}
        {user && isActive && (
          <div className="mb-8 rounded-2xl border border-emerald-500/30 bg-[#11141b] p-5 shadow-xl flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 flex items-center justify-center shadow-md">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <div className="font-display font-semibold text-base text-white">
                  You're on the <span className="capitalize text-emerald-400 font-bold">{currentPlan}</span> plan
                </div>
                <div className="text-xs text-zinc-400">
                  {profile?.scans_used_month ?? 0} scans used this month
                  {(profile?.bonus_scans ?? 0) > 0 && ` · ${profile?.bonus_scans} bonus left`}
                  {profile?.current_period_end && !profile.plan_ends_at && ` · renews ${new Date(profile.current_period_end).toLocaleDateString()}`}
                </div>
              </div>
            </div>
            <Button onClick={handleCancel} variant="outline" size="sm" disabled={cancelling} className="border-white/10 bg-[#161922] text-zinc-200 hover:text-white">
              {cancelling ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin text-emerald-400" /> : <X className="h-3.5 w-3.5 mr-1.5" />}
              Cancel subscription
            </Button>
          </div>
        )}

        <PlanStatusNotice profile={profile} />

        {profile?.pending_plan && profile.pending_plan !== currentPlan && (
          <div className="mb-6 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm">
            You'll keep <span className="capitalize font-semibold text-emerald-400">{currentPlan}</span> access until{" "}
            <span className="font-semibold">{profile.current_period_end ? new Date(profile.current_period_end).toLocaleDateString() : "the end of this cycle"}</span>.{" "}
            <span className="capitalize font-semibold text-emerald-400">{profile.pending_plan}</span> plan starts from next billing cycle.
          </div>
        )}

        <div className="grid md:grid-cols-3 gap-6">
          {PLANS.map((plan) => {
            const isLoading = loadingTier === plan.tier;
            const isCurrent = user && !planLoading && plan.tier === currentPlan;
            const isBlurred = false;

            return (
              <div key={plan.tier} className="relative">
                {isCurrent && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-10 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 text-[10px] font-bold uppercase tracking-wider px-3 py-1 shadow-md">
                    Your plan
                  </div>
                )}
                <div
                  className={`rounded-3xl border p-7 flex flex-col relative overflow-hidden transition-all h-full ${
                    isCurrent
                      ? "border-emerald-500/50 bg-[#11141b] shadow-2xl ring-2 ring-emerald-500/30"
                      : plan.highlight
                        ? "border-emerald-500/40 bg-[#11141b] shadow-2xl shadow-emerald-500/10 hover:border-emerald-400"
                        : "border-white/[0.08] bg-[#11141b] hover:border-white/20"
                  } ${isBlurred ? "opacity-60" : ""}`}
                >
                  <div className={isBlurred ? "blur-[2px] pointer-events-none select-none" : ""}>
                    {plan.highlight && !isCurrent && (
                      <div className="absolute top-0 right-0 bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 text-[10px] font-bold px-3 py-1 rounded-bl-2xl tracking-wider shadow-sm">
                        MOST POPULAR
                      </div>
                    )}

                    <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400 mb-2">
                      {plan.tagline}
                    </div>
                    <div className="font-display text-2xl font-bold mb-1 text-white">{plan.name}</div>
                    <div className="flex items-baseline gap-1.5 mb-5">
                      <span className="font-display text-4xl font-extrabold text-white">{plan.tier === "pro" ? proPrice : plan.price}</span>
                      <span className="text-sm text-zinc-400">{plan.cadence}</span>
                    </div>

                    <ul className="space-y-2.5 mb-7 flex-1">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-start gap-2.5 text-sm leading-relaxed text-zinc-300">
                          <span className="h-5 w-5 shrink-0 rounded-full bg-emerald-500/15 text-emerald-400 flex items-center justify-center mt-0.5">
                            <Check className="h-3 w-3" />
                          </span>
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Lock overlay for blurred plans */}
                  {isBlurred && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 z-10 bg-black/70 backdrop-blur-xs">
                      <div className="h-12 w-12 rounded-full bg-[#161922] border border-white/10 flex items-center justify-center mb-3 shadow-md">
                        <Lock className="h-5 w-5 text-zinc-400" />
                      </div>
                      <div className="text-sm font-semibold text-white">Not your current plan</div>
                      <div className="text-xs text-zinc-400 mt-1">Cancel your active plan to switch</div>
                    </div>
                  )}

                  {/* Action button */}
                  <div className="mt-auto pt-2">
                    {isCurrent ? (
                      <Button variant="outline" disabled className="w-full border-white/10 bg-[#161922] text-zinc-400">
                        <Check className="h-4 w-4 mr-2 text-emerald-400" /> Current plan
                      </Button>
                    ) : plan.tier === "free" ? (
                      <Button variant="outline" onClick={() => navigate(user ? "/dashboard" : "/auth")} className="w-full" disabled={isBlurred}>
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
                        disabled={isLoading || authLoading || planLoading || waitingForPlan || isBlurred}
                        className={
                          plan.highlight
                            ? "w-full bg-gradient-primary text-primary-foreground hover:opacity-90 shadow-glow h-12 text-base font-semibold"
                            : "w-full h-12 text-base font-semibold"
                        }
                      >
                        {isLoading ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : user ? (
                          <Zap className="h-4 w-4 mr-2" />
                        ) : (
                          <Lock className="h-4 w-4 mr-2" />
                        )}
                        {isLoading ? "Opening checkout…" : user ? (currentPlan === "basic" && plan.tier === "pro" ? `Upgrade to Pro – ${plan.tier === "pro" ? proPrice : plan.price}/mo` : `Subscribe for ${plan.tier === "pro" ? proPrice : plan.price}/mo`) : "Sign in to subscribe"}
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* FAQ */}
        <section className="mt-20 max-w-3xl mx-auto">
          <div className="flex items-center justify-center gap-2 mb-6">
            <HelpCircle className="h-5 w-5 text-primary" />
            <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-center">Frequently asked questions</h2>
          </div>
          <Accordion type="single" collapsible className="rounded-2xl border border-border bg-card divide-y">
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

        <p className="text-center text-xs text-muted-foreground mt-10">
          Secure UPI / Card autopay via Razorpay · Cancel anytime · GST included ·{" "}
          <Link to="/terms-of-service" className="underline hover:text-primary">Terms</Link> ·{" "}
          <Link to="/privacy-policy" className="underline hover:text-primary">Privacy</Link> ·{" "}
          <Link to="/refund-policy" className="underline hover:text-primary">Refund Policy</Link>
        </p>
      </div>
    </div>
  );
}
