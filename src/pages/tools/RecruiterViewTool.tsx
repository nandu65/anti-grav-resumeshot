import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Play, RotateCcw, Timer, AlertTriangle, CheckCircle2, Briefcase } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/hooks/useAuth";
import { usePlan } from "@/hooks/usePlan";
import { askForRecruiterView, type ResumeAccess } from "@/lib/resumeAccess";
import { PRO_PRICE, RESUME_PRICE } from "@/lib/prices";
import {
  buildV2RecruiterSummary,
  runLocalAtsV2Preview,
  type V2RecruiterSummary,
} from "@/lib/atsService";

// Simulates a recruiter's 6-second F-pattern skim: top-left dwells heavily,
// second line moderately, then a vertical scan down the left rail.
// We score each line by (position weight) × (density of scannable signals).

const SIGNAL_RE =
  /(\b\d[\d,.]*\s*(%|\+|k|m|x|years?|yrs?|months?|hours?)\b|\b(led|built|shipped|launched|grew|reduced|saved|increased|scaled|managed|owned|drove)\b|@|linkedin|github|\.com|senior|principal|staff|lead|manager|engineer|designer|analyst|director)/gi;

interface LineScore {
  text: string;
  weight: number;   // eye-time weight 0..1
  signals: number;  // signal hits
  heat: number;     // 0..1
}

function fPatternWeight(idx: number, total: number): number {
  const rel = idx / Math.max(1, total - 1);
  // Steep top emphasis, mild mid, drops fast at bottom.
  if (rel < 0.08) return 1.0;
  if (rel < 0.2) return 0.85;
  if (rel < 0.4) return 0.6;
  if (rel < 0.6) return 0.35;
  if (rel < 0.85) return 0.2;
  return 0.1;
}

const SAMPLE = `Alex Morgan
Senior Software Engineer · San Francisco · alex@example.com · linkedin.com/in/alex

SUMMARY
6+ years shipping React + Node platforms used by 2M+ users.

EXPERIENCE
Acme Corp — Senior Software Engineer (2022 – Present)
- Led migration to microservices; cut deploys 70%.
- Built analytics pipeline processing 5M events/day on AWS.

Northwind Labs — Software Engineer (2019 – 2021)
- Grew retention 18% with a redesigned dashboard.

EDUCATION
UC Berkeley — B.S. Computer Science

SKILLS
React, TypeScript, Node, PostgreSQL, AWS, Docker`;

/** Keeps what a visitor pasted while they sign in. */
const DRAFT_KEY = "recruiter-view:draft";
function takeDraft(): string {
  try {
    const saved = sessionStorage.getItem(DRAFT_KEY) ?? "";
    sessionStorage.removeItem(DRAFT_KEY);
    return saved;
  } catch {
    return "";
  }
}

export default function RecruiterViewTool() {
  const { user, loading: authLoading } = useAuth();
  const plan = usePlan();
  const navigate = useNavigate();
  const [text, setText] = useState(takeDraft);
  /** The resume being shown. It follows the text only when the person presses the button. */
  const [resume, setResume] = useState("");
  const [opening, setOpening] = useState(false);
  const [refused, setRefused] = useState<ResumeAccess | null>(null);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [finished, setFinished] = useState(false);
  const [v2Summary, setV2Summary] = useState<V2RecruiterSummary | null>(null);
  const startedRef = useRef<number | null>(null);

  useEffect(() => {
    if (!resume.trim() || resume.trim().length < 20) {
      setV2Summary(null);
      return;
    }
    const timer = setTimeout(() => {
      runLocalAtsV2Preview({ userId: "recruiter-view", resumeText: resume })
        .then((res) => setV2Summary(buildV2RecruiterSummary(res)))
        .catch(() => setV2Summary(null));
    }, 300);
    return () => clearTimeout(timer);
  }, [resume]);

  const lines = useMemo(() => resume.split(/\n/), [resume]);

  const scored: LineScore[] = useMemo(() => {
    const arr = lines.map((text, i) => {
      const weight = fPatternWeight(i, lines.length);
      const signals = (text.match(SIGNAL_RE) || []).length;
      const heat = Math.min(1, weight * (0.4 + signals * 0.35));
      return { text, weight, signals, heat };
    });
    return arr;
  }, [lines]);

  useEffect(() => {
    if (!playing) return;
    startedRef.current = Date.now();
    setElapsed(0);
    setFinished(false);
    const iv = setInterval(() => {
      const e = (Date.now() - (startedRef.current ?? Date.now())) / 1000;
      if (e >= 6) {
        setElapsed(6);
        setPlaying(false);
        setFinished(true);
        clearInterval(iv);
      } else setElapsed(e);
    }, 50);
    return () => clearInterval(iv);
  }, [playing]);

  const show = async () => {
    if (text !== resume && text.trim() !== SAMPLE.trim()) {
      if (!user) {
        try { sessionStorage.setItem(DRAFT_KEY, text); } catch { /* storage blocked */ }
        toast.info("Sign in to see your own resume. What you pasted comes with you.");
        navigate("/auth", { state: { from: "/tools/recruiter-view" } });
        return;
      }
      setOpening(true);
      try {
        const name = text.split("\n").map((line) => line.trim()).find(Boolean) ?? "";
        const access = await askForRecruiterView(name);
        if (access.reason === "no_name") { toast.error("Put your name on the first line."); return; }
        if (!access.allowed) { setRefused(access); return; }
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Something went wrong. Please try again.");
        return;
      } finally {
        setOpening(false);
      }
    }
    setRefused(null);
    setResume(text);
    setPlaying(true);
  };

  const visibleUpTo = playing
    ? Math.floor((elapsed / 6) * lines.length)
    : finished ? lines.length : lines.length;

  // Recruiter takeaways: pick top 3 lines by heat that fall in first 40% of resume.
  const takeaways = useMemo(() => {
    return scored
      .map((s, i) => ({ ...s, i }))
      .filter((s) => s.i / Math.max(1, scored.length) < 0.4 && s.text.trim())
      .sort((a, b) => b.heat - a.heat)
      .slice(0, 3);
  }, [scored]);

  const missedGold = useMemo(() => {
    return scored
      .map((s, i) => ({ ...s, i }))
      .filter((s) => s.signals >= 2 && s.weight < 0.35 && s.text.trim())
      .slice(0, 3);
  }, [scored]);

  const overallGrade = useMemo(() => {
    if (!scored.length) return { grade: "—", note: "" };
    const topHalf = scored.slice(0, Math.max(1, Math.floor(scored.length * 0.3)));
    const topSignals = topHalf.reduce((a, b) => a + b.signals, 0);
    if (topSignals >= 6) return { grade: "A", note: "Recruiter will see your strongest signals in the first 6 seconds." };
    if (topSignals >= 3) return { grade: "B", note: "Solid, but move one more metric or role title above the fold." };
    return { grade: "C", note: "Top of resume is too quiet. Pull achievements up." };
  }, [scored]);

  const heatColor = (h: number) => {
    if (h >= 0.7) return "bg-destructive/40";
    if (h >= 0.45) return "bg-warning/35";
    if (h >= 0.25) return "bg-warning/30";
    if (h >= 0.1) return "bg-information/20";
    return "";
  };

  return (
    <div className="min-h-screen bg-hero">
      <Navbar />
      <div className="container py-10 max-w-6xl">
        <div className="mb-8">
          <h1 className="font-display text-[clamp(1.8rem,3.4vw,2.5rem)] font-bold leading-tight mb-2">See your resume like a recruiter does</h1>
          <p className="text-muted-foreground max-w-2xl">
            Recruiters spend ~6 seconds on first pass, following an F-pattern down the page. We simulate that skim and
            show which lines actually land.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-border bg-card p-5 shadow-card">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-semibold">Your resume</h2>
              <Button size="sm" variant="ghost" onClick={() => setText(SAMPLE)}>Use sample</Button>
            </div>
            <Textarea
              value={text}
              onChange={(e) => { setText(e.target.value); setRefused(null); }}
              aria-label="Your resume"
              placeholder="Paste your resume text..."
              className="min-h-[420px] text-sm tabular-nums"
            />
            <div className="mt-4 flex gap-2">
              <Button
                onClick={show}
                disabled={!text.trim() || playing || opening || authLoading}
                className="bg-gradient-primary text-primary-foreground shadow-md flex-1"
              >
                {playing ? <><Timer className="h-4 w-4 mr-2" /> {(6 - elapsed).toFixed(1)}s left</> : <><Play className="h-4 w-4 mr-2" /> Start 6-second skim</>}
              </Button>
              {finished && (
                <Button variant="outline" onClick={() => { setFinished(false); setElapsed(0); }}>
                  <RotateCcw className="h-4 w-4" />
                </Button>
              )}
            </div>
            {refused ? (
              <div role="alert" className="mt-4 rounded-lg border border-primary p-4">
                <p className="font-semibold">{refused.counted_by === "device" ? "This device's free recruiter view is used" : "You've used your free recruiter view"}</p>
                <p className="mt-1 text-muted-foreground">{RESUME_PRICE} once opens it for one resume, with PDF, Word and AI polish. Pro has no limit, for {PRO_PRICE} a month.</p>
                <Button onClick={() => navigate("/pricing")} className="mt-3 h-11">See plans</Button>
              </div>
            ) : plan === "free" && (
              <p className="mt-3 text-sm text-muted-foreground">1 resume free. You can change it and look again for 24 hours.</p>
            )}
          </div>

          <div className="rounded-xl border border-border bg-card p-5 shadow-card">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-semibold">Heatmap · what a recruiter fixates on</h2>
              <div className="flex items-center gap-1 text-xs">
                <span className="inline-block w-3 h-3 rounded-sm bg-destructive/40" /> hot
                <span className="inline-block w-3 h-3 rounded-sm bg-warning/35 ml-2" /> warm
                <span className="inline-block w-3 h-3 rounded-sm bg-information/20 ml-2" /> cold
              </div>
            </div>
            <div className="relative rounded-lg border border-border bg-background/60 p-4 min-h-[420px] tabular-nums text-xs leading-relaxed overflow-auto">
              {!resume.trim() && (
                <p className="text-muted-foreground text-sm">Paste a resume and press start.</p>
              )}
              {scored.map((s, i) => {
                const visible = i < visibleUpTo || (!playing && !finished && resume);
                return (
                  <div
                    key={i}
                    className={`px-2 py-0.5 rounded transition-all duration-300 ${heatColor(s.heat)} ${
                      visible ? "opacity-100" : "opacity-30"
                    }`}
                  >
                    {s.text || <span>&nbsp;</span>}
                  </div>
                );
              })}
              {playing && (
                <div
                  className="pointer-events-none absolute left-0 right-0 h-8 bg-gradient-to-b from-primary/30 via-primary/20 to-transparent transition-all duration-100"
                  style={{ top: `${Math.min(95, (elapsed / 6) * 90 + 2)}%` }}
                />
              )}
            </div>
          </div>
        </div>

        {(finished || (scored.length > 0 && !playing)) && resume.trim() && (
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-primary/30 bg-gradient-card p-5 shadow-glow">
              <div className="text-xs font-semibold text-muted-foreground mb-1">First-Impression Visibility</div>
              <div className="text-5xl font-bold text-primary">{overallGrade.grade}</div>
              <p className="text-sm text-muted-foreground mt-2">{overallGrade.note}</p>
              <p className="text-xs text-muted-foreground mt-2 pt-2 border-t border-border/60">
                Heuristic F-pattern layout simulation (distinct from Score C Recruiter Quality, which evaluates full content &amp; writing depth). Does not reproduce actual recruiter eye movements.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-5 shadow-card">
              <div className="flex items-center gap-2 text-sm font-semibold mb-3">
                <CheckCircle2 className="h-4 w-4 text-primary" /> Lines they'll read
              </div>
              <ul className="space-y-2 text-sm">
                {takeaways.length ? takeaways.map((t) => (
                  <li key={t.i} className="text-foreground/90 line-clamp-2">"{t.text.trim().slice(0, 90)}"</li>
                )) : <li className="text-muted-foreground">Nothing pops in the first few lines.</li>}
              </ul>
            </div>
            <div className="rounded-xl border border-border bg-card p-5 shadow-card">
              <div className="flex items-center gap-2 text-sm font-semibold mb-3">
                <AlertTriangle className="h-4 w-4 text-warning" /> Buried achievements
              </div>
              <ul className="space-y-2 text-sm">
                {missedGold.length ? missedGold.map((t) => (
                  <li key={t.i} className="text-muted-foreground line-clamp-2">"{t.text.trim().slice(0, 90)}" — move up</li>
                )) : <li className="text-muted-foreground">Nothing critical is buried. Nice.</li>}
              </ul>
            </div>
          </div>
        )}

        {v2Summary && (
          <div className="mt-6 rounded-xl border border-border bg-card p-6 shadow-card space-y-4" data-testid="v2-recruiter-summary">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display font-semibold text-base">
                <Briefcase className="h-4 w-4 text-primary" /> ATS Engine 2.0 Recruiter Quality Summary
              </div>
              <span className="text-xs tabular-nums px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                Score C: {v2Summary.recruiterQualityScore !== null ? `${v2Summary.recruiterQualityScore}/100` : "Unavailable"}
              </span>
            </div>
            <div className="grid sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl border border-border p-3">
                <div className="text-muted-foreground">Inferred Career Level</div>
                <div className="font-semibold text-sm capitalize mt-0.5">{v2Summary.careerLevel}</div>
              </div>
              <div className="rounded-xl border border-border p-3">
                <div className="text-muted-foreground">Verified Work Experience</div>
                <div className="font-semibold text-sm mt-0.5">{Math.round(v2Summary.totalExperienceMonths / 12 * 10) / 10} yrs ({v2Summary.totalExperienceMonths} mos)</div>
              </div>
              <div className="rounded-xl border border-border p-3">
                <div className="text-muted-foreground">Presentation & Clarity</div>
                <div className="font-medium mt-0.5">{v2Summary.clarityFindings.join(" ")}</div>
              </div>
            </div>
            {v2Summary.potentialConcerns.length > 0 && (
              <div className="text-xs text-warning">
                Potential concerns: {v2Summary.potentialConcerns.join(" · ")}
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              Structured presentation assessment only — does not predict actual recruiter decisions or guarantee interviews.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
