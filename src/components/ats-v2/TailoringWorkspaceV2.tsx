import { useState } from "react";
import {
  AlertOctagon,
  Check,
  CheckCircle2,
  Edit3,
  HelpCircle,
  Redo2,
  RefreshCw,
  Save,
  Sparkles,
  Undo2,
  X,
} from "lucide-react";
import {
  applyAndReanalyzeTailoring,
  runEvidenceFirstTailoring,
  type TailoringMode,
  type TailoringSessionResult,
} from "@/lib/ats-engine-v2";
import { Button } from "@/components/ui/button";

interface TailoringWorkspaceV2Props {
  resumeText: string;
  jobDescription: string;
  onSaveVersion?: (payload: {
    sessionId: string;
    mode: TailoringMode;
    tailoredResumeText: string;
    acceptedSuggestionIds: string[];
    userConfirmedFacts: string[];
  }) => void;
  onOpenBuilderWithText?: (tailoredText: string) => void;
}

interface SelectionState {
  acceptedIds: string[];
  rejectedIds: string[];
  editedProposals: Record<string, string>;
  confirmedFacts: string[];
}

export function TailoringWorkspaceV2({
  resumeText,
  jobDescription,
  onSaveVersion,
  onOpenBuilderWithText,
}: TailoringWorkspaceV2Props) {
  const [mode, setMode] = useState<TailoringMode>("job_focused");
  const [session, setSession] = useState<TailoringSessionResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [reanalyzing, setReanalyzing] = useState(false);
  const [selection, setSelection] = useState<SelectionState>({
    acceptedIds: [],
    rejectedIds: [],
    editedProposals: {},
    confirmedFacts: [],
  });
  const [undoStack, setUndoStack] = useState<SelectionState[]>([]);
  const [redoStack, setRedoStack] = useState<SelectionState[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftEdit, setDraftEdit] = useState("");
  const [confirmInputs, setConfirmInputs] = useState<Record<string, string>>({});
  const [reanalysis, setReanalysis] = useState<Awaited<ReturnType<typeof applyAndReanalyzeTailoring>> | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const pushSelection = (next: SelectionState) => {
    setUndoStack((u) => [...u, selection]);
    setRedoStack([]);
    setSelection(next);
    setSavedNotice(false);
  };

  const handleGeneratePlan = async (targetMode: TailoringMode = mode) => {
    setLoading(true);
    setSavedNotice(false);
    try {
      const res = await runEvidenceFirstTailoring({
        userId: "tailoring-workspace",
        resumeText,
        jobDescription,
        mode: targetMode,
        userConfirmedFacts: selection.confirmedFacts,
      });
      setSession(res);
      setSelection({ acceptedIds: [], rejectedIds: [], editedProposals: {}, confirmedFacts: selection.confirmedFacts });
      setUndoStack([]);
      setRedoStack([]);
      setReanalysis(null);
    } finally {
      setLoading(false);
    }
  };

  const handleAcceptAllVerified = () => {
    if (!session) return;
    const verifiedIds = session.suggestions
      .filter((s) => s.factualValidationStatus === "verified_wording")
      .map((s) => s.suggestionId);
    pushSelection({
      ...selection,
      acceptedIds: [...new Set([...selection.acceptedIds, ...verifiedIds])],
      rejectedIds: selection.rejectedIds.filter((id) => !verifiedIds.includes(id)),
    });
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, selection]);
    setSelection(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, selection]);
    setSelection(next);
  };

  const handleReanalyze = async () => {
    if (!session) return;
    setReanalyzing(true);
    try {
      const res = await applyAndReanalyzeTailoring({
        session,
        acceptedSuggestionIds: selection.acceptedIds,
        editedProposals: selection.editedProposals,
        userConfirmedFacts: selection.confirmedFacts,
      });
      setReanalysis(res);
    } finally {
      setReanalyzing(false);
    }
  };

  const workingCopyPreview = (() => {
    if (!session) return resumeText;
    let out = session.originalResumeText;
    for (const s of session.suggestions) {
      if (!selection.acceptedIds.includes(s.suggestionId)) continue;
      if (s.factualValidationStatus === "rejected_unsupported") continue;
      const rep = selection.editedProposals[s.suggestionId] ?? s.proposedText;
      if (out.includes(s.originalText)) out = out.replace(s.originalText, rep);
    }
    return out;
  })();

  return (
    <div className="space-y-5" data-testid="tailoring-workspace-v2">
      {/* Controls & Mode Selector */}
      <div className="rounded-xl border border-border bg-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" /> Evidence-First Tailoring Studio
          </div>
          <p className="text-xs text-muted-foreground">
            Original resume is preserved as an immutable snapshot. Only verified or user-confirmed changes apply to the working copy.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(["light", "job_focused", "comprehensive"] as TailoringMode[]).map((m) => (
            <Button
              key={m}
              type="button"
              size="sm"
              variant={mode === m ? "default" : "outline"}
              onClick={() => setMode(m)}
            >
              {m === "light" ? "Light" : m === "job_focused" ? "Job-Focused" : "Comprehensive"}
            </Button>
          ))}
          <Button type="button" size="sm" onClick={() => handleGeneratePlan(mode)} disabled={loading} data-testid="generate-tailoring-plan-btn">
            {loading ? "Analyzing..." : session ? "Regenerate Plan" : "Generate Tailoring Plan"}
          </Button>
        </div>
      </div>

      {session && (
        <>
          {/* Optimization Plan */}
          <div className="rounded-xl border border-border bg-card p-5 space-y-3" data-testid="tailoring-optimization-plan">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground">
                Optimization Plan — {session.optimizationPlan.targetJobTitle} ({session.optimizationPlan.targetIndustry})
              </h3>
              <span className="text-[11px] font-mono text-muted-foreground">
                Facts preserved: {session.factSnapshot.facts.length} · Mode: {session.mode}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="rounded-lg border border-border p-3 space-y-1">
                <div className="font-semibold text-emerald-600 dark:text-emerald-400">Strong Verified Competencies</div>
                <p className="text-muted-foreground">
                  {session.optimizationPlan.strongExistingCompetencies.join(", ") || "None identified"}
                </p>
              </div>
              <div className="rounded-lg border border-border p-3 space-y-1">
                <div className="font-semibold text-amber-600 dark:text-amber-400">Underrepresented / Transferable</div>
                <p className="text-muted-foreground">
                  {[...session.optimizationPlan.underrepresentedExperience, ...session.optimizationPlan.transferableCompetencies].join(", ") || "None"}
                </p>
              </div>
              <div className="rounded-lg border border-border p-3 space-y-1">
                <div className="font-semibold text-rose-600 dark:text-rose-400">Cannot Resolve by Rewriting</div>
                <p className="text-muted-foreground">
                  {session.optimizationPlan.missingQualifications.join(", ") || "No missing qualifications"}
                </p>
              </div>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" size="sm" variant="outline" onClick={handleAcceptAllVerified}>
                <CheckCircle2 className="h-3.5 w-3.5 mr-1.5 text-emerald-500" />
                Accept All Verified Wording-Only
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={handleUndo} disabled={undoStack.length === 0} aria-label="Undo">
                <Undo2 className="h-3.5 w-3.5 mr-1" /> Undo
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={handleRedo} disabled={redoStack.length === 0} aria-label="Redo">
                <Redo2 className="h-3.5 w-3.5 mr-1" /> Redo
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" size="sm" onClick={handleReanalyze} disabled={reanalyzing} data-testid="reanalyze-tailored-btn">
                <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${reanalyzing ? "animate-spin" : ""}`} />
                Reanalyze Working Copy
              </Button>
              {onSaveVersion && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    onSaveVersion({
                      sessionId: session.sessionId,
                      mode: session.mode,
                      tailoredResumeText: workingCopyPreview,
                      acceptedSuggestionIds: selection.acceptedIds,
                      userConfirmedFacts: selection.confirmedFacts,
                    });
                    setSavedNotice(true);
                  }}
                >
                  <Save className="h-3.5 w-3.5 mr-1.5" /> Save New Version
                </Button>
              )}
              {onOpenBuilderWithText && (
                <Button type="button" size="sm" variant="ghost" onClick={() => onOpenBuilderWithText(workingCopyPreview)}>
                  Open in Builder
                </Button>
              )}
            </div>
          </div>

          {savedNotice && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-700 dark:text-emerald-300">
              Saved as a new tailored version. Original resume and baseline scores remain intact.
            </div>
          )}

          {/* Before vs After Measured Comparison */}
          {reanalysis && (
            <div className="rounded-xl border border-primary/30 bg-card p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs" data-testid="tailoring-reanalysis-results">
              <div>
                <div className="text-muted-foreground">Job Compatibility</div>
                <div className="text-xl font-bold font-mono">
                  {reanalysis.beforeAnalysis.scores.jobCompatibility?.score ?? "—"} →{" "}
                  {reanalysis.afterAnalysis.scores.jobCompatibility?.score ?? "—"}
                  {reanalysis.deltas.jobCompatibility !== null && (
                    <span className="ml-2 text-xs text-primary">
                      ({reanalysis.deltas.jobCompatibility >= 0 ? "+" : ""}{reanalysis.deltas.jobCompatibility})
                    </span>
                  )}
                </div>
              </div>
              <div>
                <div className="text-muted-foreground">ATS Readiness</div>
                <div className="text-xl font-bold font-mono">
                  {reanalysis.beforeAnalysis.scores.atsReadiness.score} → {reanalysis.afterAnalysis.scores.atsReadiness.score}
                </div>
              </div>
              <div>
                <div className="text-muted-foreground">Recruiter Quality</div>
                <div className="text-xl font-bold font-mono">
                  {reanalysis.beforeAnalysis.scores.recruiterQuality?.score ?? "—"} →{" "}
                  {reanalysis.afterAnalysis.scores.recruiterQuality?.score ?? "—"}
                </div>
              </div>
            </div>
          )}

          {/* Side-by-side Suggestions */}
          <div className="space-y-3">
            {session.suggestions.map((s) => {
              const isAccepted = selection.acceptedIds.includes(s.suggestionId);
              const isRejected = selection.rejectedIds.includes(s.suggestionId);
              const isBlocked = s.factualValidationStatus === "rejected_unsupported";
              const currentProposal = selection.editedProposals[s.suggestionId] ?? s.proposedText;

              return (
                <div key={s.suggestionId} className="rounded-xl border border-border bg-card p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-muted font-mono uppercase text-[10px]">{s.section}</span>
                      {s.factualValidationStatus === "verified_wording" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                          <CheckCircle2 className="h-3 w-3" /> Stylistic / Verified Wording
                        </span>
                      )}
                      {s.factualValidationStatus === "requires_confirmation" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20">
                          <HelpCircle className="h-3 w-3" /> Factual Confirmation Required
                        </span>
                      )}
                      {isBlocked && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20">
                          <AlertOctagon className="h-3 w-3" /> Blocked (Unsupported Fact)
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant={isAccepted ? "default" : "outline"}
                        disabled={isBlocked}
                        onClick={() =>
                          pushSelection({
                            ...selection,
                            acceptedIds: [...new Set([...selection.acceptedIds, s.suggestionId])],
                            rejectedIds: selection.rejectedIds.filter((id) => id !== s.suggestionId),
                          })
                        }
                      >
                        <Check className="h-3 w-3 mr-1" /> {isAccepted ? "Accepted" : "Accept"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={isRejected ? "secondary" : "ghost"}
                        onClick={() =>
                          pushSelection({
                            ...selection,
                            acceptedIds: selection.acceptedIds.filter((id) => id !== s.suggestionId),
                            rejectedIds: [...new Set([...selection.rejectedIds, s.suggestionId])],
                          })
                        }
                      >
                        <X className="h-3 w-3 mr-1" /> Reject
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={isBlocked}
                        onClick={() => {
                          setEditingId(s.suggestionId);
                          setDraftEdit(currentProposal);
                        }}
                      >
                        <Edit3 className="h-3 w-3 mr-1" /> Edit
                      </Button>
                    </div>
                  </div>

                  {/* Readable Side-by-Side Comparison */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="rounded-lg border border-border bg-muted/30 p-3">
                      <div className="text-[10px] font-semibold uppercase text-muted-foreground mb-1">Original</div>
                      <p className="text-foreground/90">{s.originalText}</p>
                    </div>
                    <div className="rounded-lg border border-border bg-background p-3">
                      <div className="text-[10px] font-semibold uppercase text-muted-foreground mb-1">Proposed</div>
                      {editingId === s.suggestionId ? (
                        <div className="space-y-2">
                          <textarea
                            className="w-full rounded border border-border bg-background p-2 text-xs"
                            rows={3}
                            value={draftEdit}
                            onChange={(e) => setDraftEdit(e.target.value)}
                          />
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => {
                                pushSelection({
                                  ...selection,
                                  editedProposals: { ...selection.editedProposals, [s.suggestionId]: draftEdit },
                                });
                                setEditingId(null);
                              }}
                            >
                              Save Edit
                            </Button>
                            <Button type="button" size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-foreground">{currentProposal}</p>
                      )}
                    </div>
                  </div>

                  <div className="text-muted-foreground">
                    <span className="font-medium text-foreground">Reason:</span> {s.reason}
                  </div>

                  {s.requiresUserConfirmation && s.confirmationQuestions.length > 0 && !isBlocked && (
                    <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 space-y-2">
                      <div className="font-medium text-foreground">Optional Confirmation (never invent metrics):</div>
                      <p className="text-muted-foreground">{s.confirmationQuestions[0]}</p>
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          placeholder="Add verified detail (labeled user-provided) or skip..."
                          className="flex-1 min-w-[220px] rounded border border-border bg-background px-2.5 py-1 text-xs"
                          value={confirmInputs[s.suggestionId] ?? ""}
                          onChange={(e) => setConfirmInputs((c) => ({ ...c, [s.suggestionId]: e.target.value }))}
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const val = (confirmInputs[s.suggestionId] ?? "").trim();
                            if (!val) return;
                            pushSelection({
                              ...selection,
                              confirmedFacts: [...selection.confirmedFacts, val],
                            });
                          }}
                        >
                          Confirm Fact
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Working-Copy Preview */}
          <div className="rounded-xl border border-border bg-card p-5 space-y-2">
            <div className="text-xs font-semibold text-foreground">Working-Copy Preview (Original Unmodified)</div>
            <pre className="text-xs text-muted-foreground whitespace-pre-wrap font-mono max-h-64 overflow-y-auto bg-muted/30 p-3 rounded-lg">
              {workingCopyPreview}
            </pre>
          </div>
        </>
      )}
    </div>
  );
}
