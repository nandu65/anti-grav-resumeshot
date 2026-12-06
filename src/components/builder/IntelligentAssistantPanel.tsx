import React, { useEffect, useMemo, useState } from "react";
import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  FileCheck2,
  History,
  GitCompare,
  Target,
  Wand2,
  HelpCircle,
  X,
  ArrowRight,
  Plus,
  Copy,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  CAREER_PROFILE_LABELS,
  computeResumeCompletion,
  generateSmartAssistantReport,
  runPreExportChecklist,
  compareCanonicalVersions,
  computeCanonicalContentHash,
  verifyEditedTextAgainstResume,
  type CareerProfileLevel,
  type ResumeVersionRecord,
} from "@/lib/builder/intelligentBuilderService";
import type { CanonicalResumeDocumentV2 } from "@/lib/builder/builderSchemaV2";
import type { AtsEngineV2Result } from "@/lib/ats-engine-v2";
import {
  runUnifiedWritingAssistant,
  type WritingTaskKind,
  type WritingStyleOption,
  type WritingIntelligenceResult,
} from "@/lib/ats-engine-v2/writing/writingIntelligenceService";
import type { ResumeData, TemplateId } from "@/lib/resumeTemplates";

export interface InlineWritingTarget {
  section: "summary" | "experience";
  expIndex?: number;
  bulletIndex?: number;
  label: string;
  originalText: string;
}

interface IntelligentAssistantPanelProps {
  canonicalDoc: CanonicalResumeDocumentV2;
  canonicalRevision: number;
  legacyData: ResumeData;
  templateId: TemplateId;
  targetJd: string;
  onChangeTargetJd: (jd: string) => void;
  atsResult: AtsEngineV2Result | null;
  atsRevision: number | null;
  atsLoading: boolean;
  onRunAtsCheck: () => void;
  onOpenTailoringModal: () => void;
  onNavigateSection: (sectionKey: string) => void;
  inlineTarget: InlineWritingTarget | null;
  onClearInlineTarget: () => void;
  onApplyInlineText: (target: InlineWritingTarget, newText: string, expectedRevision: number) => boolean;
  versions: ResumeVersionRecord[];
  activeVersionId: string;
  onCreateVersion: (name: string, asMaster?: boolean) => void;
  onDuplicateVersion: (id: string) => void;
  onRestoreVersion: (id: string) => void;
  onDeleteVersion: (id: string) => void;
  onClose?: () => void;
}

export const IntelligentAssistantPanel: React.FC<IntelligentAssistantPanelProps> = ({
  canonicalDoc,
  canonicalRevision,
  legacyData,
  templateId,
  targetJd,
  onChangeTargetJd,
  atsResult,
  atsRevision,
  atsLoading,
  onRunAtsCheck,
  onOpenTailoringModal,
  onNavigateSection,
  inlineTarget,
  onClearInlineTarget,
  onApplyInlineText,
  versions,
  activeVersionId,
  onCreateVersion,
  onDuplicateVersion,
  onRestoreVersion,
  onDeleteVersion,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<"assistant" | "writer" | "ats" | "versions">(
    inlineTarget ? "writer" : "assistant"
  );
  useEffect(() => {
    if (inlineTarget) setActiveTab("writer");
  }, [inlineTarget]);
  const [profileLevel, setProfileLevel] = useState<CareerProfileLevel>("mba");

  // Contextual AI Writing state
  const [writerTask, setWriterTask] = useState<WritingTaskKind>("bullet_writer");
  const [writerStyle, setWriterStyle] = useState<WritingStyleOption>("concise");
  const [customInput, setCustomInput] = useState("");
  const [userConfirmedFacts, setUserConfirmedFacts] = useState<string[]>([]);
  const [newFactInput, setNewFactInput] = useState("");
  const [writerLoading, setWriterLoading] = useState(false);
  const [writerResult, setWriterResult] = useState<WritingIntelligenceResult | null>(null);
  const [writerRequestRevision, setWriterRequestRevision] = useState<number>(canonicalRevision);
  const [editedProposal, setEditedProposal] = useState<string>("");
  const [revalidatedStatus, setRevalidatedStatus] = useState<string | null>(null);
  const [writerNotice, setWriterNotice] = useState<string | null>(null);

  // Version creation / diff state
  const [newVersionName, setNewVersionName] = useState("");
  const [compareVersionId, setCompareVersionId] = useState<string>("");

  const currentContentHash = useMemo(() => computeCanonicalContentHash(canonicalDoc), [canonicalDoc]);
  const completion = useMemo(
    () => computeResumeCompletion(canonicalDoc, profileLevel),
    [canonicalDoc, profileLevel]
  );
  const preExport = useMemo(
    () => runPreExportChecklist(canonicalDoc, legacyData, templateId),
    [canonicalDoc, legacyData, templateId]
  );
  const assistantReport = useMemo(
    () => generateSmartAssistantReport(canonicalDoc, atsResult, preExport),
    [canonicalDoc, atsResult, preExport]
  );

  const isAtsStale = atsResult !== null && atsRevision !== null && atsRevision !== canonicalRevision;

  const activeTextToImprove = inlineTarget?.originalText ?? customInput;

  const handleRunWriting = async () => {
    if (!activeTextToImprove.trim()) return;
    const reqRev = canonicalRevision;
    setWriterRequestRevision(reqRev);
    setWriterLoading(true);
    setWriterNotice(null);
    setRevalidatedStatus(null);
    try {
      const fullContext = [
        canonicalDoc.content.personal.name,
        canonicalDoc.content.summary,
        ...canonicalDoc.content.experience.flatMap((e) => [
          `${e.role} at ${e.company}`,
          ...e.bullets.map((b) => b.text),
        ]),
        ...canonicalDoc.content.internships.flatMap((e) => [
          `${e.role} at ${e.company}`,
          ...e.bullets.map((b) => b.text),
        ]),
        ...canonicalDoc.content.skills.flatMap((g) => g.items.map((i) => i.name)),
      ]
        .filter(Boolean)
        .join("\n");

      const res = await runUnifiedWritingAssistant({
        task: inlineTarget?.section === "summary" ? "summary_generator" : writerTask,
        inputText: activeTextToImprove,
        fullResumeContext: fullContext,
        jobDescription: targetJd || undefined,
        style: writerStyle,
        userConfirmedFacts,
      });

      setWriterResult(res);
      if (res.suggestions[0]) {
        setEditedProposal(res.suggestions[0].proposedText);
      }
    } finally {
      setWriterLoading(false);
    }
  };

  const handleRevalidateEdit = () => {
    if (!editedProposal.trim()) return;
    const fullContext = [
      canonicalDoc.content.summary,
      ...canonicalDoc.content.experience.flatMap((e) => e.bullets.map((b) => b.text)),
      ...canonicalDoc.content.internships.flatMap((e) => e.bullets.map((b) => b.text)),
    ].join("\n");
    const check = verifyEditedTextAgainstResume({
      editedText: editedProposal,
      originalText: activeTextToImprove,
      fullResumeContext: fullContext,
      userConfirmedFacts,
    });
    setRevalidatedStatus(
      check.supported
        ? "Supported by resume evidence / user-confirmed facts"
        : `Requires confirmation: ${check.reason}`
    );
  };

  const handleAcceptSuggestion = (proposed: string, initiallySupported: boolean) => {
    const fullContext = [
      canonicalDoc.content.summary,
      ...canonicalDoc.content.experience.flatMap((e) => e.bullets.map((b) => b.text)),
      ...canonicalDoc.content.internships.flatMap((e) => e.bullets.map((b) => b.text)),
    ].join("\n");
    const editCheck = verifyEditedTextAgainstResume({
      editedText: proposed,
      originalText: activeTextToImprove,
      fullResumeContext: fullContext,
      userConfirmedFacts,
    });
    if (!initiallySupported || !editCheck.supported) {
      setWriterNotice(
        `Unsupported claim blocked: ${editCheck.reason || "add user-confirmed evidence or edit before applying."}`
      );
      return;
    }
    if (!inlineTarget) {
      setWriterNotice("Select a Summary or Experience bullet using the inline AI button to apply directly.");
      return;
    }
    const applied = onApplyInlineText(inlineTarget, proposed, writerRequestRevision);
    if (!applied) {
      setWriterNotice("Skipped outdated suggestion because the resume was edited after this request started.");
      return;
    }
    setWriterNotice("Applied to canonical resume.");
    onClearInlineTarget();
  };

  const compareTarget = versions.find((v) => v.id === compareVersionId);
  const structuredDiff = useMemo(() => {
    if (!compareTarget) return null;
    return compareCanonicalVersions(compareTarget.document, canonicalDoc);
  }, [compareTarget, canonicalDoc]);

  return (
    <aside
      aria-label="Intelligent Resume Assistant"
      data-testid="intelligent-assistant-panel"
      className="flex flex-col h-full bg-[#10131a] border-l border-white/10 text-zinc-100 w-full"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-emerald-400" />
          <div>
            <h2 className="text-sm font-bold leading-tight">Intelligent Assistant</h2>
            <p className="text-[10px] text-zinc-400 font-mono">
              Rev #{canonicalRevision} · {currentContentHash}
            </p>
          </div>
        </div>
        {onClose && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Close Intelligent Assistant"
            onClick={onClose}
            className="h-7 w-7 text-zinc-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Navigation Tabs */}
      <div role="tablist" aria-label="Assistant modules" className="grid grid-cols-4 gap-1 p-2 border-b border-white/10 bg-[#0b0e14]">
        {[
          { id: "assistant" as const, label: "Assistant" },
          { id: "writer" as const, label: "AI Writer" },
          { id: "ats" as const, label: "ATS & JD" },
          { id: "versions" as const, label: "Versions" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={activeTab === t.id}
            onClick={() => setActiveTab(t.id)}
            className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
              activeTab === t.id
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                : "text-zinc-400 hover:text-zinc-200 hover:bg-white/5"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        {/* TAB 1: ASSISTANT & COMPLETION */}
        {activeTab === "assistant" && (
          <div className="space-y-4">
            <div className="rounded-xl border border-white/10 bg-[#151923] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-zinc-200">Resume Completion</span>
                <Badge className="bg-emerald-500/15 text-emerald-300 border-emerald-500/30">
                  {completion.percentage}%
                </Badge>
              </div>
              <label className="block text-[10px] text-zinc-400">
                Career Profile Stage
                <select
                  aria-label="Career Profile Stage"
                  value={profileLevel}
                  onChange={(e) => setProfileLevel(e.target.value as CareerProfileLevel)}
                  className="mt-1 w-full rounded-lg bg-[#0d1017] border border-white/10 px-2.5 py-1.5 text-xs text-zinc-100"
                >
                  {(Object.keys(CAREER_PROFILE_LABELS) as CareerProfileLevel[]).map((k) => (
                    <option key={k} value={k}>
                      {CAREER_PROFILE_LABELS[k]}
                    </option>
                  ))}
                </select>
              </label>
              <div className="space-y-1.5 pt-1">
                {completion.contributors.map((c) => (
                  <div key={c.key} className="flex items-start justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2
                        className={`h-3.5 w-3.5 shrink-0 ${c.satisfied ? "text-emerald-400" : "text-zinc-600"}`}
                      />
                      <span className={c.satisfied ? "text-zinc-200" : "text-zinc-400"}>{c.label}</span>
                    </div>
                    <span className="text-[10px] text-zinc-400 shrink-0">
                      {c.earned}/{c.weight}
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-zinc-400 border-t border-white/10 pt-2">{completion.disclaimer}</p>
            </div>

            <div className="space-y-2">
              <h3 className="font-semibold text-zinc-200">Smart Recommendations</h3>
              {assistantReport.isAllClear ? (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-emerald-200 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>All core document checks look solid for this draft.</span>
                </div>
              ) : (
                assistantReport.items.map((item) => (
                  <div key={item.id} className="rounded-xl border border-white/10 bg-[#151923] p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline" className="text-[10px] border-amber-500/30 text-amber-300">
                        {item.severityLabel}
                      </Badge>
                      <button
                        type="button"
                        onClick={() => onNavigateSection(item.sectionTarget)}
                        className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400 hover:underline"
                      >
                        Go to section <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                    <p className="font-semibold text-zinc-100">{item.title}</p>
                    <p className="text-[11px] text-zinc-400">{item.explanation}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 2: CONTEXTUAL AI WRITER & ACHIEVEMENT DISCOVERY */}
        {activeTab === "writer" && (
          <div className="space-y-3">
            {inlineTarget ? (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider text-emerald-300 font-bold">
                    Inline Target: {inlineTarget.label}
                  </p>
                  <p className="text-[11px] text-zinc-200 truncate">{inlineTarget.originalText}</p>
                </div>
                <Button type="button" variant="ghost" size="sm" onClick={onClearInlineTarget} className="h-6 text-[10px]">
                  Clear
                </Button>
              </div>
            ) : (
              <Textarea
                aria-label="Text to improve"
                placeholder="Paste a bullet or click 'AI' next to any Experience bullet or Summary..."
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                className="bg-[#0d1017] border-white/10 text-xs min-h-[70px]"
              />
            )}

            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Writing Action"
                value={writerTask}
                onChange={(e) => setWriterTask(e.target.value as WritingTaskKind)}
                className="rounded-lg bg-[#0d1017] border border-white/10 px-2 py-1.5 text-[11px]"
              >
                <option value="bullet_writer">Improve Wording</option>
                <option value="tone_style_editor">Tone &amp; Style Editor</option>
                <option value="grammar_clarity">Correct Grammar &amp; Clarity</option>
                <option value="achievement_discovery">Discover Achievements</option>
                <option value="project_internship_writer">Project / Internship Writer</option>
              </select>
              <select
                aria-label="Writing Tone"
                value={writerStyle}
                onChange={(e) => setWriterStyle(e.target.value as WritingStyleOption)}
                className="rounded-lg bg-[#0d1017] border border-white/10 px-2 py-1.5 text-[11px]"
              >
                <option value="concise">Concise</option>
                <option value="executive">Executive</option>
                <option value="technical">Technical</option>
                <option value="ats_friendly">ATS-Friendly</option>
              </select>
            </div>

            {/* User-confirmed fact entry for Achievement Discovery */}
            <div className="rounded-xl border border-white/10 bg-[#151923] p-2.5 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-200">
                <HelpCircle className="h-3.5 w-3.5 text-sky-400" />
                <span>User-Confirmed Evidence (No Fabrication)</span>
              </div>
              <div className="flex gap-1.5">
                <Input
                  aria-label="Add user-confirmed fact"
                  placeholder="e.g., Covered 4 regional branches using SAP"
                  value={newFactInput}
                  onChange={(e) => setNewFactInput(e.target.value)}
                  className="h-7 text-[11px] bg-[#0d1017] border-white/10"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    if (!newFactInput.trim()) return;
                    setUserConfirmedFacts((prev) => [...prev, newFactInput.trim()]);
                    setNewFactInput("");
                  }}
                  className="h-7 text-[11px] bg-sky-600 hover:bg-sky-500 text-white"
                >
                  Confirm
                </Button>
              </div>
              {userConfirmedFacts.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {userConfirmedFacts.map((f, idx) => (
                    <Badge key={idx} variant="secondary" className="text-[10px] bg-sky-500/15 text-sky-300">
                      {f}
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            <Button
              type="button"
              onClick={handleRunWriting}
              disabled={writerLoading || !activeTextToImprove.trim()}
              className="w-full h-8 text-xs bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold"
            >
              <Wand2 className="h-3.5 w-3.5 mr-1.5" />
              {writerLoading ? "Verifying & Generating..." : "Generate Evidence-Verified Suggestion"}
            </Button>

            {writerNotice && (
              <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg p-2">
                {writerNotice}
              </p>
            )}

            {writerResult && (
              <div className="space-y-2.5">
                {writerResult.discoveryQuestions.length > 0 && (
                  <div className="rounded-xl border border-white/10 bg-[#151923] p-2.5 space-y-1">
                    <p className="text-[10px] font-bold uppercase text-sky-300">Discovery Questions</p>
                    <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-zinc-300">
                      {writerResult.discoveryQuestions.slice(0, 4).map((q, i) => (
                        <li key={i}>{q}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {writerResult.suggestions.map((sug, idx) => {
                  const isSupported =
                    sug.verificationStatus === "verified_wording" ||
                    sug.verificationStatus === "supported_factual_clarification";
                  const editRequiresConfirmation =
                    idx === 0 &&
                    Boolean(revalidatedStatus && revalidatedStatus.startsWith("Requires confirmation"));
                  const canAccept = isSupported && !editRequiresConfirmation;
                  const statusLabel = editRequiresConfirmation
                    ? "Requires confirmation (Edited claim unverified)"
                    : isSupported
                    ? userConfirmedFacts.length > 0
                      ? "Supported by user-confirmed information"
                      : "Supported by resume evidence"
                    : "Unsupported claim / Requires confirmation";
                  return (
                    <div key={idx} className="rounded-xl border border-white/10 bg-[#151923] p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <Badge
                          className={
                            canAccept
                              ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                              : "bg-red-500/15 text-red-300 border-red-500/30"
                          }
                        >
                          {statusLabel}
                        </Badge>
                        <span className="text-[10px] text-zinc-400">
                          {writerResult.telemetry.aiUsed
                            ? `Live AI (${writerResult.telemetry.modelUsed || "gemini"})`
                            : writerResult.telemetry.aiFallbackUsed
                            ? "Deterministic Fallback"
                            : "Deterministic"}
                        </span>
                      </div>
                      <div className="text-[10px] text-zinc-400">
                        Original: <span className="text-zinc-300">{sug.originalText}</span>
                      </div>
                      {sug.supportingEvidence.length > 0 && (
                        <div className="text-[10px] text-zinc-400">
                          Evidence: <span className="text-emerald-300/90">{sug.supportingEvidence.join(" · ")}</span>
                        </div>
                      )}
                      {idx === 0 ? (
                        <Textarea
                          aria-label="Editable proposed suggestion"
                          value={editedProposal}
                          onChange={(e) => {
                            setEditedProposal(e.target.value);
                            setRevalidatedStatus(null);
                          }}
                          className="bg-[#0d1017] border-white/10 text-[11px] min-h-[60px]"
                        />
                      ) : (
                        <p className="text-[11px] text-zinc-100">{sug.proposedText}</p>
                      )}
                      <p className="text-[10px] text-zinc-400">{sug.explanation}</p>
                      {revalidatedStatus && idx === 0 && (
                        <p className="text-[10px] text-sky-300">{revalidatedStatus}</p>
                      )}
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {idx === 0 && (
                          <Button type="button" variant="outline" size="sm" onClick={handleRevalidateEdit} className="h-6 text-[10px]">
                            Revalidate Edit
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          disabled={!canAccept}
                          onClick={() =>
                            handleAcceptSuggestion(
                              idx === 0 ? editedProposal : sug.proposedText,
                              canAccept
                            )
                          }
                          className="h-6 text-[10px] bg-emerald-600 hover:bg-emerald-500 text-white"
                        >
                          Accept
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setWriterResult(null)}
                          className="h-6 text-[10px] text-zinc-400"
                        >
                          Reject
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: ATS & JOB TAILORING */}
        {activeTab === "ats" && (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="p4e-target-jd" className="font-semibold text-zinc-200 flex items-center gap-1.5">
                  <Target className="h-3.5 w-3.5 text-amber-400" />
                  Target Job Description
                </label>
                <span className="text-[10px] text-zinc-400">Untrusted input sanitized</span>
              </div>
              <Textarea
                id="p4e-target-jd"
                placeholder="Paste target job description here for JD-targeted ATS scoring & tailoring..."
                value={targetJd}
                onChange={(e) => onChangeTargetJd(e.target.value)}
                className="bg-[#0d1017] border-white/10 text-[11px] min-h-[80px]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                onClick={onRunAtsCheck}
                disabled={atsLoading}
                className="h-8 text-[11px] bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
              >
                <ShieldCheck className="h-3.5 w-3.5 mr-1" />
                {atsLoading ? "Analyzing..." : "Run ATS 2.0"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={onOpenTailoringModal}
                disabled={!targetJd.trim()}
                className="h-8 text-[11px] border-white/15 bg-[#151923] text-zinc-100"
              >
                <Sparkles className="h-3.5 w-3.5 mr-1 text-amber-400" />
                Open Tailoring
              </Button>
            </div>

            {isAtsStale && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-2 text-[11px] text-amber-200 flex items-center gap-2">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                <span>Resume edited since last scan (Rev #{atsRevision} vs #{canonicalRevision}). Re-run ATS 2.0.</span>
              </div>
            )}

            {atsResult && (
              <div className="rounded-xl border border-white/10 bg-[#151923] p-3 space-y-2">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-[#0d1017] p-2">
                    <div className="text-[10px] text-zinc-400">Job Match</div>
                    <div className="text-sm font-bold text-emerald-400">
                      {atsResult.scores.jobCompatibility?.score ?? "—"}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#0d1017] p-2">
                    <div className="text-[10px] text-zinc-400">ATS Ready</div>
                    <div className="text-sm font-bold text-sky-400">
                      {atsResult.scores.atsReadiness.score}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#0d1017] p-2">
                    <div className="text-[10px] text-zinc-400">Recruiter</div>
                    <div className="text-sm font-bold text-amber-400">
                      {atsResult.scores.recruiterQuality.score}
                    </div>
                  </div>
                </div>
                <p className="text-[10px] text-zinc-400">
                  Engine {atsResult.engineVersion} · Eligibility: {atsResult.mandatoryEligibilityStatus}
                </p>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: VERSIONS, STRUCTURED DIFF & PRE-EXPORT CHECKLIST */}
        {activeTab === "versions" && (
          <div className="space-y-4">
            <div className="rounded-xl border border-white/10 bg-[#151923] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-zinc-200 flex items-center gap-1.5">
                  <FileCheck2 className="h-3.5 w-3.5 text-emerald-400" />
                  Pre-Export Checklist
                </span>
                <Badge className={preExport.passedCritical ? "bg-emerald-500/15 text-emerald-300" : "bg-red-500/15 text-red-300"}>
                  {preExport.passedCritical ? `Ready (${preExport.pageCount}p)` : "Critical Issue"}
                </Badge>
              </div>
              {preExport.issues.length === 0 ? (
                <p className="text-[11px] text-emerald-300">All pre-export checks passed.</p>
              ) : (
                <ul className="space-y-1">
                  {preExport.issues.map((iss) => (
                    <li key={iss.id} className="text-[11px] text-zinc-300">
                      <span className="font-semibold uppercase text-[9px] mr-1 text-amber-300">[{iss.severity}]</span>
                      {iss.title}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-white/10 bg-[#151923] p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-zinc-200 flex items-center gap-1.5">
                  <History className="h-3.5 w-3.5 text-sky-400" />
                  Local Resume Versions
                </span>
                <span className="text-[10px] text-zinc-400">Local Drafts</span>
              </div>
              <div className="flex gap-1.5">
                <Input
                  aria-label="New version name"
                  placeholder="e.g., Finance Internship"
                  value={newVersionName}
                  onChange={(e) => setNewVersionName(e.target.value)}
                  className="h-7 text-[11px] bg-[#0d1017] border-white/10"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    onCreateVersion(newVersionName.trim() || `Version ${versions.length + 1}`, false);
                    setNewVersionName("");
                  }}
                  className="h-7 text-[11px] bg-emerald-600 hover:bg-emerald-500 text-white"
                >
                  <Plus className="h-3 w-3 mr-1" /> Save
                </Button>
              </div>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {versions.map((v) => (
                  <div
                    key={v.id}
                    className={`rounded-lg border p-2 flex items-center justify-between gap-2 ${
                      v.id === activeVersionId ? "border-emerald-500/40 bg-emerald-500/10" : "border-white/10 bg-[#0d1017]"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-zinc-100 truncate">
                        {v.name} {v.isMaster && <span className="text-[9px] text-amber-300">(Master)</span>}
                      </p>
                      <p className="text-[10px] text-zinc-400">{v.templateId}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button type="button" variant="ghost" size="icon" title="Duplicate" onClick={() => onDuplicateVersion(v.id)} className="h-6 w-6">
                        <Copy className="h-3 w-3" />
                      </Button>
                      <Button type="button" variant="ghost" size="icon" title="Restore" onClick={() => onRestoreVersion(v.id)} className="h-6 w-6">
                        <RotateCcw className="h-3 w-3" />
                      </Button>
                      {!v.isMaster && (
                        <Button type="button" variant="ghost" size="icon" title="Delete" onClick={() => onDeleteVersion(v.id)} className="h-6 w-6 text-red-400">
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {versions.length > 0 && (
              <div className="rounded-xl border border-white/10 bg-[#151923] p-3 space-y-2">
                <label className="text-[11px] font-semibold text-zinc-200 flex items-center gap-1.5">
                  <GitCompare className="h-3.5 w-3.5 text-purple-400" />
                  Compare Against Saved Version
                </label>
                <select
                  aria-label="Compare version"
                  value={compareVersionId}
                  onChange={(e) => setCompareVersionId(e.target.value)}
                  className="w-full rounded-lg bg-[#0d1017] border border-white/10 px-2 py-1.5 text-[11px]"
                >
                  <option value="">Select a version to diff...</option>
                  {versions.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.templateId})
                    </option>
                  ))}
                </select>
                {structuredDiff && (
                  <div className="text-[11px] space-y-1">
                    <p className="text-zinc-300">
                      Factual changes: <strong>{structuredDiff.factualChanges.length}</strong> · Presentation changes:{" "}
                      <strong>{structuredDiff.presentationChanges.length}</strong>
                    </p>
                    {structuredDiff.factualChanges.slice(0, 4).map((ch, i) => (
                      <div key={i} className="text-[10px] text-zinc-400">
                        [{ch.category}] {ch.kind}: {ch.label}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
