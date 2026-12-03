import { Suspense, lazy, useState } from "react";
import { Check, Copy, RotateCcw, Sparkles, Wand2 } from "lucide-react";
import type { AtsEngineV2Result } from "@/lib/ats-engine-v2";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const WritingAssistantWorkspaceV2 = lazy(() =>
  import("./WritingAssistantWorkspaceV2").then((m) => ({ default: m.WritingAssistantWorkspaceV2 }))
);

export function WritingQualityPanel({ result }: { result: AtsEngineV2Result }) {
  const writing = result.writingAnalysis;
  const [workingEdits, setWorkingEdits] = useState<Record<number, string>>({});
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [assistantBullet, setAssistantBullet] = useState<{ idx: number; text: string } | null>(null);

  const handleCopy = async (idx: number, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      toast.success("Copied suggestion to clipboard");
      setTimeout(() => setCopiedIdx(null), 1500);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  const applyWorkingCopy = (idx: number, suggestion: string) => {
    setWorkingEdits((prev) => ({ ...prev, [idx]: suggestion }));
    toast.success("Applied to working copy preview (original resume unchanged)");
  };

  const undoWorkingCopy = (idx: number) => {
    setWorkingEdits((prev) => {
      const next = { ...prev };
      delete next[idx];
      return next;
    });
  };

  return (
    <div className="space-y-5" data-testid="writing-quality-panel">
      {/* Writing Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Bullets Analyzed</div>
          <div className="text-2xl font-bold text-foreground mt-1">{writing.totalBulletsAnalyzed}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Strong Action Verbs</div>
          <div className="text-2xl font-bold text-primary mt-1">{Math.round(writing.strongActionVerbRatio * 100)}%</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Quantified / Qualitative Impact</div>
          <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {Math.round(writing.quantifiedOrQualitativeImpactRatio * 100)}%
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Avg Words / Bullet</div>
          <div className="text-2xl font-bold text-foreground mt-1">{writing.averageBulletWordCount}</div>
        </div>
      </div>

      {/* Consistency & Buzzwords */}
      <div className="rounded-xl border border-border bg-card p-5 space-y-2 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-sm text-foreground flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-sky-500" /> Style, Currencies & Qualitative Recognition
          </span>
          <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-muted text-muted-foreground">
            Tense: {writing.tenseConsistency}
          </span>
        </div>
        <p className="text-muted-foreground">
          Evaluates both quantified outcomes (including INR ₹/Lakhs/Crores, USD $, EUR €, %, hours saved) and concrete qualitative achievements. Metrics are not required in every bullet.
        </p>
        {writing.repeatedActionVerbs.length > 0 && (
          <p className="text-amber-700 dark:text-amber-300">
            Repeated opening verbs: {writing.repeatedActionVerbs.map((r) => `"${r.verb}" (${r.count}x)`).join(", ")}
          </p>
        )}
        {writing.buzzwordsFound.length > 0 && (
          <p className="text-amber-700 dark:text-amber-300">
            Buzzwords flagged: {writing.buzzwordsFound.join(", ")}
          </p>
        )}
      </div>

      {/* Bullet-by-Bullet Feedback Workspace */}
      <div className="rounded-xl border border-border bg-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-foreground">Bullet-by-Bullet Writing Feedback</h3>
            <p className="text-xs text-muted-foreground">
              Suggestions never fabricate metrics or alter your original uploaded file. Preview edits in a safe working copy below.
            </p>
          </div>
          {Object.keys(workingEdits).length > 0 && (
            <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20">
              {Object.keys(workingEdits).length} working-copy edit(s) active
            </span>
          )}
        </div>

        {writing.bulletFeedback.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
            No bullet-level writing issues flagged.
          </div>
        ) : (
          <div className="space-y-3">
            {writing.bulletFeedback.map((bf, idx) => {
              const workingVal = workingEdits[idx];
              return (
                <div key={idx} className="rounded-lg border border-border bg-background/50 p-4 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">
                      Section: {bf.section}
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {bf.issues.map((iss) => (
                        <span key={iss} className="text-[10px] px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/20">
                          {iss.replace(/_/g, " ")}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] text-muted-foreground mb-0.5">Original Bullet</div>
                    <div className="text-foreground bg-muted/40 rounded p-2.5 leading-relaxed">{bf.originalBullet}</div>
                  </div>

                  {workingVal !== undefined && (
                    <div>
                      <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mb-0.5">
                        Working Copy Preview (Editable — Confirm Truthfulness)
                      </div>
                      <textarea
                        value={workingVal}
                        onChange={(e) => setWorkingEdits((prev) => ({ ...prev, [idx]: e.target.value }))}
                        rows={2}
                        className="w-full rounded border border-emerald-500/40 bg-emerald-500/5 p-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    </div>
                  )}

                  <div className="text-muted-foreground">
                    <span className="font-medium text-foreground">Guidance: </span>
                    {bf.truthfulSuggestion}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => handleCopy(idx, workingVal ?? bf.truthfulSuggestion)}
                    >
                      {copiedIdx === idx ? <Check className="h-3 w-3 mr-1" /> : <Copy className="h-3 w-3 mr-1" />}
                      Copy
                    </Button>
                    {workingVal === undefined ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="h-7 text-xs"
                        onClick={() => applyWorkingCopy(idx, bf.originalBullet)}
                      >
                        <Wand2 className="h-3 w-3 mr-1" /> Edit in Working Copy
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs"
                        onClick={() => undoWorkingCopy(idx)}
                      >
                        <RotateCcw className="h-3 w-3 mr-1" /> Undo Working Copy
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => setAssistantBullet({ idx, text: workingVal ?? bf.originalBullet })}
                    >
                      <Sparkles className="h-3 w-3 mr-1 text-primary" /> Open in AI Writing Assistant
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Contextual AI Writing Assistant (ATS Writing Feedback Integration) */}
      <Suspense fallback={<div className="p-4 text-xs text-muted-foreground">Loading AI Writing Studio...</div>}>
        <WritingAssistantWorkspaceV2
          key={assistantBullet ? `bullet_${assistantBullet.idx}` : "default"}
          initialInput={assistantBullet?.text ?? ""}
          fullResumeContext={result.canonicalResume.rawText}
          jobDescription={result.structuredJd?.rawText ?? ""}
          onApplyToResume={(_orig, revised) => {
            if (assistantBullet) {
              applyWorkingCopy(assistantBullet.idx, revised);
            }
          }}
        />
      </Suspense>
    </div>
  );
}
