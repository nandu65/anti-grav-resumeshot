import { useState } from "react";
import { CheckCircle2, Columns2, EyeOff, HelpCircle, ListTodo } from "lucide-react";
import type { AtsEngineV2Result } from "@/lib/ats-engine-v2";
import { Button } from "@/components/ui/button";
import { MATCH_CLASSIFICATION_META } from "./types";

export function RecommendationsAndComparePanel({ result }: { result: AtsEngineV2Result }) {
  const [reviewedIds, setReviewedIds] = useState<Set<string>>(new Set());
  const [hideReviewed, setHideReviewed] = useState(false);

  const toggleReviewed = (id: string) => {
    setReviewedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const visibleRecs = result.recommendations.filter((r) => !hideReviewed || !reviewedIds.has(r.id));

  return (
    <div className="space-y-6" data-testid="recommendations-panel">
      {/* Prioritized Action Plan */}
      <div className="rounded-xl border border-border bg-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
              <ListTodo className="h-4 w-4 text-primary" /> Prioritized Action Plan ({result.recommendations.length})
            </h3>
            <p className="text-xs text-muted-foreground">
              Marking items reviewed helps track your edits without altering the engine's deterministic scores.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 text-xs"
            onClick={() => setHideReviewed((v) => !v)}
          >
            <EyeOff className="h-3.5 w-3.5 mr-1.5" />
            {hideReviewed ? "Show reviewed" : "Hide reviewed"}
          </Button>
        </div>

        {visibleRecs.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
            All recommendations have been reviewed. Re-run analysis on your updated resume to compute updated scores.
          </div>
        ) : (
          <div className="space-y-2.5">
            {visibleRecs.map((rec) => {
              const isReviewed = reviewedIds.has(rec.id);
              return (
                <div
                  key={rec.id}
                  className={`rounded-lg border p-4 text-xs transition-opacity ${
                    isReviewed ? "border-border bg-muted/20 opacity-65" : "border-border bg-background/60"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1 flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded bg-primary/10 text-primary">
                          P{rec.priority}
                        </span>
                        <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
                          {rec.category.replace(/_/g, " ")}
                        </span>
                        {rec.requiresUserConfirmation && (
                          <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">
                            <HelpCircle className="h-3 w-3" /> Confirmation required
                          </span>
                        )}
                      </div>
                      <div className="text-sm font-semibold text-foreground">{rec.title}</div>
                      <p className="text-muted-foreground">{rec.explanation}</p>
                      <p className="text-foreground/90 pt-0.5">
                        <span className="font-medium">Next action: </span>
                        {rec.suggestedAction}
                      </p>
                    </div>

                    <Button
                      type="button"
                      variant={isReviewed ? "secondary" : "outline"}
                      size="sm"
                      className="h-7 text-xs shrink-0"
                      onClick={() => toggleReviewed(rec.id)}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                      {isReviewed ? "Reviewed" : "Mark reviewed"}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Side-by-Side Resume & JD Comparison (only in JD-targeted mode) */}
      {result.analysisMode === "jd_targeted" && result.structuredJd && (
        <div className="rounded-xl border border-border bg-card p-5 space-y-4" data-testid="resume-jd-comparison">
          <div className="flex items-center gap-2">
            <Columns2 className="h-4 w-4 text-primary" />
            <h3 className="text-base font-semibold text-foreground">Resume vs Target Job Requirements</h3>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-lg border border-border bg-background/50 p-3.5 space-y-2">
              <div className="text-xs font-semibold text-foreground">Extracted Resume Text</div>
              <pre className="text-xs text-muted-foreground whitespace-pre-wrap font-sans max-h-80 overflow-y-auto leading-relaxed">
                {result.canonicalResume.rawText}
              </pre>
            </div>
            <div className="rounded-lg border border-border bg-background/50 p-3.5 space-y-2 max-h-96 overflow-y-auto">
              <div className="text-xs font-semibold text-foreground">Target Requirements & Evidence Status</div>
              <div className="space-y-2">
                {result.requirementMatches.map((m) => {
                  const cMeta = MATCH_CLASSIFICATION_META[m.classification] || MATCH_CLASSIFICATION_META.uncertain;
                  return (
                    <div key={m.requirementId} className="rounded border border-border/70 p-2.5 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-foreground">{m.requirement.originalText}</span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded border shrink-0 ${cMeta.badgeClass}`}>
                          {cMeta.label}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground">{m.explanation}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
