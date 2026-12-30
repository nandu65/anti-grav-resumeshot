import { Logo } from "@/components/Logo";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ArrowRight, Loader2 } from "lucide-react";

interface Share {
  ats_score: number | null;
  recruiter_score: number | null;
  job_match_score: number | null;
  score_label: string | null;
  title: string | null;
  company: string | null;
  role: string | null;
  created_at: string;
}

export default function SharePage() {
  const { token } = useParams<{ token: string }>();
  const [loading, setLoading] = useState(true);
  const [share, setShare] = useState<Share | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!token) return;
    document.title = "Resume Score — ResumeShot";
    (async () => {
      const { data } = await supabase.rpc("get_shared_score", { _token: token });
      const row = Array.isArray(data) ? data[0] : data;
      if (!row) setNotFound(true);
      else setShare(row as Share);
      setLoading(false);
      // fire-and-forget view bump
      supabase.functions.invoke("share-view", { body: { token } }).catch(() => {});
    })();
  }, [token]);

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-background"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  }

  if (notFound || !share) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4 text-center">
        <div className="max-w-md">
          <h1 className="font-display text-2xl font-bold">This score card is unavailable</h1>
          <p className="text-muted-foreground mt-2">The link may have expired or been removed.</p>
          <Button asChild className="mt-6 bg-gradient-primary text-primary-foreground"><Link to="/">Analyze your resume</Link></Button>
        </div>
      </div>
    );
  }

  const score = share.ats_score ?? 0;
  const pct = Math.max(0, Math.min(100, score));

  return (
    <div className="min-h-screen bg-background">
      <div className="container max-w-2xl py-8 sm:py-14">
        <Link to="/" aria-label="ResumeShot home" className="mb-8 inline-block"><Logo /></Link>

        <div className="rounded-lg border border-border bg-card p-6 sm:p-10">
          <h1 className="text-lg font-semibold">
            Resume match{(share.company || share.role) && <span className="font-normal text-muted-foreground"> for {[share.role, share.company].filter(Boolean).join(", ")}</span>}
          </h1>
          <div className="mt-4 flex items-end gap-3">
            <span className="font-display text-[clamp(4.5rem,18vw,7rem)] font-bold leading-[.85] tracking-tighter">{score}</span>
            <span className="pb-1 text-muted-foreground">out of 100</span>
          </div>
          <div className="mt-6 h-3 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-leaf" style={{ width: `${pct}%` }} /></div>
          <p className="mt-5"><span className="bg-mark px-1.5 py-0.5 font-semibold text-mark-foreground">{share.score_label || "Checked"}</span></p>
          {(share.recruiter_score != null || share.job_match_score != null) && (
            <dl className="mt-7 grid grid-cols-2 gap-6 border-t border-border pt-6">
              {share.job_match_score != null && <div><dt className="text-muted-foreground">Fits the job</dt><dd className="font-display text-3xl font-bold">{share.job_match_score}</dd></div>}
              {share.recruiter_score != null && <div><dt className="text-muted-foreground">Reads well to a recruiter</dt><dd className="font-display text-3xl font-bold">{share.recruiter_score}</dd></div>}
            </dl>
          )}

          <div className="mt-8 pt-6 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-sm text-muted-foreground">Checked with ResumeShot on {new Date(share.created_at).toLocaleDateString()}</div>
            <Button asChild size="lg" className="bg-gradient-primary text-primary-foreground hover:opacity-90 shadow-glow">
              <Link to="/">Check your resume <ArrowRight className="h-4 w-4 ml-1.5" /></Link>
            </Button>
          </div>
        </div>

        <p className="mt-6 text-sm text-muted-foreground">See what your own resume is missing at <Link to="/" className="text-leaf underline">resumeshot.in</Link>.</p>
      </div>
    </div>
  );
}
