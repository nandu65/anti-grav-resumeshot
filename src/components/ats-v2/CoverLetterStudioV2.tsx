import { useState } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  RefreshCw,
  Copy,
  Download,
  Save,
  Undo2,
  Edit3,
  FileCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import type {
  CoverLetterLifecycleState,
  CoverLetterSessionResult,
  CoverLetterParagraph,
  ParagraphVerificationStatus,
} from "@/lib/ats-engine-v2/coverLetter/coverLetterEngine";

const LIFECYCLE_LABELS: Record<CoverLetterLifecycleState, { label: string; className: string }> = {
  draft: { label: "Draft", className: "bg-muted text-muted-foreground border-border" },
  partially_verified: { label: "Partially Verified", className: "bg-sky-500/15 text-sky-400 border-sky-500/30" },
  requires_confirmation: { label: "Requires Confirmation", className: "bg-amber-500/15 text-amber-400 border-amber-500/30" },
  contains_unsupported_claims: { label: "Contains Unsupported Claims", className: "bg-destructive/15 text-destructive border-destructive/30" },
  verified: { label: "Verified", className: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" },
  user_approved: { label: "User-Approved", className: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" },
  exported: { label: "Exported", className: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" },
};

interface CoverLetterStudioV2Props {
  session: CoverLetterSessionResult;
  onEditParagraph: (paragraphId: string, newText: string) => void;
  onRegenerateParagraph: (paragraphId: string) => void;
  onRegenerateAll: () => void;
  onUndo?: () => void;
  canUndo?: boolean;
  onSaveVersion?: () => void;
  onCopy?: () => void;
  onExportTxt?: () => void;
  saving?: boolean;
}

const PARA_STATUS_META: Record<
  ParagraphVerificationStatus,
  { label: string; badgeClass: string; icon: typeof CheckCircle2 }
> = {
  verified: {
    label: "Verified",
    badgeClass: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
    icon: CheckCircle2,
  },
  supported_clarification: {
    label: "Supported Clarification",
    badgeClass: "bg-sky-500/15 text-sky-400 border-sky-500/30",
    icon: FileCheck,
  },
  requires_confirmation: {
    label: "Requires Confirmation",
    badgeClass: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    icon: AlertTriangle,
  },
  unsupported: {
    label: "Unsupported",
    badgeClass: "bg-destructive/15 text-destructive border-destructive/30",
    icon: XCircle,
  },
  contradicted: {
    label: "Contradicted",
    badgeClass: "bg-destructive/15 text-destructive border-destructive/30",
    icon: XCircle,
  },
};

export function CoverLetterStudioV2({
  session,
  onEditParagraph,
  onRegenerateParagraph,
  onRegenerateAll,
  onUndo,
  canUndo,
  onSaveVersion,
  onCopy,
  onExportTxt,
  saving,
}: CoverLetterStudioV2Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState("");
  const [selectedParaId, setSelectedParaId] = useState<string | null>(
    session.paragraphs[1]?.paragraphId || session.paragraphs[0]?.paragraphId || null
  );

  const overallMeta = PARA_STATUS_META[session.overallStatus];
  const lifecycleMeta = LIFECYCLE_LABELS[session.lifecycleState] ?? LIFECYCLE_LABELS.draft;
  const selectedPara = session.paragraphs.find((p) => p.paragraphId === selectedParaId) || session.paragraphs[0];

  const startEdit = (p: CoverLetterParagraph) => {
    setEditingId(p.paragraphId);
    setDraftText(p.text);
  };

  const commitEdit = (paragraphId: string) => {
    onEditParagraph(paragraphId, draftText);
    setEditingId(null);
  };

  return (
    <div className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-4" data-testid="cover-letter-studio-v2">
      {/* Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base sm:text-lg font-semibold text-foreground">
              Cover Letter Studio
            </h2>
            <Badge variant="outline" className={`text-[11px] ${lifecycleMeta.className}`} data-testid="cover-letter-lifecycle-badge">
              {lifecycleMeta.label}
            </Badge>
            <Badge variant="outline" className="text-[11px]">
              {session.source === "ai_live" ? session.modelUsed : "Deterministic Role-Specific"}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            {session.plan.targetRole} at {session.plan.targetCompany} • Mode: {session.plan.writingMode.replace("_", " ")} • Length: {session.plan.length}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row flex-wrap gap-2">
          {canUndo && onUndo && (
            <Button type="button" size="sm" variant="ghost" onClick={onUndo}>
              <Undo2 className="h-3.5 w-3.5 mr-1" /> Undo
            </Button>
          )}
          <Button type="button" size="sm" variant="outline" onClick={onRegenerateAll}>
            <RefreshCw className="h-3.5 w-3.5 mr-1" /> Regenerate Letter
          </Button>
          {onCopy && (
            <Button type="button" size="sm" variant="outline" onClick={onCopy}>
              <Copy className="h-3.5 w-3.5 mr-1" /> Copy
            </Button>
          )}
          {onExportTxt && (
            <Button type="button" size="sm" variant="outline" onClick={onExportTxt}>
              <Download className="h-3.5 w-3.5 mr-1" /> .txt
            </Button>
          )}
          {onSaveVersion && (
            <Button type="button" size="sm" onClick={onSaveVersion} disabled={saving}>
              <Save className="h-3.5 w-3.5 mr-1" /> {saving ? "Saving..." : "Save Version"}
            </Button>
          )}
        </div>
      </div>

      {session.companyResearchDisclaimer && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          <span>{session.companyResearchDisclaimer}</span>
        </div>
      )}

      {/* Main Split: Paragraph Editor + Supporting Evidence Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-3">
          {session.paragraphs.map((p) => {
            const meta = PARA_STATUS_META[p.verificationStatus];
            const Icon = meta.icon;
            const isEditing = editingId === p.paragraphId;
            const isSelected = selectedPara?.paragraphId === p.paragraphId;

            return (
              <div
                key={p.paragraphId}
                onClick={() => setSelectedParaId(p.paragraphId)}
                className={`rounded-lg border p-3.5 space-y-2 transition-colors cursor-pointer ${
                  isSelected ? "border-primary bg-primary/5" : "border-border bg-background/60"
                }`}
                data-testid={`cover-letter-para-${p.paragraphType}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      {p.paragraphType.replace("_", " ")}
                    </span>
                    <Badge variant="outline" className={`text-[10px] inline-flex items-center gap-1 ${meta.badgeClass}`}>
                      <Icon className="h-3 w-3" /> {meta.label}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {!isEditing && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs"
                        onClick={(e) => {
                          e.stopPropagation();
                          startEdit(p);
                        }}
                      >
                        <Edit3 className="h-3 w-3 mr-1" /> Edit
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRegenerateParagraph(p.paragraphId);
                      }}
                    >
                      <RefreshCw className="h-3 w-3 mr-1" /> Regenerate
                    </Button>
                  </div>
                </div>

                {isEditing ? (
                  <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
                    <Textarea
                      value={draftText}
                      onChange={(e) => setDraftText(e.target.value)}
                      rows={4}
                      className="text-xs"
                    />
                    <div className="flex justify-end gap-2">
                      <Button type="button" size="sm" variant="outline" onClick={() => setEditingId(null)}>
                        Cancel
                      </Button>
                      <Button type="button" size="sm" onClick={() => commitEdit(p.paragraphId)}>
                        Save &amp; Revalidate
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm leading-relaxed text-foreground/95 whitespace-pre-wrap">{p.text}</p>
                )}

                {p.verificationStatus !== "verified" && (
                  <div className="text-[11px] text-amber-300 bg-amber-500/10 rounded p-2">
                    {p.explanation}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Supporting Evidence Inspector */}
        <div className="rounded-lg border border-border bg-muted/20 p-3.5 space-y-3 text-xs h-fit">
          <div className="font-semibold text-foreground">Supporting Evidence Inspector</div>
          {selectedPara ? (
            <>
              <div className="text-muted-foreground">
                Inspecting <strong className="text-foreground">{selectedPara.paragraphType.replace("_", " ")}</strong>
              </div>
              <div>
                <div className="font-medium text-foreground mb-1">Verification Explanation</div>
                <p className="text-muted-foreground">{selectedPara.explanation}</p>
              </div>
              <div>
                <div className="font-medium text-foreground mb-1">
                  Candidate Fact Refs ({selectedPara.candidateFactRefs.length})
                </div>
                {selectedPara.candidateFactRefs.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {selectedPara.candidateFactRefs.map((ref) => (
                      <Badge key={ref} variant="secondary" className="text-[10px]">{ref}</Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground italic">No specific resume node linked.</p>
                )}
              </div>
              <div>
                <div className="font-medium text-foreground mb-1">
                  Company Claim Refs ({selectedPara.companyClaimRefs.length})
                </div>
                {selectedPara.companyClaimRefs.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {selectedPara.companyClaimRefs.map((ref) => (
                      <Badge key={ref} variant="outline" className="text-[10px]">{ref}</Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground italic">No external company claim referenced.</p>
                )}
              </div>
              {selectedPara.confirmationRequirements.length > 0 && (
                <div className="rounded border border-amber-500/30 bg-amber-500/10 p-2 space-y-1">
                  <div className="font-medium text-amber-300">Confirmation Needed</div>
                  <ul className="list-disc pl-4 space-y-1 text-amber-200">
                    {selectedPara.confirmationRequirements.map((q, i) => <li key={i}>{q}</li>)}
                  </ul>
                </div>
              )}
            </>
          ) : (
            <p className="text-muted-foreground">Select a paragraph to inspect its evidence.</p>
          )}
        </div>
      </div>
    </div>
  );
}
