import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Layers,
  PlusCircle,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type {
  ImportMode,
  StagedImportResult,
} from "@/lib/ats-engine-v2/import/importReconciliation";

interface ImportReviewModalV2Props {
  open: boolean;
  staged: StagedImportResult | null;
  onApply: (
    mode: ImportMode,
    restoredUnassignedIds: string[],
    resolvedPersonal?: { name?: string; title?: string }
  ) => void;
  onCancel: () => void;
}

export function ImportReviewModalV2({
  open,
  staged,
  onApply,
  onCancel,
}: ImportReviewModalV2Props) {
  const [selectedMode, setSelectedMode] = useState<ImportMode>("create_new");
  const [restoredIds, setRestoredIds] = useState<string[]>([]);
  const [showSourceText, setShowSourceText] = useState(false);
  const [resolvedName, setResolvedName] = useState<string | undefined>(undefined);
  const [resolvedTitle, setResolvedTitle] = useState<string | undefined>(undefined);

  if (!staged) return null;

  const effectiveName = resolvedName !== undefined ? resolvedName : staged.stagedDocument.content.personal.name;
  const effectiveTitle = resolvedTitle !== undefined ? resolvedTitle : staged.stagedDocument.content.personal.title;

  const toggleRestore = (id: string) => {
    setRestoredIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onCancel(); }}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" data-testid="import-review-modal-v2">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
            <FileText className="h-5 w-5 text-primary" />
            Import Review &amp; Content Reconciliation
          </DialogTitle>
          <DialogDescription className="text-xs">
            Review extracted sections from <strong>{staged.fileName}</strong> before applying them. Your existing resume is preserved until you confirm.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-xs">
          {/* Summary Counts */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <SummaryStat label="Education" value={staged.summaryCounts.educationCount} />
            <SummaryStat label="Experience" value={staged.summaryCounts.experienceCount + staged.summaryCounts.internshipCount} />
            <SummaryStat label="Skills" value={staged.summaryCounts.skillsCount} />
            <SummaryStat label="Projects" value={staged.summaryCounts.projectsCount} />
          </div>

          {/* Candidate Identity Resolution */}
          <div className="rounded-lg border border-border bg-muted/20 p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span className="font-medium text-foreground">Resolved Full Name</span>
              <input
                type="text"
                value={effectiveName}
                onChange={(e) => setResolvedName(e.target.value)}
                placeholder="Confirm or enter candidate name..."
                className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs"
                data-testid="import-resolve-name"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-foreground">Target / Headline Job Title</span>
              <input
                type="text"
                value={effectiveTitle}
                onChange={(e) => setResolvedTitle(e.target.value)}
                placeholder="Optional headline title..."
                className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs"
                data-testid="import-resolve-title"
              />
            </label>
          </div>

          {/* Ambiguous Fields & Duplicate Warnings */}
          {(staged.ambiguousFields.length > 0 || staged.duplicateWarnings.length > 0) && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 space-y-1.5">
              <div className="font-semibold text-amber-300 flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4" />
                Review Needed ({staged.summaryCounts.reviewNeededCount})
              </div>
              {staged.ambiguousFields.map((a) => (
                <div key={a.id} className="text-amber-200">
                  <strong>{a.field}:</strong> {a.reason}
                </div>
              ))}
              {staged.duplicateWarnings.map((d) => (
                <div key={d.id} className="text-amber-200">
                  <strong>Duplicate {d.category}:</strong> {d.label} — {d.reason}
                </div>
              ))}
            </div>
          )}

          {/* Unassigned Source Lines (Prevent Silent Content Loss) */}
          {staged.unassignedLines.length > 0 && (
            <div className="rounded-lg border border-border p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-foreground flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-primary" />
                  Unassigned Source Content ({staged.unassignedLines.length})
                </span>
                <span className="text-[11px] text-muted-foreground">Select any line to restore into Custom Section</span>
              </div>
              <div className="max-h-36 overflow-y-auto space-y-1.5">
                {staged.unassignedLines.slice(0, 12).map((line) => {
                  const active = restoredIds.includes(line.id);
                  return (
                    <button
                      key={line.id}
                      type="button"
                      onClick={() => toggleRestore(line.id)}
                      className={`w-full text-left rounded border p-2 flex items-center justify-between gap-2 transition-colors ${
                        active ? "border-primary bg-primary/10" : "border-border bg-muted/20"
                      }`}
                    >
                      <span className="truncate text-foreground">{line.text}</span>
                      <Badge variant={active ? "default" : "outline"} className="text-[10px] shrink-0">
                        <PlusCircle className="h-3 w-3 mr-1" />
                        {active ? "Restored" : "Restore"}
                      </Badge>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Source Text Comparison Toggle */}
          <div className="rounded-lg border border-border p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-medium text-foreground">Original Extracted Text vs. Structured Import</span>
              <Button type="button" size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setShowSourceText((v) => !v)}>
                {showSourceText ? "Hide Source Text" : "Inspect Source Text"}
              </Button>
            </div>
            {showSourceText && (
              <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded bg-muted/40 p-2 text-[11px] text-muted-foreground">
                {staged.parsedDocument.rawText.slice(0, 4000)}
              </pre>
            )}
          </div>

          {/* Import Mode Selector */}
          <div className="space-y-1.5">
            <div className="font-semibold text-foreground">Choose Import Mode</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                { id: "create_new" as const, label: "Create New Resume", desc: "Start fresh with imported content" },
                { id: "merge_selected" as const, label: "Merge Into Current", desc: "Append non-duplicate entries" },
                { id: "replace_confirmed" as const, label: "Replace Current", desc: "Overwrite current draft after review" },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMode(m.id)}
                  className={`rounded-lg border p-2.5 text-left transition-colors ${
                    selectedMode === m.id ? "border-primary bg-primary/10" : "border-border hover:bg-muted/30"
                  }`}
                >
                  <div className="font-medium text-foreground">{m.label}</div>
                  <div className="text-[11px] text-muted-foreground">{m.desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter className="flex flex-col sm:flex-row gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onCancel}>
            <X className="h-3.5 w-3.5 mr-1" /> Cancel (Keep Current)
          </Button>
          <Button
            type="button"
            onClick={() =>
              onApply(selectedMode, restoredIds, {
                name: effectiveName.trim(),
                title: effectiveTitle.trim(),
              })
            }
            data-testid="import-review-apply-btn"
          >
            <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Apply Import
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SummaryStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border bg-muted/20 p-2.5">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="text-base font-semibold text-foreground">{value}</div>
    </div>
  );
}
