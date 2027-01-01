import { Check, ArrowLeft, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Navbar } from "@/components/Navbar";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "@/hooks/use-toast";
import { useEffect, useState } from "react";
import { subscribeWithRazorpay } from "@/lib/razorpay";
import { RESUME_PRICE, useResumePass } from "@/hooks/useResumePass";
import { resumes, useFreeResumeLimit } from "@/lib/resumeAccess";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { trackPricingEvent } from "@/lib/abTest";
import { MAX_PACK_PRICE, MAX_PACK_SAVING, MAX_PRICE, PACK_PRICE, PACK_SAVING, PRO_PRICE } from "@/lib/prices";
import { PlanTable, type PlanColumn, type PlanId } from "@/components/PlanTable";
import { getFunctionErrorMessage } from "@/lib/functionError";
import { useNotifications } from "@/hooks/useNotifications";
import { AskQuery } from "@/components/Support";
import { PlanStatusNotice } from "@/components/PlanStatusNotice";
import { PaymentThanksDialog } from "@/components/PaymentThanksDialog";

type Tier = "free" | "basic" | "pro" | "max";
type PaidTier = "pro" | "max";
type Term = "month" | "pack";
type OnceItem = "resume" | "pack" | "max_pack";

const PACKS = { pro: "pack", max: "max_pack" } as const;
const PRODUCTS = { resume: "resume_pass", pack: "pro_pack", max_pack: "max_pack" } as const;

/** Subscriptions that can still take a payment, so they can be cancelled. */
const LIVE_AUTOPAY = ["active", "pending", "paused", "halted"];
const longDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });

export default function Pricing() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { refresh: refreshNotifications, recordCheckout } = useNotifications();
  const { user, loading: authLoading } = useAuth();
  const [loadingTier, setLoadingTier] = useState<PlanId | null>(null);
  const freeLimit = useFreeResumeLimit();
  const { buy } = useResumePass();
  const [bought, setBought] = useState<{ item: OnceItem; status: "active" | "delayed" } | null>(null);
  const [term, setTerm] = useState<Term>("month");
  const [picked, setPicked] = useState<PlanId>(params.get("plan") === "max" ? "max" : "pro");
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
  const [paidTier, setPaidTier] = useState<PaidTier | null>(null);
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
  const onPro = Boolean(user) && currentPlan === "pro";
  const onMax = Boolean(user) && currentPlan === "max";
  // A plan that won't renew by itself can be made longer.
  const canExtend = (onPro || onMax) && ["prepaid", "cancelled"].includes(status);
  const ownPrice = status === "active" && profile?.plan_price_paise ? `₹${profile.plan_price_paise / 100}` : null;

  /** True when the person was sent to sign in first. */
  const needsSignIn = () => {
    if (user) return false;
    toast({ title: "Please sign in first", description: "You need an account so we know whose plan it is." });
    navigate("/auth", { state: { from: "/pricing" } });
    return true;
  };

  const handleBuyOnce = async (item: OnceItem) => {
    if (needsSignIn()) return;
    setLoadingTier(item === "pack" ? "pro" : item === "max_pack" ? "max" : "resume");
    trackPricingEvent("click", item);
    try {
      const { paid, ready } = await buy(PRODUCTS[item]);
      if (!paid) return;
      trackPricingEvent("success", item);
      setBought({ item, status: ready ? "active" : "delayed" });
      loadProfile();
    } finally {
      setLoadingTier(null);
    }
  };

  const handleSubscribe = async (tier: PaidTier) => {
    if (needsSignIn()) return;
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

  const waiting = loadingTier !== null || authLoading || planLoading || waitingForPlan;
  /** Without a plan that can be chosen. Someone with days left buys months, so those days still count. */
  const asPack = onPro || onMax ? canExtend : term === "pack";
  const buyButton = (tier: PaidTier, label: string) => (
    <Button onClick={() => (asPack ? handleBuyOnce(PACKS[tier]) : handleSubscribe(tier))} disabled={waiting} className="h-auto min-h-12 w-full whitespace-normal text-base font-semibold">
      {loadingTier === tier && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
      {loadingTier === tier ? "Opening checkout…" : label}
    </Button>
  );
  const currentButton = (
    <Button variant="outline" disabled className="h-12 w-full text-base">
      <Check className="h-4 w-4 mr-2 text-primary" /> Current plan
    </Button>
  );

  const includedButton = <Button variant="outline" disabled className="h-auto min-h-12 w-full whitespace-normal text-base">Included</Button>;

  const plans: PlanColumn[] = [
    {
      id: "free",
      name: "Free",
      price: "₹0",
      cadence: "no card needed",
      note: freeLimit > 0 ? `${resumes(freeLimit)} to try it out` : "Build and preview",
      badge: user && !planLoading && currentPlan === "free" ? "Your plan" : undefined,
      action: <Button variant="outline" onClick={() => navigate("/tools/resume-builder")} className="h-12 w-full text-base">Start building</Button>,
    },
    {
      id: "resume",
      name: "One more resume",
      price: RESUME_PRICE,
      cadence: "once",
      note: "Your resume, as many versions as you need. PDF and 3 resume checks. No autopay.",
      action: currentPlan !== "free" ? (
        includedButton
      ) : (
        <Button variant="outline" onClick={() => handleBuyOnce("resume")} disabled={waiting} className="h-12 w-full text-base font-semibold">
          {loadingTier === "resume" && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          {loadingTier === "resume" ? "Opening checkout…" : `Pay ${RESUME_PRICE} once`}
        </Button>
      ),
    },
    {
      id: "pro",
      name: "Pro",
      price: onMax ? PRO_PRICE : asPack ? PACK_PRICE : onPro && ownPrice ? ownPrice : PRO_PRICE,
      cadence: asPack && !onMax ? "for 3 months" : "a month",
      note: onMax ? "Max includes everything in Pro." : asPack ? "About ₹4 a day. No autopay." : onPro ? "Cancel anytime." : "About ₹5 a day. Cancel anytime.",
      badge: onPro ? "Your plan" : onMax ? undefined : "Most useful",
      action: onMax ? includedButton : onPro && !canExtend ? currentButton
        : buyButton("pro", canExtend ? "Add 3 months" : asPack ? "Get 3 months of Pro" : "Get Pro"),
    },
    {
      id: "max",
      name: "Max",
      price: asPack ? MAX_PACK_PRICE : onMax && ownPrice ? ownPrice : MAX_PRICE,
      cadence: asPack ? "for 3 months" : "a month",
      note: onPro && asPack ? "Starts today. Your unused Pro days count towards it."
        : onPro ? "Starts today and replaces your Pro autopay. Unused Pro days aren't refunded."
        : asPack ? "About ₹7 a day. Word files, no autopay."
        : onMax ? "Cancel anytime."
        : "About ₹8 a day. Word files and bigger limits.",
      badge: onMax ? "Your plan" : undefined,
      action: onMax && !canExtend ? currentButton
        : buyButton("max", onPro ? "Move to Max" : canExtend ? "Add 3 months" : asPack ? "Get 3 months of Max" : "Get Max"),
    },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/30 selection:text-primary">
      <Navbar />
      <PaymentThanksDialog
        item={paidTier ?? bought?.item ?? null}
        status={paidTier ? (!waitingForPlan ? "active" : activationDelayed ? "delayed" : "waiting") : bought?.status ?? "active"}
        onClose={() => { setPaidTier(null); setBought(null); }}
        onStart={() => navigate(paidTier || (bought && bought.item !== "resume") ? "/dashboard" : "/tools/resume-builder")}
      />
      <div className="container py-12 max-w-6xl">
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="mb-6 -ml-2 text-muted-foreground hover:text-foreground hover:bg-surface-hover">
          <ArrowLeft className="h-4 w-4 mr-1" /> Back
        </Button>

        <div className="mb-10">
          <h1 className="font-display text-[clamp(1.8rem,3.4vw,2.5rem)] font-bold leading-tight">Start free. Pay only when you need more.</h1>
          <p className="mt-2 max-w-[38em] text-[1.05rem] text-muted-foreground">Compare what you get with each plan, and what you don't.</p>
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
                  {profile?.scans_used_month ?? 0} resume checks used {hasPlan && status !== "prepaid" ? "since your last payment" : "this month"}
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

        {!onPro && !onMax && (
          <fieldset className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
            <legend className="sr-only">How to pay for Pro or Max</legend>
            <div className="grid w-full grid-cols-2 gap-1 rounded-[10px] border border-input bg-card p-1 sm:w-auto">
              {([["month", "Monthly"], ["pack", "3 months"]] as const).map(([value, label]) => (
                <label key={value} className={`flex min-h-11 cursor-pointer items-center justify-center rounded-[7px] px-6 font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${term === value ? "bg-primary text-primary-foreground" : "hover:bg-surface-hover"}`}>
                  <input type="radio" name="term" value={value} className="sr-only" checked={term === value} disabled={loadingTier !== null} onChange={() => setTerm(value)} />
                  {label}
                </label>
              ))}
            </div>
            <p className="text-muted-foreground" aria-live="polite">
              {term === "pack" ? "Paid once, no autopay." : `Pay for 3 months and save ${PACK_SAVING} on Pro or ${MAX_PACK_SAVING} on Max.`}
            </p>
          </fieldset>
        )}

        <PlanTable freeLimit={freeLimit} plans={plans} picked={picked} onPick={setPicked} />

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
                until the end of the current billing cycle. The 3-month packs never renew, so there is nothing to cancel.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="limit" className="px-5">
              <AccordionTrigger className="text-left">What happens when I run out of resume checks?</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">
                Free gives 1 resume check a month and starts again on the 1st. Pro gives 50 and Max gives 100. They start again with each
                monthly payment, or every 30 days with a 3-month pack. If you run out, ₹49 adds one more resume and 3 checks that don't expire.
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
                With Pro you can make resumes for 3 people a month, including you, and with Max for 10. We count people by the name on the resume, so changing the template or the wording never counts. A free resume can be downloaded again for 24 hours, so fixing a typo costs nothing.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="word" className="px-5">
              <AccordionTrigger className="text-left">Can I download a Word file?</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">
                Yes, with Max. Every plan downloads PDF. If you bought Pro or the ₹49 resume while Word was part of it, you keep Word for
                the time, or the resume, you paid for.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="move" className="px-5">
              <AccordionTrigger className="text-left">Can I move from Pro to Max?</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">
                Yes, at any time. If you pay for Pro monthly, Max starts right away and your Pro autopay stops. The Pro days you haven't used
                aren't refunded. If you have Pro without autopay, your unused days count towards 3 months of Max: 5 days of Pro become 3 days of Max.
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
            <AccordionItem value="paid-not-changed" className="px-5">
              <AccordionTrigger className="text-left">I paid, but my plan hasn't changed. What now?</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">
                Please don't pay again. Wait a few minutes and refresh the page. If it still hasn't changed, write to us from your account's
                email with the date of the payment.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="refund" className="px-5">
              <AccordionTrigger className="text-left">Can I get a refund?</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">
                Yes, within 24 hours of paying, if you haven't used what you bought. Double charges are always refunded in full. See
                our <Link className="text-primary underline" to="/refund-policy">Refund Policy</Link>.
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
                  Nothing changes. You keep your 10 resume checks a month and unlimited resume downloads until you cancel. We no longer sell this plan to new customers.
                </AccordionContent>
              </AccordionItem>
            )}
          </Accordion>
          <AskQuery className="mt-8" />
        </section>

        <p className="mt-10 text-sm text-muted-foreground">
          Secure UPI and card payments by Razorpay · Autopay for monthly plans only, cancel anytime · GST included ·{" "}
          <Link to="/terms-of-service" className="underline hover:text-primary">Terms</Link> ·{" "}
          <Link to="/privacy-policy" className="underline hover:text-primary">Privacy</Link> ·{" "}
          <Link to="/refund-policy" className="underline hover:text-primary">Refund Policy</Link>
        </p>
      </div>
    </div>
  );
}
