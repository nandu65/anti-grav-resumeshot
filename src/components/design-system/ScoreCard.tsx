import * as React from "react";
import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type ScoreKind =
  | "job_compatibility"
  | "ats_readiness"
  | "recruiter_quality"
  | "resume_completion"
  | "requirement_coverage"
  | "analysis_change";

export interface ScoreCardProps {
  kind: ScoreKind;
  label: string;
  score: number | null;
  maxScore?: number;
  previousScore?: number | null;
  meaning: string;
  context?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

function getScoreTone(score: number | null, maxScore: number) {
  if (score === null) return "text-muted-foreground";
  const pct = (score / maxScore) * 100;
  if (pct >= 80) return "text-success";
  if (pct >= 60) return "text-warning";
  return "text-destructive";
}

function getBarColor(score: number | null, maxScore: number) {
  if (score === null) return "bg-muted";
  const pct = (score / maxScore) * 100;
  if (pct >= 80) return "bg-success";
  if (pct >= 60) return "bg-warning";
  return "bg-destructive";
}

export function ScoreCard({
  kind,
  label,
  score,
  maxScore = 100,
  previousScore,
  meaning,
  context,
  actionLabel,
  onAction,
  className,
}: ScoreCardProps) {
  const delta =
    score !== null && previousScore !== undefined && previousScore !== null
      ? score - previousScore
      : null;

  const pct = score !== null ? Math.max(0, Math.min(100, Math.round((score / maxScore) * 100))) : 0;

  return (
    <Card
      variant="analysis"
      data-score-kind={kind}
      className={cn("flex flex-col justify-between", className)}
      aria-label={`${label}: ${score !== null ? `${score} out of ${maxScore}` : "Unavailable"}. ${meaning}`}
    >
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {label}
          </span>
          {delta !== null && (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 text-xs font-medium tabular-nums",
                delta > 0 ? "text-success" : delta < 0 ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {delta > 0 ? (
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              ) : delta < 0 ? (
                <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
              ) : null}
              {delta > 0 ? `+${delta}` : delta}
            </span>
          )}
        </div>
        <div className="mt-1 flex items-baseline gap-1.5">
          <span className={cn("font-display text-3xl font-bold tabular-nums", getScoreTone(score, maxScore))}>
            {score !== null ? score : "—"}
          </span>
          {score !== null && (
            <span className="text-sm font-medium text-muted-foreground tabular-nums">
              / {maxScore}
            </span>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-surface-inset"
          role="progressbar"
          aria-valuenow={score ?? 0}
          aria-valuemin={0}
          aria-valuemax={maxScore}
          aria-label={label}
        >
          <div
            className={cn("h-full rounded-full transition-[width] duration-300", getBarColor(score, maxScore))}
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="text-xs text-foreground leading-relaxed">{meaning}</p>
        {context && <p className="text-xs text-muted-foreground">{context}</p>}
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
          >
            <span>{actionLabel}</span>
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </button>
        )}
      </CardContent>
    </Card>
  );
}
