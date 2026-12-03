import React, { useMemo, useState } from "react";
import { Check, Sparkles, Search, ShieldCheck, Eye } from "lucide-react";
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
      <DialogContent className="max-w-5xl p-0 gap-0 overflow-hidden bg-[#0e1118] border border-white/[0.12] text-zinc-100 rounded-3xl shadow-2xl">
        <DialogHeader className="p-5 pb-3 border-b border-white/[0.08] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400 mb-1">
                <Sparkles className="h-3.5 w-3.5" /> {TEMPLATES.length} Professional Templates · Content Preserved
              </div>
              <DialogTitle className="text-lg sm:text-xl font-bold text-white">
                Choose a Resume Template
              </DialogTitle>
              <DialogDescription className="text-xs text-zinc-400">
                Switch layouts without losing sections, stable IDs, or custom fields.
              </DialogDescription>
            </div>
            <div className="w-full sm:w-64 relative">
              <Search className="h-3.5 w-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search templates or roles..."
                aria-label="Search templates"
                className="pl-8 h-9 bg-[#161922] border-white/10 text-xs text-zinc-100"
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
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                  categoryFilter === c.id
                    ? "bg-emerald-500 text-slate-950"
                    : "bg-[#161922] text-zinc-300 hover:text-white border border-white/10"
                }`}
              >
                {c.id === "all" ? `All (${TEMPLATES.length})` : c.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <select
              aria-label="Filter by career level"
              value={careerLevel}
              onChange={(e) => setCareerLevel(e.target.value as "" | CareerLevel)}
              className="h-7 rounded-lg bg-[#161922] border border-white/10 px-2 text-zinc-200"
            >
              <option value="">Any Career Level</option>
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
              className={`h-7 px-2.5 rounded-lg border font-medium ${
                singleColumnOnly
                  ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300"
                  : "bg-[#161922] border-white/10 text-zinc-300"
              }`}
            >
              Single-Column Structure
            </button>
            <button
              type="button"
              aria-pressed={requiresAcademicTable}
              onClick={() => setRequiresAcademicTable((v) => !v)}
              className={`h-7 px-2.5 rounded-lg border font-medium ${
                requiresAcademicTable
                  ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300"
                  : "bg-[#161922] border-white/10 text-zinc-300"
              }`}
            >
              Academic Table
            </button>
          </div>
        </DialogHeader>

        <div className="grid md:grid-cols-[1fr_280px] max-h-[58vh] overflow-hidden">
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
                  className={`group relative flex flex-col rounded-2xl border text-left transition-all p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                    isSelected
                      ? "bg-[#181d28] border-emerald-400 shadow-xl ring-2 ring-emerald-400/50"
                      : "bg-[#12151e] border-white/[0.08] hover:border-white/30 hover:bg-[#161a25]"
                  }`}
                >
                  <div className="aspect-[1/1.3] w-full bg-white rounded-xl relative overflow-hidden flex items-start justify-center p-1 border border-zinc-200 shadow-inner">
                    <TemplateMiniPreview template={t.id} scale={0.21} className="pointer-events-none" />
                    {t.tag && (
                      <div className="absolute top-1.5 left-1.5 z-10 px-1.5 py-0.5 rounded-md bg-slate-950/90 text-emerald-400 text-[9px] font-bold uppercase border border-white/10">
                        {t.tag}
                      </div>
                    )}
                    {isSelected && (
                      <div className="absolute top-1.5 right-1.5 z-10 bg-emerald-500 text-slate-950 rounded-full p-1 shadow-md">
                        <Check className="h-3 w-3 stroke-[3]" />
                      </div>
                    )}
                  </div>
                  <div className="mt-2 w-full">
                    <div className="flex items-center justify-between gap-1">
                      <p className="text-xs font-bold text-white truncate">{t.name}</p>
                      {meta?.structuralAtsAssessment.singleColumn && (
                        <span className="text-[9px] font-mono text-emerald-400 shrink-0 flex items-center gap-0.5">
                          <ShieldCheck className="h-2.5 w-2.5" /> 1-Col
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-zinc-400 line-clamp-1 mt-0.5">{t.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {selectedMeta && (
            <aside className="hidden md:flex flex-col justify-between border-l border-white/[0.08] bg-[#12151e] p-4 overflow-y-auto text-xs space-y-3">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-white">{selectedMeta.name}</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-zinc-300">
                    v{selectedMeta.version}
                  </span>
                </div>
                <p className="text-zinc-400 leading-relaxed">{selectedMeta.desc}</p>
                <div className="bg-[#0e1118] border border-white/10 rounded-xl p-2 flex justify-center">
                  <TemplateMiniPreview template={selected} scale={inspectLarge ? 0.34 : 0.26} className="pointer-events-none" />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setInspectLarge((v) => !v)}
                  className="w-full h-7 text-[11px] text-zinc-300 hover:text-white gap-1"
                >
                  <Eye className="h-3 w-3" /> {inspectLarge ? "Compact Preview" : "Larger Preview"}
                </Button>
                <div className="space-y-1 text-[11px]">
                  <div><strong className="text-zinc-200">Layout:</strong> <span className="text-zinc-400">{selectedMeta.layoutFamily}</span></div>
                  <div><strong className="text-zinc-200">Categories:</strong> <span className="text-zinc-400">{selectedMeta.categories.map((c) => TEMPLATE_CATEGORY_LABELS[c]).join(", ")}</span></div>
                  <div><strong className="text-zinc-200">Structure Note:</strong> <span className="text-zinc-400">{selectedMeta.structuralAtsAssessment.summary}</span></div>
                </div>
              </div>
            </aside>
          )}
        </div>

        <div className="p-4 border-t border-white/[0.08] flex items-center justify-between gap-3 bg-[#11141c]">
          <span className="text-xs text-zinc-400">
            Showing {filteredTemplates.length} of {TEMPLATES.length} templates
          </span>
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} className="text-zinc-300">
              Cancel
            </Button>
            <Button type="button" onClick={handleApply} className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold">
              Use Selected Template
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
