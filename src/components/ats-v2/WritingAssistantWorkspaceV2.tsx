import { useState } from "react";
import {
  AlertOctagon,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  HelpCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Undo2,
  X,
} from "lucide-react";
import {
  runUnifiedWritingAssistant,
  type StructuredWritingSuggestion,
  type SummaryCareerPersona,
  type WritingIntelligenceResult,
  type WritingStyleOption,
  type WritingTaskKind,
} from "@/lib/ats-engine-v2";
import { Button } from "@/components/ui/button";

interface WritingAssistantWorkspaceV2Props {
  initialInput?: string;
  fullResumeContext?: string;
  jobDescription?: string;
  onApplyToResume?: (originalText: string, revisedText: string, confirmedFacts: string[]) => void;
}

const TASK_LABELS: { id: WritingTaskKind; label: string }[] = [
  { id: "bullet_writer", label: "Bullet Writer" },
  { id: "achievement_discovery", label: "Achievement Assistant" },
  { id: "summary_generator", label: "Summary Generator" },
  { id: "tone_style_editor", label: "Tone & Style" },
  { id: "grammar_clarity", label: "Grammar & Clarity" },
  { id: "project_internship_writer", label: "Projects & Internships" },
];

const STYLE_LABELS: { id: WritingStyleOption; label: string }[] = [
  { id: "concise", label: "Concise" },
  { id: "achievement_focused", label: "Achievement-Focused" },
  { id: "technical", label: "Technical" },
  { id: "business_focused", label: "Business-Focused" },
  { id: "more_formal", label: "More Formal" },
  { id: "more_action_oriented", label: "Action-Oriented" },
  { id: "clearer", label: "Clearer" },
  { id: "recruiter_friendly", label: "Recruiter-Friendly" },
];

const PERSONAS: { id: SummaryCareerPersona; label: string }[] = [
  { id: "experienced", label: "Experienced Professional" },
  { id: "fresh_graduate", label: "Fresh Graduate" },
  { id: "intern", label: "Internship Applicant" },
  { id: "undergraduate", label: "Undergraduate Student" },
  { id: "mba_student", label: "MBA Student" },
  { id: "career_switcher", label: "Career Switcher" },
  { id: "manager", label: "Manager" },
  { id: "senior_specialist", label: "Senior Specialist" },
  { id: "executive", label: "Executive" },
];

export function WritingAssistantWorkspaceV2({
  initialInput = "",
  fullResumeContext,
  jobDescription = "",
  onApplyToResume,
}: WritingAssistantWorkspaceV2Props) {
  const [task, setTask] = useState<WritingTaskKind>("bullet_writer");
  const [style, setStyle] = useState<WritingStyleOption>("concise");
  const [persona, setPersona] = useState<SummaryCareerPersona>("experienced");
  const [inputText, setInputText] = useState(initialInput);
  const [targetJd, setTargetJd] = useState(jobDescription);
  const [confirmedFacts, setConfirmedFacts] = useState<string[]>([]);
  const [confirmDraft, setConfirmDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<WritingIntelligenceResult | null>(null);

  const [acceptedIds, setAcceptedIds] = useState<string[]>([]);
  const [rejectedIds, setRejectedIds] = useState<string[]>([]);
  const [editedText, setEditedText] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftEdit, setDraftEdit] = useState("");
  const [undoHistory, setUndoHistory] = useState<string[][]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleGenerate = async (factsOverride?: string[]) => {
    if (!inputText.trim()) return;
    setLoading(true);
    try {
      const res = await runUnifiedWritingAssistant({
        task,
        inputText,
        fullResumeContext: fullResumeContext || inputText,
        jobDescription: targetJd || undefined,
        style,
        persona: task === "summary_generator" ? persona : undefined,
        userConfirmedFacts: factsOverride ?? confirmedFacts,
      });
      setResult(res);
      setAcceptedIds([]);
      setRejectedIds([]);
      setEditedText({});
      setUndoHistory([]);
    } finally {
      setLoading(false);
    }
  };

  const acceptSuggestion = (sug: StructuredWritingSuggestion) => {
    if (sug.verificationStatus === "rejected_unsupported") return;
    setUndoHistory((h) => [...h, acceptedIds]);
    setAcceptedIds((prev) => [...new Set([...prev, sug.suggestionId])]);
    setRejectedIds((prev) => prev.filter((id) => id !== sug.suggestionId));
    if (onApplyToResume) {
      const finalTxt = editedText[sug.suggestionId] ?? sug.proposedText;
      onApplyToResume(sug.originalText, finalTxt, confirmedFacts);
    }
  };

  const handleUndo = () => {
    if (undoHistory.length === 0) return;
    const prev = undoHistory[undoHistory.length - 1];
    setUndoHistory((h) => h.slice(0, -1));
    setAcceptedIds(prev);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore clipboard denial in headless browsers
    }
  };

  return (
    <div className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-4" data-testid="writing-assistant-v2">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-primary" /> AI Writing &amp; Verification Studio
          </h3>
          <p className="text-xs text-muted-foreground">
            Every suggestion is claim-verified against your candidate facts. Unsupported metrics or inflated ownership are blocked.
          </p>
        </div>
        {undoHistory.length > 0 && (
          <Button type="button" size="sm" variant="ghost" onClick={handleUndo}>
            <Undo2 className="h-3.5 w-3.5 mr-1" /> Undo
          </Button>
        )}
      </div>

      {/* Task Tabs */}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Writing Task">
        {TASK_LABELS.map((t) => (
          <Button
            key={t.id}
            type="button"
            size="sm"
            variant={task === t.id ? "default" : "outline"}
            className="text-xs h-7 px-2.5"
            onClick={() => setTask(t.id)}
          >
            {t.label}
          </Button>
        ))}
      </div>

      {/* Style & Persona Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <label className="space-y-1">
          <span className="font-medium text-foreground">Tone / Writing Style</span>
          <select
            className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-xs"
            value={style}
            onChange={(e) => setStyle(e.target.value as WritingStyleOption)}
          >
            {STYLE_LABELS.map((s) => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </select>
        </label>

        {task === "summary_generator" && (
          <label className="space-y-1">
            <span className="font-medium text-foreground">Career Persona</span>
            <select
              className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-xs"
              value={persona}
              onChange={(e) => setPersona(e.target.value as SummaryCareerPersona)}
            >
              {PERSONAS.map((p) => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </select>
          </label>
        )}
      </div>

      {/* Original Input & Optional JD */}
      <div className="space-y-2 text-xs">
        <label className="block space-y-1">
          <span className="font-medium text-foreground">Original Draft / Responsibility</span>
          <textarea
            className="w-full rounded-md border border-border bg-background p-2.5 text-xs"
            rows={3}
            placeholder="e.g., Helped prepare monthly MIS reports using Excel."
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            data-testid="writing-assistant-input"
          />
        </label>

        <details className="text-xs">
          <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
            Optional Target Job Description
          </summary>
          <textarea
            className="mt-2 w-full rounded-md border border-border bg-background p-2 text-xs"
            rows={2}
            placeholder="Paste target job description excerpt..."
            value={targetJd}
            onChange={(e) => setTargetJd(e.target.value)}
          />
        </details>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => handleGenerate()}
            disabled={loading || !inputText.trim()}
            data-testid="writing-assistant-generate-btn"
          >
            <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            {loading ? "Verifying & Generating..." : result ? "Regenerate" : "Generate Verified Suggestion"}
          </Button>
        </div>
      </div>

      {/* Discovery / Confirmation Questions */}
      {result && result.discoveryQuestions.length > 0 && (
        <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 space-y-2 text-xs">
          <div className="font-medium text-foreground">Achievement Discovery (Optional — never invent metrics):</div>
          <ul className="list-disc pl-4 text-muted-foreground space-y-0.5">
            {result.discoveryQuestions.map((q, idx) => (
              <li key={idx}>{q}</li>
            ))}
          </ul>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              placeholder="Add verified detail (labeled user-provided) or skip..."
              className="flex-1 rounded border border-border bg-background px-2.5 py-1.5 text-xs"
              value={confirmDraft}
              onChange={(e) => setConfirmDraft(e.target.value)}
              data-testid="writing-confirm-input"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                const val = confirmDraft.trim();
                if (!val) return;
                const nextFacts = [...confirmedFacts, val];
                setConfirmedFacts(nextFacts);
                setConfirmDraft("");
                handleGenerate(nextFacts);
              }}
              data-testid="writing-confirm-btn"
            >
              Confirm Fact &amp; Refresh
            </Button>
          </div>
          {confirmedFacts.length > 0 && (
            <div className="text-[11px] text-emerald-700 dark:text-emerald-300">
              User-provided confirmed facts: {confirmedFacts.join(" · ")}
            </div>
          )}
        </div>
      )}

      {/* Results or Clean Empty State */}
      {result && result.suggestions.length === 0 && result.deterministicMessage && (
        <div className="rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground">
          {result.deterministicMessage}
        </div>
      )}

      {result && result.suggestions.length > 0 && (
        <div className="space-y-3">
          {result.suggestions.map((sug) => {
            const isAccepted = acceptedIds.includes(sug.suggestionId);
            const isRejected = rejectedIds.includes(sug.suggestionId);
            const isBlocked = sug.verificationStatus === "rejected_unsupported";
            const finalTxt = editedText[sug.suggestionId] ?? sug.proposedText;

            return (
              <div key={sug.suggestionId} className="rounded-lg border border-border bg-background p-4 space-y-3 text-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-muted font-mono uppercase text-[10px]">
                      {sug.source === "ai" ? "AI-Assisted" : "Deterministic"}
                    </span>
                    {sug.verificationStatus === "verified_wording" && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                        <CheckCircle2 className="h-3 w-3" /> Verified Wording
                      </span>
                    )}
                    {sug.verificationStatus === "requires_confirmation" && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20">
                        <HelpCircle className="h-3 w-3" /> Confirmation Required
                      </span>
                    )}
                    {isBlocked && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20">
                        <AlertOctagon className="h-3 w-3" /> Blocked (Unsupported)
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant={isAccepted ? "default" : "outline"}
                      disabled={isBlocked}
                      onClick={() => acceptSuggestion(sug)}
                      data-testid="writing-accept-btn"
                    >
                      <Check className="h-3 w-3 mr-1" /> {isAccepted ? "Applied" : "Accept"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={isRejected ? "secondary" : "ghost"}
                      onClick={() => setRejectedIds((p) => [...new Set([...p, sug.suggestionId])])}
                    >
                      <X className="h-3 w-3 mr-1" /> Reject
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={isBlocked}
                      onClick={() => {
                        setEditingId(sug.suggestionId);
                        setDraftEdit(finalTxt);
                      }}
                    >
                      <Edit3 className="h-3 w-3 mr-1" /> Edit
                    </Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => handleCopy(sug.suggestionId, finalTxt)}>
                      <Copy className="h-3 w-3 mr-1" /> {copiedId === sug.suggestionId ? "Copied" : "Copy"}
                    </Button>
                  </div>
                </div>

                {/* Original vs Proposed */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded border border-border bg-muted/30 p-2.5">
                    <div className="text-[10px] font-semibold uppercase text-muted-foreground mb-1">Original</div>
                    <p className="text-foreground/90">{sug.originalText}</p>
                  </div>
                  <div className="rounded border border-border bg-card p-2.5">
                    <div className="text-[10px] font-semibold uppercase text-muted-foreground mb-1">Revised</div>
                    {editingId === sug.suggestionId ? (
                      <div className="space-y-2">
                        <textarea
                          className="w-full rounded border border-border bg-background p-1.5 text-xs"
                          rows={2}
                          value={draftEdit}
                          onChange={(e) => setDraftEdit(e.target.value)}
                        />
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              setEditedText((p) => ({ ...p, [sug.suggestionId]: draftEdit }));
                              setEditingId(null);
                            }}
                          >
                            Save
                          </Button>
                          <Button type="button" size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-foreground">{finalTxt}</p>
                    )}
                  </div>
                </div>

                <div className="text-muted-foreground">{sug.explanation}</div>

                {/* Claim-Level Verification */}
                {Array.isArray(sug.claims) && sug.claims.length > 0 && (
                  <details className="text-[11px] text-muted-foreground">
                    <summary className="cursor-pointer hover:text-foreground inline-flex items-center gap-1">
                      <ShieldCheck className="h-3 w-3 text-primary" /> Claim-Level Verification ({sug.claims.length} claim(s))
                    </summary>
                    <ul className="mt-1.5 space-y-1 pl-4 list-disc">
                      {sug.claims.map((c: { claimId: string; claimText: string; verificationStatus: string; explanation: string }) => (
                        <li key={c.claimId}>
                          <span className="font-mono text-[10px]">[{c.verificationStatus}]</span> "{c.claimText}" — {c.explanation}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
