import { Link, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/hooks/useAuth";
import { hasPro, usePlan } from "@/hooks/usePlan";
import { useFreeTries } from "@/lib/freeTries";
import { PRO_CHECKS, PRO_PRICE } from "@/lib/prices";

interface Props {
  title: string;
  desc: string;
  /** What a finished result looks like, for people without Pro. */
  sample: React.ReactNode;
  /** Set when everyone may use this tool once. */
  freeTry?: "compare" | "skill_gap";
  /** Gets true when this is the free try. */
  children: React.ReactNode | ((isTry: boolean) => React.ReactNode);
}

/** A tool that comes with Pro. Everyone else gets their free try, if it has one, and then sees an example. The server checks too. */
export function ProTool({ title, desc, sample, freeTry, children }: Props) {
  const plan = usePlan();
  const { user } = useAuth();
  const { pathname } = useLocation();
  const { tries } = useFreeTries(Boolean(freeTry && plan && !hasPro(plan)));
  const open = (isTry: boolean) => <>{typeof children === "function" ? children(isTry) : children}</>;
  if (hasPro(plan)) return open(false);
  // The answer isn't asked for again after the try, so the result stays on screen.
  if (freeTry && user && tries && !tries[freeTry]) return open(true);
  const waiting = plan === null || Boolean(freeTry && user && !tries);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container max-w-5xl py-10">
        {waiting ? (
          <div className="flex justify-center py-20" role="status" aria-label="Loading"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
        ) : (
          <>
            <h1 className="font-display text-[clamp(1.8rem,3.4vw,2.5rem)] font-bold leading-tight">{title}</h1>
            <p className="mt-2 max-w-[38em] text-[1.05rem] text-muted-foreground">{desc}</p>
            <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              <section aria-label="Example" className="rounded-lg border border-border bg-card p-6 sm:p-9">
                <span className="mb-5 inline-block bg-mark px-1.5 py-0.5 text-sm font-semibold text-mark-foreground">Example</span>
                {sample}
              </section>
              <aside className="rounded-lg bg-forest p-7 text-white">
                {freeTry && !user ? (
                  <>
                    <h2 className="font-display text-2xl font-bold">Try it once, free</h2>
                    <p className="mt-2 text-white/80">Sign in and make one with your own resume. No card needed.</p>
                    <Button asChild variant="mark" size="lg" className="mt-6 w-full"><Link to="/auth" state={{ from: pathname }}>Sign in to try it</Link></Button>
                    <p className="mt-4 text-center text-white/80">Need more? <Link to="/pricing" className="font-semibold text-white underline">See plans</Link></p>
                  </>
                ) : (
                <>
                {freeTry && <p className="mb-2 font-semibold text-white/80">You've used your free try</p>}
                <h2 className="font-display text-2xl font-bold">Make yours with Pro</h2>
                <p className="mt-2 text-white/80">{PRO_PRICE} a month, cancel anytime. You also get unlimited versions of your resume, AI rewrites and {PRO_CHECKS} resume checks a month.</p>
                <Button asChild variant="mark" size="lg" className="mt-6 w-full"><Link to="/pricing">See plans</Link></Button>
                </>
                )}
              </aside>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
