import { LazyTemplateMiniPreview } from "@/components/builder/LazyTemplateMiniPreview";
import React, { useMemo, useState } from "react";
import { Check, Search, Eye } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TemplateMiniPreview, TEMPLATES, TemplateId } from "@/lib/resumeTemplates";
import {
  TEMPLATE_REGISTRY_BY_ID,
  TEMPLATE_CATEGORY_LABELS,
  recommendTemplatesV2,
  type TemplateCategoryId,
  type CareerLevel,
} from "@/lib/templates/templateRegistryV2";

interface TemplateSwitcherModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentTemplate: TemplateId;
  onSelectTemplate: (id: TemplateId) => void;
}

const FILTER_CATEGORIES: Array<{ id: "all" | TemplateCategoryId; label: string }> = [
  { id: "all", label: "All" },
  { id: "ats-focused", label: "Single-Column" },
  { id: "campus-placement", label: "Campus Placement" },
  { id: "fresh-graduate", label: "Fresher" },
  { id: "finance-consulting", label: "Finance & Consulting" },
  { id: "technology", label: "Technology" },
  { id: "executive", label: "Executive" },
  { id: "academic-research", label: "Academic CV" },
  { id: "modern-professional", label: "Modern" },
];

export function TemplateSwitcherModal({
  open,
  onOpenChange,
  currentTemplate,
  onSelectTemplate,
}: TemplateSwitcherModalProps) {
  const [selected, setSelected] = useState<TemplateId>(currentTemplate);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"all" | TemplateCategoryId>("all");
  const [careerLevel, setCareerLevel] = useState<"" | CareerLevel>("");
  const [singleColumnOnly, setSingleColumnOnly] = useState(false);
  const [requiresAcademicTable, setRequiresAcademicTable] = useState(false);
  const [inspectLarge, setInspectLarge] = useState(false);

  const handleApply = () => {
    onSelectTemplate(selected);
    onOpenChange(false);
  };

  const recommendedOrder = useMemo(() => {
    if (!careerLevel && !singleColumnOnly && !requiresAcademicTable && categoryFilter === "all") {
      return null;
    }
    return recommendTemplatesV2({
      careerLevel: careerLevel || undefined,
      category: categoryFilter === "all" ? undefined : categoryFilter,
      singleColumnOnly,
      requiresAcademicTable,
    });
  }, [careerLevel, singleColumnOnly, requiresAcademicTable, categoryFilter]);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const baseList = recommendedOrder
      ? recommendedOrder.map((r) => TEMPLATES.find((t) => t.id === r.template.id)!).filter(Boolean)
      : TEMPLATES;

    return baseList.filter((t) => {
      const meta = TEMPLATE_REGISTRY_BY_ID[t.id];
      if (categoryFilter !== "all" && meta && !meta.categories.includes(categoryFilter)) {
        return false;
      }
      if (singleColumnOnly && meta && !meta.structuralAtsAssessment.singleColumn) {
        return false;
      }
      if (requiresAcademicTable && meta && !meta.supportsAcademicTable) {
        return false;
      }
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.desc.toLowerCase().includes(q) ||
        (t.tag || "").toLowerCase().includes(q) ||
        (meta?.recommendedUseCases.join(" ").toLowerCase().includes(q) ?? false)
      );
    });
  }, [searchQuery, categoryFilter, singleColumnOnly, requiresAcademicTable, recommendedOrder]);

  const selectedMeta = TEMPLATE_REGISTRY_BY_ID[selected];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl p-0 gap-0 overflow-hidden bg-card border border-border text-foreground rounded-xl">
        <DialogHeader className="p-5 pb-3 border-b border-border space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <DialogTitle className="text-2xl font-bold">
                Choose a template
              </DialogTitle>
              <DialogDescription className="text-[15px]">
                Your words stay the same. Only the look changes.
              </DialogDescription>
            </div>
            <div className="w-full sm:w-64 relative">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search templates"
                aria-label="Search templates"
                className="h-10 pl-8"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {FILTER_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={categoryFilter === c.id}
                onClick={() => setCategoryFilter(c.id)}
                className={`min-h-9 rounded-[8px] px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  categoryFilter === c.id
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                }`}
              >
                {c.id === "all" ? `All (${TEMPLATES.length})` : c.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-sm">
            <select
              aria-label="Filter by career level"
              value={careerLevel}
              onChange={(e) => setCareerLevel(e.target.value as "" | CareerLevel)}
              className="h-9 rounded-[8px] border border-input bg-card px-2 text-foreground"
            >
              <option value="">Any level</option>
              <option value="fresher">Fresher / Graduate</option>
              <option value="internship">Internship</option>
              <option value="mid-level">Mid-Level</option>
              <option value="senior">Senior</option>
              <option value="executive">Executive</option>
              <option value="academic">Academic / Research</option>
            </select>
            <button
              type="button"
              aria-pressed={singleColumnOnly}
              onClick={() => setSingleColumnOnly((v) => !v)}
              className={`min-h-9 rounded-[8px] border px-3 font-medium ${
                singleColumnOnly
                  ? "bg-primary/20 border-primary/40 text-primary"
                  : "bg-surface border-border text-muted-foreground"
              }`}
            >
              One column only
            </button>
            <button
              type="button"
              aria-pressed={requiresAcademicTable}
              onClick={() => setRequiresAcademicTable((v) => !v)}
              className={`min-h-9 rounded-[8px] border px-3 font-medium ${
                requiresAcademicTable
                  ? "bg-primary/20 border-primary/40 text-primary"
                  : "bg-surface border-border text-muted-foreground"
              }`}
            >
              With a marks table
            </button>
          </div>
        </DialogHeader>

        <div className="grid md:grid-cols-[1fr_280px] max-h-[58dvh] overflow-hidden">
          <div className="p-4 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-3 custom-scrollbar">
            {filteredTemplates.map((t) => {
              const isSelected = selected === t.id;
              const meta = TEMPLATE_REGISTRY_BY_ID[t.id];
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelected(t.id)}
                  className={`group relative flex flex-col rounded-xl border text-left transition-all p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    isSelected
                      ? "bg-card border-primary ring-1 ring-primary"
                      : "bg-card border-border hover:border-border-strong hover:bg-surface-hover"
                  }`}
                >
                  <div className="aspect-[1/1.3] w-full bg-white rounded-xl relative overflow-hidden flex items-start justify-center p-1 border border-border shadow-inner">
                    <LazyTemplateMiniPreview template={t.id} scale={0.21} className="pointer-events-none" />
                    {t.tag && (
                      <div className="absolute left-2 top-2 z-10 bg-mark px-1.5 py-0.5 text-xs font-semibold text-mark-foreground">
                        {t.tag}
                      </div>
                    )}
                    {isSelected && (
                      <div className="absolute top-1.5 right-1.5 z-10 bg-primary text-primary-foreground rounded-full p-1 shadow-md">
                        <Check className="h-3 w-3 stroke-[3]" />
                      </div>
                    )}
                  </div>
                  <div className="mt-2 w-full">
                    <div className="flex items-center justify-between gap-1">
                      <p className="truncate text-sm font-bold">{t.name}</p>
                      {meta?.structuralAtsAssessment.singleColumn && (
                        <span className="text-xs tabular-nums text-primary shrink-0 flex items-center gap-0.5">
                          1 column
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{t.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {selectedMeta && (
            <aside className="hidden md:flex flex-col justify-between border-l border-border bg-card p-4 overflow-y-auto text-xs space-y-3">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-foreground">{selectedMeta.name}</span>
                </div>
                <p className="text-muted-foreground leading-relaxed">{selectedMeta.desc}</p>
                <div className="bg-card border border-border rounded-xl p-2 flex justify-center">
                  <TemplateMiniPreview template={selected} scale={inspectLarge ? 0.34 : 0.26} className="pointer-events-none" />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setInspectLarge((v) => !v)}
                  className="w-full h-7 text-xs text-muted-foreground hover:text-foreground gap-1"
                >
                  <Eye className="h-3 w-3" /> {inspectLarge ? "Smaller" : "Larger"}
                </Button>
                <div className="space-y-1 text-xs">
                  <div><strong className="text-foreground">Layout:</strong> <span className="text-muted-foreground">{selectedMeta.layoutFamily}</span></div>
                  <div><strong className="text-foreground">Categories:</strong> <span className="text-muted-foreground">{selectedMeta.categories.map((c) => TEMPLATE_CATEGORY_LABELS[c]).join(", ")}</span></div>
                  <div><strong className="text-foreground">Good to know:</strong> <span className="text-muted-foreground">{selectedMeta.structuralAtsAssessment.summary}</span></div>
                </div>
              </div>
            </aside>
          )}
        </div>

        <div className="p-4 border-t border-border flex items-center justify-between gap-3 bg-card">
          <span className="text-xs text-muted-foreground">
            Showing {filteredTemplates.length} of {TEMPLATES.length} templates
          </span>
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} className="text-muted-foreground">
              Cancel
            </Button>
            <Button type="button" onClick={handleApply} className="bg-primary hover:bg-primary text-primary-foreground font-bold">
              Use this template
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
