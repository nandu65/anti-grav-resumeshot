import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Target, Wand2, Sparkles, Loader2, TrendingUp, TrendingDown, Minus, Wand } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Navbar } from "@/components/Navbar";
import { supabase } from "@/integrations/supabase/client";
import { ToastAction } from "@/components/ui/toast";
import { getFunctionErrorBody, getFunctionErrorMessage } from "@/lib/functionError";
import {
  buildV2KeywordMapping,
  runLocalAtsV2Preview,
  type V2KeywordMappingRow,
} from "@/lib/atsService";
import { toast } from "@/hooks/use-toast";
import { RESUME_PRICE } from "@/lib/prices";
import { useAuth } from "@/hooks/useAuth";

interface AtsResult {
  score: number;
  matched_keywords: string[];
  missing_keywords: string[];
  improvements: string[];
  /** False when only a part is shown. The counts cover everything that was found. */
  full: boolean;
  missing_count: number;
  improvements_count: number;
}

/** Keeps what a visitor typed while they sign in. */
const DRAFT_KEY = "keyword-check:draft";
function takeDraft(): { resume: string; jd: string } {
  try {
    const saved = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? "null");
    sessionStorage.removeItem(DRAFT_KEY);
    return { resume: String(saved?.resume ?? ""), jd: String(saved?.jd ?? "") };
  } catch {
    return { resume: "", jd: "" };
  }
}

// Stable key for "same JD" tracking so we can show improvement vs the original.
function jdKey(jd: string) {
  return jd.trim().replace(/\s+/g, " ").slice(0, 400).toLowerCase();
}

// Per-JD baseline persisted across reloads.
function loadBaseline(jd: string): number | null {
  if (typeof window === "undefined") return null;
  const v = localStorage.getItem(`ats-baseline:${jdKey(jd)}`);
  return v ? Number(v) : null;
}
function saveBaseline(jd: string, score: number) {
  if (typeof window === "undefined") return;
  localStorage.setItem(`ats-baseline:${jdKey(jd)}`, String(score));
}

const SAMPLE_RESUME = `Alex Morgan — Senior Software Engineer
San Francisco, CA · alex.morgan@example.com · linkedin.com/in/alexmorgan

SUMMARY
Full-stack engineer with 6+ years building scalable React + Node platforms used by millions. Deep AWS + PostgreSQL experience.

EXPERIENCE
Acme Corp — Senior Software Engineer (Jan 2022 – Present)
- Led migration from monolith to microservices, cut deploy time by 70%.
- Built real-time analytics pipeline processing 5M events/day on AWS.
- Mentored 6 engineers; introduced code-review standards adopted org-wide.

Northwind Labs — Software Engineer (Jun 2019 – Dec 2021)
- Built customer dashboard in React + TypeScript, boosted retention by 18%.
- Owned CI/CD in GitHub Actions, reduced flaky failures from 12% to 1%.

EDUCATION
UC Berkeley — B.S. Computer Science, 2019

SKILLS
React, TypeScript, Node.js, PostgreSQL, Redis, AWS, Docker, GraphQL`;

const SAMPLE_JD = `We are hiring a Senior Software Engineer to build and scale our React + Node platform (used by 2M+ users).
Responsibilities: architect microservices, own CI/CD, mentor engineers, drive code quality.
Must have: 5+ years JS/TS, React, Node.js, PostgreSQL, AWS, Docker. Nice to have: Kubernetes, GraphQL, event-driven systems.`;

export default function KeywordDensityTool() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [draft] = useState(takeDraft);
  const [resume, setResume] = useState(draft.resume);
  const [jd, setJd] = useState(draft.jd);
  const [scored, setScored] = useState("");
  const [result, setResult] = useState<AtsResult | null>(null);
  const [v2Mapping, setV2Mapping] = useState<V2KeywordMappingRow[] | null>(null);
  const [previousScore, setPreviousScore] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  const isSample = resume === SAMPLE_RESUME && jd === SAMPLE_JD;
  const hidden = result && !result.full
    ? result.missing_count - result.missing_keywords.length + result.improvements_count - result.improvements.length
    : 0;

  const score = result?.score ?? 0;
  const scoreColor = score >= 75 ? "text-primary" : score >= 50 ? "text-warning" : "text-destructive";
  const delta = result && previousScore != null ? score - previousScore : null;

  const runScore = async () => {
    if (!resume.trim() || !jd.trim()) return;
    if (!user && !isSample) {
      try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ resume, jd })); } catch { /* storage blocked */ }
      toast({ title: "Sign in to check your resume", description: "You get 1 free job check a month. What you typed comes with you." });
      navigate("/auth", { state: { from: "/tools/keyword-density" } });
      return;
    }
    // The same resume and job give the same score, so don't use up another check.
    if (result && scored === resume + jd) {
      toast({ title: "Nothing has changed", description: "Edit your resume or the job first, then check again." });
      return;
    }
    setLoading(true);

    // Capture baseline BEFORE this run so we can show improvement.
    const baseline = loadBaseline(jd);
    setPreviousScore(baseline);

    try {
      const v2Res = await runLocalAtsV2Preview({
        userId: "keyword-density-tool",
        resumeText: resume,
        jobDescription: jd,
      });
      setV2Mapping(buildV2KeywordMapping(v2Res));

      const { data, error } = await supabase.functions.invoke("ats-score", {
        body: { resume, jobDescription: jd, preview: isSample },
      });
      const { code } = await getFunctionErrorBody(error);
      if (code === "limit_reached") {
        toast({
          title: "No job checks left",
          description: await getFunctionErrorMessage(error),
          action: <ToastAction altText="See plans" onClick={() => navigate("/pricing")}>See plans</ToastAction>,
        });
        return;
      }
      if (error) throw new Error(await getFunctionErrorMessage(error));
      if ((data as any)?.error) throw new Error((data as any).error);

      const r = data as AtsResult;
      setResult(r);
      setScored(resume + jd);

      // First scan for this JD becomes the baseline; subsequent scans are compared to it.
      if (baseline == null) saveBaseline(jd, r.score);

      toast({
        title: "ATS score ready",
        description: baseline == null
          ? `Baseline set at ${r.score}/100`
          : `${r.score}/100 (${r.score - baseline >= 0 ? "+" : ""}${r.score - baseline} vs original)`,
      });
    } catch (e: any) {
      toast({ title: "We couldn't check your resume", description: e?.message ?? "Unknown error", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const resetBaseline = () => {
    if (!jd.trim()) return;
    localStorage.removeItem(`ats-baseline:${jdKey(jd)}`);
    setPreviousScore(null);
    toast({ title: "Baseline cleared", description: "Next scan will set a new original score." });
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="container py-10 max-w-5xl">
        <div className="flex items-start justify-between gap-4 mb-8 flex-wrap">
          <div className="flex items-center gap-3">
            <div>
              <h1 className="font-display text-[clamp(1.8rem,3.4vw,2.5rem)] font-bold leading-tight">ATS Score & Keyword Meter</h1>
              <p className="text-muted-foreground text-sm mt-1">
                The same resume and job always get the same score, so you can see your progress
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            onClick={() => {
              setResume(SAMPLE_RESUME);
              setJd(SAMPLE_JD);
              toast({ title: "Sample loaded", description: "Try 'Analyze ATS Score' to see it in action." });
            }}
            className="border-primary/40 hover:border-primary hover:bg-primary/5 shrink-0"
          >
            <Wand className="h-4 w-4 mr-2 text-primary" />
            Fill with sample data
          </Button>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-border bg-gradient-card p-6 shadow-card">
            <Label className="text-sm font-semibold">Resume</Label>
            <Textarea
              value={resume}
              onChange={(e) => setResume(e.target.value)}
              placeholder="Paste your resume..."
              className="mt-1.5 min-h-[240px] tabular-nums text-xs"
            />
          </div>
          <div className="rounded-xl border border-border bg-gradient-card p-6 shadow-card">
            <Label className="text-sm font-semibold">Job description</Label>
            <Textarea
              value={jd}
              onChange={(e) => setJd(e.target.value)}
              placeholder="Paste JD..."
              className="mt-1.5 min-h-[240px]"
            />
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3 flex-wrap">
          <p className="text-sm text-muted-foreground">{isSample ? "The sample is free" : "Uses 1 job check"}</p>
          {jd.trim() && loadBaseline(jd) != null && (
            <Button variant="ghost" onClick={resetBaseline} className="h-12">
              Reset baseline
            </Button>
          )}
          <Button
            onClick={runScore}
            size="lg"
            disabled={!resume.trim() || !jd.trim() || loading}
            className="bg-gradient-primary text-primary-foreground hover:opacity-90 shadow-glow h-12 px-8"
          >
            {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Sparkles className="h-4 w-4 mr-2" />}
            {loading ? "Scoring…" : "Analyze ATS Score"}
          </Button>
        </div>

        {result && (
          <>
            <div className="mt-8 grid lg:grid-cols-5 gap-5">
              <div className="lg:col-span-3 rounded-xl border border-border bg-gradient-card p-7 shadow-card flex items-center gap-7">
                <div className="relative h-32 w-32 shrink-0">
                  <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="42" stroke="hsl(var(--muted))" strokeWidth="8" fill="none" />
                    <circle
                      cx="50"
                      cy="50"
                      r="42"
                      stroke="hsl(var(--primary))"
                      strokeWidth="8"
                      fill="none"
                      strokeLinecap="round"
                      strokeDasharray={`${(score / 100) * 264} 264`}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <div className={`font-display text-4xl font-bold ${scoreColor}`}>{score}</div>
                    <div className="text-xs text-muted-foreground font-semibold">
                      / 100
                    </div>
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                    <Target className="h-3.5 w-3.5" /> ATS Match Score
                  </div>
                  <h2 className="font-display text-2xl font-bold mt-2">
                    {score >= 80
                      ? "Strong match"
                      : score >= 65
                      ? "Good — push it higher"
                      : score >= 45
                      ? "Needs more tailoring"
                      : "Significant gaps"}
                  </h2>
                  {delta != null ? (
                    <div className="mt-2 inline-flex items-center gap-2 rounded-full border border-border bg-background/60 px-3 py-1 text-sm">
                      {delta > 0 ? (
                        <TrendingUp className="h-4 w-4 text-primary" />
                      ) : delta < 0 ? (
                        <TrendingDown className="h-4 w-4 text-destructive" />
                      ) : (
                        <Minus className="h-4 w-4 text-muted-foreground" />
                      )}
                      <span className="font-semibold">
                        {delta > 0 ? `+${delta}` : delta} pts
                      </span>
                      <span className="text-muted-foreground">vs original ({previousScore})</span>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground mt-1">
                      First scan — saved as your baseline. Re-scan an optimized version to see improvement.
                    </p>
                  )}
                </div>
              </div>

              <div className="lg:col-span-2 rounded-xl border border-border bg-gradient-card p-7 shadow-card">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                  <Sparkles className="h-3.5 w-3.5" /> How it's scored
                </div>
                <div className="font-display text-xl font-bold mt-2">Compared with the job</div>
                <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                  We count the job's keywords and skills in your resume, results with numbers, and clear sections. Employers' own systems may score differently.
                </p>
              </div>
            </div>

            <div className="mt-6 grid md:grid-cols-2 gap-5">
              <div className="rounded-xl border border-border bg-card p-6 shadow-card">
                <div className="text-xs font-semibold text-primary mb-3">
                  Matched keywords ({result.matched_keywords.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {result.matched_keywords.map((k) => (
                    <span
                      key={k}
                      className="inline-flex rounded-full bg-primary/10 text-primary px-2.5 py-0.5 text-xs font-medium"
                    >
                      {k}
                    </span>
                  ))}
                  {result.matched_keywords.length === 0 && (
                    <span className="text-xs text-muted-foreground">None detected</span>
                  )}
                </div>
              </div>
              <div className="rounded-xl border border-border bg-card p-6 shadow-card">
                <div className="text-xs font-semibold text-destructive mb-3">
                  Missing keywords ({result.missing_count})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {result.missing_keywords.map((k) => (
                    <span
                      key={k}
                      className="inline-flex rounded-full border border-destructive/30 bg-destructive/5 text-foreground/80 px-2.5 py-0.5 text-xs font-medium"
                    >
                      {k}
                    </span>
                  ))}
                  {result.missing_count > result.missing_keywords.length && (
                    <span className="px-1 py-0.5 text-xs text-muted-foreground">and {result.missing_count - result.missing_keywords.length} more</span>
                  )}
                  {result.missing_keywords.length === 0 && (
                    <span className="text-xs text-muted-foreground">None — great coverage!</span>
                  )}
                </div>
              </div>
            </div>

            {(result.improvements.length > 0 || hidden > 0) && (
              <div className="mt-6 rounded-xl border border-primary/40 bg-gradient-card p-6 shadow-card relative overflow-hidden">
                <div className="flex items-center gap-2 mb-4">
                  <div className="h-8 w-8 rounded-lg bg-gradient-primary text-primary-foreground flex items-center justify-center shadow-glow">
                    <Wand2 className="h-4 w-4" />
                  </div>
                  <h3 className="font-display font-semibold">Top ways to improve</h3>
                </div>
                <ol className="space-y-2.5">
                  {result.improvements.map((r, i) => (
                    <li key={i} className="flex gap-3 text-sm">
                      <span className="h-6 w-6 shrink-0 rounded-full bg-primary/15 text-primary text-xs font-bold flex items-center justify-center">
                        {i + 1}
                      </span>
                      <span className="leading-relaxed">{r}</span>
                    </li>
                  ))}
                </ol>

                {hidden > 0 && (
                  <div className="mt-6 flex flex-col items-start justify-between gap-4 rounded-lg border border-border bg-background p-5 sm:flex-row sm:items-center">
                    <div>
                      <div className="font-display text-base font-semibold">{hidden} more {hidden === 1 ? "suggestion" : "suggestions"}</div>
                      <p className="text-sm text-muted-foreground">The full report comes with the one-time {RESUME_PRICE} resume and with Pro.</p>
                    </div>
                    <Button onClick={() => navigate("/pricing")} size="lg" className="h-11 w-full px-5 sm:w-auto">See plans</Button>
                  </div>
                )}
              </div>
            )}
            {result.full && v2Mapping && v2Mapping.length > 0 && (
              <div className="mt-6 rounded-xl border border-border bg-card p-6 shadow-card space-y-3" data-testid="v2-keyword-mapping">
                <div>
                  <h3 className="font-display font-semibold text-base">
                    How each job requirement matches your resume ({v2Mapping.length})
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Exact mentions are counted separately from matches in meaning.
                  </p>
                </div>
                <div className="divide-y divide-border rounded-xl border border-border overflow-hidden">
                  {v2Mapping.map((row, idx) => (
                    <div key={idx} className="p-3 bg-background/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="space-y-0.5">
                        <div className="font-medium text-foreground">{row.requirementText}</div>
                        <div className="text-xs text-muted-foreground">
                          Canonical: {row.canonicalTerms.join(", ")} · Sections: {row.sections.length ? row.sections.join(", ") : "None"}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="tabular-nums text-xs px-2 py-0.5 rounded bg-muted">
                          {row.literalOccurrences} literal hit(s)
                        </span>
                        <span className="text-xs px-2 py-0.5 rounded border border-border capitalize">
                          {row.classification.replace(/_/g, " ")}
                        </span>
                        {row.stuffingRisk && (
                          <span className="text-xs px-2 py-0.5 rounded bg-warning/15 text-warning border border-warning/30">
                            Mentioned without experience
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
