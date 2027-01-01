import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Navbar } from "@/components/Navbar";
import { hasPro, usePlan } from "@/hooks/usePlan";
import { PRO_CHECKS, PRO_PRICE } from "@/lib/prices";

interface Props {
  title: string;
  desc: string;
  /** What a finished result looks like, for people without Pro. */
  sample: React.ReactNode;
  children: React.ReactNode;
}

/** A tool that comes with Pro. Everyone else sees an example of what it makes. The server checks the plan too. */
export function ProTool({ title, desc, sample, children }: Props) {
  const plan = usePlan();
  if (hasPro(plan)) return <>{children}</>;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container max-w-5xl py-10">
        {plan === null ? (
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
                <h2 className="font-display text-2xl font-bold">Make yours with Pro</h2>
                <p className="mt-2 text-white/80">{PRO_PRICE} a month, cancel anytime. You also get unlimited versions of your resume, AI rewrites and {PRO_CHECKS} resume checks a month.</p>
                <Button asChild variant="mark" size="lg" className="mt-6 w-full"><Link to="/pricing">See plans</Link></Button>
              </aside>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
