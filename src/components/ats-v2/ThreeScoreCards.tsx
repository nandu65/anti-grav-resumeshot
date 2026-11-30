import { useState } from "react";
import { ChevronDown, ChevronUp, Info, ShieldCheck, FileCheck2, Sparkles, PlusCircle } from "lucide-react";
import type { AtsEngineV2Result, IndependentScore } from "@/lib/ats-engine-v2";
import { Button } from "@/components/ui/button";

interface ScoreCardProps {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  scoreObj: IndependentScore | null;
  unavailableLabel?: string;
  unavailableDetail?: string;
  onAddJd?: () => void;
  onNavigateTab?: () => void;
  actionLabel?: string;
}

function getScoreColor(score: number): string {
  if (score >= 75) return "text-emerald-600 dark:text-emerald-400";
  if (score >= 50) return "text-amber-600 dark:text-amber-400";
  return "text-rose-600 dark:text-rose-400";
}

function getScoreInterpretation(score: number, title: string): string {
  if (score >= 80) return `Strong ${title.toLowerCase()} based on verified resume evidence.`;
  if (score >= 60) return `Moderate ${title.toLowerCase()}; targeted improvements available.`;
  return `Low ${title.toLowerCase()}; review missing evidence or diagnostics below.`;
}

function SingleScoreCard({
  title,
  subtitle,
  icon,
  scoreObj,
  unavailableLabel,
  unavailableDetail,
  onAddJd,
  onNavigateTab,
  actionLabel,
}: ScoreCardProps) {
  const [expanded, setExpanded] = useState(false);

  if (!scoreObj) {
    return (
      <div className="rounded-xl border border-border bg-card p-5 flex flex-col justify-between" data-testid={`score-card-${title.toLowerCase().replace(/\s+/g, "-")}`}>
        <div>
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              {icon}
              <span>{title}</span>
            </div>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full border border-border bg-muted text-muted-foreground">
              {unavailableLabel || "Unavailable"}
            </span>
          </div>
          <div className="text-2xl font-bold text-muted-foreground my-2">—</div>
          <p className="text-xs text-muted-foreground leading-relaxed">{unavailableDetail}</p>
        </div>
        {onAddJd && (
          <Button variant="outline" size="sm" onClick={onAddJd} className="mt-4 w-full">
            <PlusCircle className="h-3.5 w-3.5 mr-1.5" /> Add Target Job Description
          </Button>
        )}
      </div>
    );
  }

  const confidencePct = Math.round(scoreObj.confidence * 100);
  const reconciledSum = Math.round(scoreObj.subcomponents.reduce((acc, s) => acc + s.earned, 0));

  return (
    <div
      className="rounded-xl border border-border bg-card p-5 flex flex-col justify-between"
      data-testid={`score-card-${title.toLowerCase().replace(/\s+/g, "-")}`}
    >
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            {icon}
            <span>{title}</span>
          </div>
          <span
            className="text-[11px] font-medium px-2 py-0.5 rounded-full border border-border bg-muted/60 text-muted-foreground"
            title="Uncalibrated heuristic confidence estimate"
          >
            Est. {confidencePct}% conf.
          </span>
        </div>

        <div className="flex items-baseline gap-2 my-1">
          <span className={`text-4xl font-bold tracking-tight ${getScoreColor(scoreObj.score)}`}>
            {scoreObj.score}
          </span>
          <span className="text-sm text-muted-foreground font-medium">/ 100</span>
        </div>

        <p className="text-xs text-muted-foreground mb-2">{subtitle}</p>
        <p className="text-xs text-foreground/90 leading-relaxed">
          {getScoreInterpretation(scoreObj.score, title)}
        </p>

        {scoreObj.limitations.length > 0 && (
          <div className="mt-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 px-2.5 py-1.5 text-[11px] text-amber-700 dark:text-amber-300 flex items-start gap-1.5">
            <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
            <span>{scoreObj.limitations[0]}</span>
          </div>
        )}
      </div>

      <div className="mt-4 pt-3 border-t border-border/70">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
            aria-expanded={expanded}
          >
            {expanded ? "Hide calculation" : "Score breakdown"}
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
          {onNavigateTab && actionLabel && (
            <button
              type="button"
              onClick={onNavigateTab}
              className="text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              {actionLabel} →
            </button>
          )}
        </div>

        {expanded && (
          <div className="mt-3 space-y-2">
            {scoreObj.subcomponents.map((sub) => (
              <div key={sub.key} className="text-xs">
                <div className="flex items-center justify-between">
                  <span className={sub.applicable ? "text-foreground font-medium" : "text-muted-foreground"}>
                    {sub.label}
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {sub.applicable ? `${sub.earned.toFixed(1)} / ${sub.max.toFixed(1)}` : "N/A"}
                  </span>
                </div>
                {sub.applicable && (
                  <div className="h-1.5 rounded-full bg-muted mt-1 overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full"
                      style={{ width: `${sub.max > 0 ? Math.min(100, (sub.earned / sub.max) * 100) : 0}%` }}
                    />
                  </div>
                )}
                <p className="text-[11px] text-muted-foreground mt-0.5">{sub.detail}</p>
              </div>
            ))}
            <div className="pt-1.5 border-t border-border/50 flex justify-between text-[11px] text-muted-foreground">
              <span>Config v{scoreObj.configVersion} (reconciled sum)</span>
              <span className="font-mono font-semibold text-foreground">{reconciledSum} / 100</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface ThreeScoreCardsProps {
  result: AtsEngineV2Result;
  onAddJd?: () => void;
  onSelectTab: (tab: "job-match" | "ats-readiness" | "writing-quality") => void;
}

export function ThreeScoreCards({ result, onAddJd, onSelectTab }: ThreeScoreCardsProps) {
  const isGeneral = result.analysisMode === "general_audit";

  return (
    <section aria-label="Three Independent Scores" className="space-y-2">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {!isGeneral && (
          <SingleScoreCard
            title="Job Compatibility"
            subtitle="Qualification, skills, experience, education & eligibility alignment."
            icon={<ShieldCheck className="h-4 w-4 text-primary" />}
            scoreObj={result.scores.jobCompatibility}
            unavailableLabel="Unavailable"
            unavailableDetail="Document text layer could not be parsed reliably; Job Compatibility cannot be computed without readable text."
            onNavigateTab={() => onSelectTab("job-match")}
            actionLabel="View coverage"
          />
        )}

        {isGeneral && (
          <SingleScoreCard
            title="Job Compatibility"
            subtitle="Omitted in General Resume Audit mode."
            icon={<ShieldCheck className="h-4 w-4 text-muted-foreground" />}
            scoreObj={null}
            unavailableLabel="General Mode"
            unavailableDetail="No target job description was provided. Add a JD to evaluate qualification alignment without inventing a score."
            onAddJd={onAddJd}
          />
        )}

        <SingleScoreCard
          title="ATS Readiness"
          subtitle="Text layer integrity, reading order, sections, contact & date parsing."
          icon={<FileCheck2 className="h-4 w-4 text-emerald-500" />}
          scoreObj={result.scores.atsReadiness}
          onNavigateTab={() => onSelectTab("ats-readiness")}
          actionLabel="Diagnostics"
        />

        <SingleScoreCard
          title="Recruiter Quality"
          subtitle="Clarity, achievement outcomes, action verbs, consistency & level fit."
          icon={<Sparkles className="h-4 w-4 text-sky-500" />}
          scoreObj={result.scores.recruiterQuality}
          unavailableLabel="Unavailable"
          unavailableDetail="Document text could not be parsed reliably; writing quality cannot be evaluated without readable bullets."
          onNavigateTab={() => onSelectTab("writing-quality")}
          actionLabel="Writing feedback"
        />
      </div>

      <p className="text-[11px] text-muted-foreground">
        Scores measure structured alignment, parseability, and writing quality in ATS Engine {result.engineVersion}. Confidence percentages are uncalibrated heuristic estimates, and scores are not proprietary employer ATS scores or interview probabilities.
      </p>
    </section>
  );
}
