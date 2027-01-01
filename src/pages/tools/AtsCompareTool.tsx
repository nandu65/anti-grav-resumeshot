import { useState } from "react";
import { Link } from "react-router-dom";
import { Plus, X, Trophy, Loader2, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Navbar } from "@/components/Navbar";
import { ProTool } from "@/components/ProTool";
import { supabase } from "@/integrations/supabase/client";
import { getFunctionErrorMessage } from "@/lib/functionError";
import { spendFreeTry } from "@/lib/freeTries";
import { compareResumeVersionsV2, type V2VersionComparison } from "@/lib/atsService";
import { toast } from "@/hooks/use-toast";

interface AtsResult {
  score: number;
  matched_keywords: string[];
  missing_keywords: string[];
  /** How many there are, when only some are listed. */
  missing_count?: number;
  improvements: string[];
}
interface Row {
  id: string;
  label: string;
  resume: string;
  loading: boolean;
  result: AtsResult | null;
}

const safeId = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "row_" + Math.random().toString(36).substring(2, 9) + "_" + Date.now();
};

const newRow = (n: number): Row => ({
  id: safeId(),
  label: `Resume ${n}`,
  resume: "",
  loading: false,
  result: null,
});

const Sample = () => (
  <ul className="space-y-5">
    {[
      { label: "Data analyst version", score: 78, note: "Names SQL, dashboards and forecasting" },
      { label: "Last year's resume", score: 61, note: "Forecasting isn't mentioned" },
      { label: "One-page version", score: 54, note: "Leaves out the dashboards" },
    ].map((r, i) => (
      <li key={r.label}>
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-semibold">{r.label}{i === 0 && <span className="ml-2 bg-mark px-1.5 py-0.5 text-sm text-mark-foreground">Send this one</span>}</span>
          <span className="font-display text-xl font-bold tabular-nums">{r.score}</span>
        </div>
        <div className="mt-1.5 h-2 bg-muted"><div className="h-full bg-primary" style={{ width: `${r.score}%` }} /></div>
        <p className="mt-1.5 text-sm text-muted-foreground">{r.note}</p>
      </li>
    ))}
  </ul>
);

export default function AtsCompareTool() {
  return (
    <ProTool title="Compare resumes" desc="Score several versions of your resume against one job, and see which to send." sample={<Sample />} freeTry="compare">
      {(isTry) => <CompareResumes isTry={isTry} />}
    </ProTool>
  );
}

function CompareResumes({ isTry }: { isTry: boolean }) {
  const [jd, setJd] = useState("");
  const [rows, setRows] = useState<Row[]>([newRow(1), newRow(2)]);
  const [v2Compare, setV2Compare] = useState<V2VersionComparison | null>(null);

  const [trying, setTrying] = useState(false);
  const [tryUsed, setTryUsed] = useState(false);

  const update = (id: string, patch: Partial<Row>) =>
    setRows((r) => r.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  const runAll = async () => {
    if (!jd.trim()) return toast({ title: "Paste a job description first", variant: "destructive" });
    const targets = rows.filter((r) => r.resume.trim());
    if (targets.length < 2) return toast({ title: "Add at least 2 resumes to compare", variant: "destructive" });

    if (isTry) return runTry(targets);

    // Compute unified Engine 2.0 comparison for the first two competing resume versions
    try {
      const cmp = await compareResumeVersionsV2(targets[0].resume, targets[1].resume, jd);
      setV2Compare(cmp);
    } catch {
      setV2Compare(null);
    }

    await Promise.all(
      targets.map(async (row) => {
        update(row.id, { loading: true, result: null });
        try {
          const { data, error } = await supabase.functions.invoke("ats-score", {
            body: { resume: row.resume, jobDescription: jd },
          });
          if (error) throw new Error(await getFunctionErrorMessage(error));
          if ((data as any)?.error) throw new Error((data as any).error);
          update(row.id, { loading: false, result: data as AtsResult });
        } catch (e: any) {
          update(row.id, { loading: false });
          toast({ title: `${row.label} failed`, description: e?.message, variant: "destructive" });
        }
      })
    );
  };

  /** The free comparison: two resumes, without using resume checks. It is counted once both scores are in. */
  const runTry = async (targets: Row[]) => {
    setTrying(true);
    try {
      const score = async (row: Row) => {
        const { data, error } = await supabase.functions.invoke("ats-score", { body: { resume: row.resume, jobDescription: jd, preview: true } });
        if (error) throw new Error(await getFunctionErrorMessage(error));
        if (data?.error) throw new Error(data.error);
        return data as AtsResult;
      };
      const [results, comparison] = await Promise.all([
        Promise.all(targets.map(score)),
        compareResumeVersionsV2(targets[0].resume, targets[1].resume, jd).catch(() => null),
      ]);
      const refused = await spendFreeTry("compare");
      if (refused) {
        toast({ title: refused, variant: "destructive" });
        return;
      }
      setTryUsed(true);
      setV2Compare(comparison);
      targets.forEach((row, i) => update(row.id, { result: results[i] }));
    } catch (e) {
      toast({ title: "We couldn't compare these", description: `${e instanceof Error ? e.message : "Please try again."} Your free try isn't used.`, variant: "destructive" });
    } finally {
      setTrying(false);
    }
  };

  const scored = rows.filter((r) => r.result).sort((a, b) => (b.result!.score - a.result!.score));
  const winner = scored[0];
  const scoreColor = (s: number) => (s >= 75 ? "text-primary" : s >= 50 ? "text-warning" : "text-destructive");

  return (
    <div className="min-h-screen bg-hero">
      <Navbar />
      <div className="container py-10 max-w-6xl">
        <div className="mb-8">
          <h1 className="font-display text-[clamp(1.8rem,3.4vw,2.5rem)] font-bold leading-tight mb-2">ATS score comparison</h1>
          <p className="text-muted-foreground max-w-2xl">
            Compare multiple resumes against the same job description. Ship the version most likely to get past the bots.
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-6 shadow-card mb-6">
          <Label className="text-sm font-semibold">Job description</Label>
          <Textarea
            value={jd}
            onChange={(e) => setJd(e.target.value)}
            placeholder="Paste the JD you're targeting..."
            className="mt-2 min-h-32"
          />
        </div>

        <div className="grid gap-4 md:grid-cols-2 mb-6">
          {rows.map((row, i) => (
            <div key={row.id} className="rounded-xl border border-border bg-card p-5 shadow-card">
              <div className="flex items-center gap-2 mb-3">
                <Input
                  value={row.label}
                  onChange={(e) => update(row.id, { label: e.target.value })}
                  className="h-8 font-semibold"
                />
                {rows.length > 2 && (
                  <Button size="icon" variant="ghost" onClick={() => setRows((r) => r.filter((x) => x.id !== row.id))}>
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
              <Textarea
                value={row.resume}
                onChange={(e) => update(row.id, tryUsed ? { resume: e.target.value } : { resume: e.target.value, result: null })}
                placeholder={`Paste resume ${i + 1}...`}
                className="min-h-40 text-sm"
              />
              {row.loading && (
                <div className="mt-3 text-sm text-muted-foreground flex items-center gap-2">
                  <Loader2 className="h-3 w-3 animate-spin" /> Scoring...
                </div>
              )}
              {row.result && (
                <div className="mt-4 pt-4 border-t border-border">
                  <div className="flex items-baseline gap-2">
                    <span className={`text-4xl font-bold ${scoreColor(row.result.score)}`}>{row.result.score}</span>
                    <span className="text-sm text-muted-foreground">/100</span>
                    {winner?.id === row.id && (
                      <span className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                        <Trophy className="h-3 w-3" /> Winner
                      </span>
                    )}
                  </div>
                  <div className="mt-2 text-xs text-muted-foreground">
                    {row.result.matched_keywords.length} matched · {row.result.missing_count ?? row.result.missing_keywords.length} missing
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 mb-8">
          {!isTry && (
            <Button variant="outline" onClick={() => setRows((r) => [...r, newRow(r.length + 1)])}>
              <Plus className="h-4 w-4 mr-1" /> Add resume
            </Button>
          )}
          {tryUsed ? <Button asChild><Link to="/pricing">See plans</Link></Button> : (
            <Button onClick={runAll} disabled={trying} className="bg-gradient-primary text-primary-foreground shadow-md">
              {trying && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Score and compare
            </Button>
          )}
          <p className="text-sm text-muted-foreground">
            {tryUsed ? "You've used your free try. Pro compares as many as you like." : isTry ? "This is your 1 free comparison. It doesn't use your resume checks." : "Uses 1 resume check for each resume"}
          </p>
        </div>

        {v2Compare && (
          <div className="mb-6 rounded-xl border border-border bg-card p-6 shadow-card space-y-4" data-testid="v2-compare-summary">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold">
                ATS Engine {v2Compare.engineVersion} Three-Score Comparison (Config v{v2Compare.scoringConfigVersion})
              </h2>
              <span className="text-xs tabular-nums text-muted-foreground">
                Same JD & Scoring Config Guaranteed
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl border border-border p-3.5">
                <div className="text-muted-foreground">Job Compatibility Delta</div>
                <div className="text-xl font-bold mt-1 tabular-nums">
                  {v2Compare.versionA.scores.jobCompatibility?.score ?? "—"} → {v2Compare.versionB.scores.jobCompatibility?.score ?? "—"}
                  {v2Compare.deltas.jobCompatibility !== null && ` (${v2Compare.deltas.jobCompatibility >= 0 ? "+" : ""}${v2Compare.deltas.jobCompatibility})`}
                </div>
              </div>
              <div className="rounded-xl border border-border p-3.5">
                <div className="text-muted-foreground">ATS Readiness Delta</div>
                <div className="text-xl font-bold mt-1 tabular-nums">
                  {v2Compare.versionA.scores.atsReadiness.score} → {v2Compare.versionB.scores.atsReadiness.score} ({v2Compare.deltas.atsReadiness >= 0 ? "+" : ""}{v2Compare.deltas.atsReadiness})
                </div>
              </div>
              <div className="rounded-xl border border-border p-3.5">
                <div className="text-muted-foreground">Recruiter Quality Delta</div>
                <div className="text-xl font-bold mt-1 tabular-nums">
                  {v2Compare.versionA.scores.recruiterQuality?.score ?? "—"} → {v2Compare.versionB.scores.recruiterQuality?.score ?? "—"}
                  {v2Compare.deltas.recruiterQuality !== null && ` (${v2Compare.deltas.recruiterQuality >= 0 ? "+" : ""}${v2Compare.deltas.recruiterQuality})`}
                </div>
              </div>
            </div>
            {v2Compare.changedRequirements.length > 0 && (
              <div className="text-xs space-y-1">
                <div className="font-semibold text-foreground">Requirement Match Changes:</div>
                <ul className="space-y-1 text-muted-foreground">
                  {v2Compare.changedRequirements.slice(0, 6).map((c, idx) => (
                    <li key={idx}>• {c.requirement}: {c.beforeClass.replace(/_/g, " ")} → <strong className="text-foreground">{c.afterClass.replace(/_/g, " ")}</strong></li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {scored.length >= 2 && (
          <div className="rounded-xl border border-primary/30 bg-gradient-card p-6 shadow-glow">
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp className="h-5 w-5 text-primary" />
              <h2 className="font-display text-xl font-bold">Leaderboard</h2>
            </div>
            <div className="space-y-2">
              {scored.map((row, idx) => {
                const pct = (row.result!.score / 100) * 100;
                return (
                  <div key={row.id} className="flex items-center gap-3">
                    <div className="w-8 text-center font-bold text-muted-foreground">#{idx + 1}</div>
                    <div className="flex-1">
                      <div className="flex justify-between text-sm mb-1">
                        <span className="font-semibold">{row.label}</span>
                        <span className={`font-bold ${scoreColor(row.result!.score)}`}>{row.result!.score}/100</span>
                      </div>
                      <div className="h-2 rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full bg-gradient-primary transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            {scored.length >= 2 && (
              <p className="mt-4 text-sm text-muted-foreground">
                <strong className="text-foreground">{winner!.label}</strong> beats{" "}
                <strong className="text-foreground">{scored[1].label}</strong> by{" "}
                <span className="text-primary font-bold">
                  {winner!.result!.score - scored[1].result!.score} points
                </span>. Ship it.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
