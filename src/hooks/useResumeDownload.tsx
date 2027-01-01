import { useCallback, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { SupportEmail } from "@/components/Support";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/useAuth";
import { RESUME_PRICE, useResumePass } from "@/hooks/useResumePass";
import { askForResume, freeResumes, useFreeResumeLimit, type ResumeAccess, type ResumeFormat } from "@/lib/resumeAccess";
import { MAX_NAMES, MAX_PRICE, PRO_PRICE, RESUME_CHECKS } from "@/lib/prices";
import { carryGuestWork } from "@/lib/builder/guestWork";

interface Request {
  name: string;
  format: ResumeFormat;
  make: () => unknown;
}

type View =
  | { kind: "sign-in" }
  | { kind: "confirm"; request: Request; access: ResumeAccess }
  | { kind: "pay"; request?: Request; access?: ResumeAccess; reason: "limit" | "format" | "polish" | "names" | "word" }
  | { kind: "delayed" };

const PAYMENT_WAIT_MS = 60_000;

const dayAndMonth = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" });

/** The first name on Pro or Max is normally the person's own, so only the next ones are worth a question. */
const takesAnotherName = (a: ResumeAccess) => a.source === "plan" && a.new_name === true && (a.names_left ?? 0) < (a.names_limit ?? 0);

/**
 * Every resume download goes through here. The server decides; this shows what it said:
 * sign in, use a free resume, or pay. Render `dialog` once on the page.
 */
export function useResumeDownload(page: string) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const freeLimit = useFreeResumeLimit();
  const { buy } = useResumePass();
  const [view, setView] = useState<View | null>(null);
  const [busy, setBusy] = useState(false);
  const working = useRef(false);

  /** One request at a time, so a double click can't download twice. */
  const once = useCallback(async (task: () => Promise<void>) => {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    try {
      await task();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong. Please try again.");
    } finally {
      working.current = false;
      setBusy(false);
    }
  }, []);

  const askToPay = (request: Request, access: ResumeAccess) =>
    setView({ kind: "pay", request, access, reason: access.reason === "format" || access.reason === "names" || access.reason === "word" ? access.reason : "limit" });

  const count = useCallback(async (request: Request) => {
    const access = await askForResume(request.name, request.format, true);
    if (!access.allowed) { askToPay(request, access); return; }
    setView(null);
    await request.make();
  }, []);

  const download = useCallback((name: string, format: ResumeFormat, make: () => unknown) => once(async () => {
    const request = { name, format, make };
    if (!name.trim()) { toast.error("Add your name first."); return; }
    if (!user) { setView({ kind: "sign-in" }); return; }
    const access = await askForResume(name, format, false);
    if (access.reason === "no_name") { toast.error("Add your name first."); return; }
    if (!access.allowed) { askToPay(request, access); return; }
    if (access.source === "free" || access.source === "new_pass" || takesAnotherName(access)) {
      setView({ kind: "confirm", request, access });
      return;
    }
    await count(request);
  }), [user, once, count]);

  const pay = (from: Extract<View, { kind: "pay" }>) => once(async () => {
    // The payment window can't be typed in while one of our own windows holds the focus.
    setView(null);
    const { paid, ready } = await buy();
    if (!paid) { setView(from); return; }
    if (!from.request) {
      toast.success(ready ? "Payment received. You can polish this resume now." : "Payment received. Please wait a minute, then try again.");
      return;
    }
    const until = Date.now() + (ready ? 0 : PAYMENT_WAIT_MS);
    for (;;) {
      const access = await askForResume(from.request.name, from.request.format, false);
      if (access.allowed) { await count(from.request); return; }
      if (Date.now() >= until) { setView({ kind: "delayed" }); return; }
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
  });

  const signIn = () => {
    carryGuestWork();
    navigate("/auth", { state: { from: page } });
  };

  const dialog = (
    <Dialog open={view !== null} onOpenChange={(open) => { if (!open && !busy) setView(null); }}>
      <DialogContent className="sm:max-w-md">
        {view?.kind === "sign-in" && (
          <>
            <DialogHeader className="text-left">
              <DialogTitle className="font-display text-2xl">Sign in to download</DialogTitle>
              <DialogDescription className="text-base">
                {freeLimit > 0 ? `You get ${freeResumes(freeLimit)} as PDF, with no card needed. ` : ""}Your resume comes with you.
              </DialogDescription>
            </DialogHeader>
            <Button onClick={signIn} className="h-12 w-full text-base">Sign in or create an account</Button>
          </>
        )}

        {view?.kind === "confirm" && (
          <>
            <DialogHeader className="text-left">
              <DialogTitle className="font-display text-2xl">
                {view.access.source === "free" ? "Use a free resume?" : view.access.source === "plan" ? "Add another person?" : "Use your paid resume?"}
              </DialogTitle>
              <DialogDescription className="text-base">
                {view.access.source === "free"
                  ? `You have ${view.access.free_left} of ${freeResumes(view.access.free_limit ?? freeLimit)} left.`
                  : view.access.source === "plan"
                  ? `You can make resumes for ${view.access.names_limit} people a month. You have ${view.access.names_left} left.`
                  : `Download it as ${view.access.word ? "PDF or Word" : "PDF"}, as often as you like.`}
              </DialogDescription>
            </DialogHeader>
            <div className="rounded-lg bg-background p-4">
              <p className="text-sm text-muted-foreground">This resume is for</p>
              <p className="break-words font-display text-xl font-bold">{view.request.name}</p>
            </div>
            <p className="text-muted-foreground">
              Check the spelling: a different name counts as another {view.access.source === "plan" ? "person" : "resume"}.
              {view.access.source === "free" && " You can fix anything else and download it again free for 24 hours."}
            </p>
            <Button onClick={() => once(() => count(view.request))} disabled={busy} className="h-12 w-full text-base">
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Download
            </Button>
          </>
        )}

        {view?.kind === "pay" && view.reason === "word" && (
          <>
            <DialogHeader className="text-left">
              <DialogTitle className="font-display text-2xl">Word files come with Max</DialogTitle>
              <DialogDescription className="text-base">
                {view.access?.plan !== "free" || (view.access?.free_left ?? 0) === 0 ? "To download a PDF, pick PDF in the menu. " : "The PDF is still free for you. "}Your work is saved.
              </DialogDescription>
            </DialogHeader>
            <div className="rounded-lg border border-primary p-4">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-semibold">Max</span>
                <span><strong className="font-display text-2xl">{MAX_PRICE}</strong> <span className="text-sm text-muted-foreground">a month</span></span>
              </div>
              <ul className="mt-3 space-y-1.5">
                {["Word and PDF, as often as you like", `Resumes for ${MAX_NAMES} people a month`, "Everything in Pro, with higher limits", "Cancel anytime"].map((line) => (
                  <li key={line} className="flex gap-2"><Check className="mt-0.5 h-5 w-5 shrink-0 text-leaf" aria-hidden="true" /> {line}</li>
                ))}
              </ul>
              <Button asChild className="mt-4 h-12 w-full text-base"><Link to="/pricing?plan=max">See Max</Link></Button>
            </div>
          </>
        )}

        {view?.kind === "pay" && view.reason !== "word" && (
          <>
            <DialogHeader className="text-left">
              <DialogTitle className="font-display text-2xl">
                {view.reason === "format" ? "This file type is for paid resumes"
                  : view.reason === "polish" ? "You've used your free polish"
                  : view.reason === "names" ? `You've made resumes for ${view.access?.names_limit} people this month`
                  : view.access?.free_limit === 0 ? "Download this resume"
                  : view.access?.counted_by === "device" ? "This device's free resumes are used"
                  : `You've used your ${freeResumes(view.access?.free_limit ?? freeLimit)}`}
              </DialogTitle>
              <DialogDescription className="text-base">
                {view.reason === "format" && (view.access?.free_left ?? 0) > 0 ? "The PDF is still free for you. "
                  : view.reason === "limit" && view.access?.counted_by === "device" ? "They're counted per device, so another account won't add more. "
                  : view.reason === "names" ? `You can still edit and download those as often as you like.${view.access?.next_at ? ` You can add another person on ${dayAndMonth(view.access.next_at)}.` : ""} ` : ""}
                Your work is saved.
              </DialogDescription>
            </DialogHeader>
            <div className="rounded-lg border border-primary p-4">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-semibold">This resume</span>
                <span><strong className="font-display text-2xl">{RESUME_PRICE}</strong> <span className="text-sm text-muted-foreground">once</span></span>
              </div>
              <ul className="mt-3 space-y-1.5">
                {["PDF, as often as you like", "AI polish for this resume", `${RESUME_CHECKS} resume checks`, "No autopay"].map((line) => (
                  <li key={line} className="flex gap-2"><Check className="mt-0.5 h-5 w-5 shrink-0 text-leaf" aria-hidden="true" /> {line}</li>
                ))}
              </ul>
              <Button onClick={() => pay(view)} disabled={busy} className="mt-4 h-12 w-full text-base">Pay {RESUME_PRICE} once</Button>
            </div>
            {view.reason !== "names" && (
              <p className="text-center text-muted-foreground">
                Applying to many jobs? <Link to="/pricing" className="font-semibold text-leaf underline">Pro is {PRO_PRICE} a month</Link>
              </p>
            )}
          </>
        )}

        {view?.kind === "delayed" && (
          <>
            <DialogHeader className="text-left">
              <DialogTitle className="font-display text-2xl">Your payment is being confirmed</DialogTitle>
              <DialogDescription className="text-base">
                Please don't pay again. Wait a few minutes, then press Download. If it still doesn't work, email <SupportEmail />.
              </DialogDescription>
            </DialogHeader>
            <Button variant="outline" onClick={() => setView(null)} className="h-12 w-full text-base">Close</Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );

  return { download, busy, dialog, signIn, askToPayForPolish: () => setView({ kind: "pay", reason: "polish" }) };
}
