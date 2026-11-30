import { useMemo, useState } from "react";
import { Search, ArrowUpDown, ChevronDown, ChevronUp, FileText, MapPin } from "lucide-react";
import type { AtsEngineV2Result, RequirementMatch } from "@/lib/ats-engine-v2";
import { Input } from "@/components/ui/input";
import { MATCH_CLASSIFICATION_META } from "./types";

type FilterKey =
  | "all"
  | "matched"
  | "missing"
  | "partial"
  | "mandatory"
  | "preferred"
  | "transferable"
  | "uncertain";

type SortKey = "priority" | "contribution" | "name";

const FILTER_OPTIONS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "matched", label: "Matched" },
  { key: "missing", label: "Missing" },
  { key: "partial", label: "Partial" },
  { key: "mandatory", label: "Mandatory" },
  { key: "preferred", label: "Preferred" },
  { key: "transferable", label: "Transferable" },
  { key: "uncertain", label: "Uncertain" },
];

function highlightExcerptInText(rawText: string, excerpt: string): React.ReactNode {
  if (!excerpt || excerpt.length < 4) return rawText;
  const idx = rawText.toLowerCase().indexOf(excerpt.toLowerCase());
  if (idx === -1) return rawText;
  const start = Math.max(0, idx - 120);
  const end = Math.min(rawText.length, idx + excerpt.length + 120);
  const prefix = start > 0 ? "…" : "";
  const suffix = end < rawText.length ? "…" : "";
  const before = rawText.slice(start, idx);
  const match = rawText.slice(idx, idx + excerpt.length);
  const after = rawText.slice(idx + excerpt.length, end);

  return (
    <span>
      {prefix}
      {before}
      <mark className="bg-emerald-500/25 text-foreground px-1 rounded font-medium">{match}</mark>
      {after}
      {suffix}
    </span>
  );
}

export function SkillIntelligencePanel({
  result,
  selectedMatchId,
  onSelectMatch,
}: {
  result: AtsEngineV2Result;
  selectedMatchId: string | null;
  onSelectMatch: (matchId: string | null) => void;
}) {
  const [filter, setFilter] = useState<FilterKey>("all");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("priority");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = result.requirementMatches.filter((m) => {
      if (q) {
        const hay = `${m.requirement.originalText} ${m.explanation} ${m.resumeEvidence.map((e) => e.text).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      switch (filter) {
        case "matched":
          return ["direct_match", "equivalent_match", "contextually_supported"].includes(m.classification);
        case "missing":
          return m.classification === "missing_evidence";
        case "partial":
          return m.classification === "partially_matched" || m.classification === "mentioned_without_evidence";
        case "mandatory":
          return m.requirement.priority === "mandatory";
        case "preferred":
          return m.requirement.priority !== "mandatory";
        case "transferable":
          return m.classification === "transferable_related";
        case "uncertain":
          return m.classification === "uncertain";
        default:
          return true;
      }
    });

    return [...list].sort((a, b) => {
      if (sortBy === "contribution") return b.scoreContribution - a.scoreContribution;
      if (sortBy === "name") return a.requirement.originalText.localeCompare(b.requirement.originalText);
      const pWeight = (p: string) => (p === "mandatory" ? 2 : 1);
      return pWeight(b.requirement.priority) - pWeight(a.requirement.priority);
    });
  }, [result.requirementMatches, filter, search, sortBy]);

  const activeMatch: RequirementMatch | null =
    result.requirementMatches.find((m) => m.requirementId === selectedMatchId) ?? filtered[0] ?? null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5" data-testid="skill-intelligence-panel">
      {/* Left: Filters, Search & Requirement List */}
      <div className="lg:col-span-7 space-y-4">
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search skills, requirements, or resume evidence..."
                className="pl-9 h-9 text-xs"
                aria-label="Search skill intelligence"
              />
            </div>
            <button
              type="button"
              onClick={() => setSortBy((s) => (s === "priority" ? "contribution" : s === "contribution" ? "name" : "priority"))}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-md border border-border bg-background text-xs font-medium hover:bg-muted/50"
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
              Sort: {sortBy === "priority" ? "Priority" : sortBy === "contribution" ? "Score" : "Name"}
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Skill classification filters">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setFilter(opt.key)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                  filter === opt.key
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-muted-foreground border-border hover:text-foreground"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-xs text-muted-foreground">
              No requirements match the current filter.
            </div>
          ) : (
            filtered.map((m) => {
              const cMeta = MATCH_CLASSIFICATION_META[m.classification] || MATCH_CLASSIFICATION_META.uncertain;
              const isSelected = activeMatch?.requirementId === m.requirementId;
              return (
                <div
                  key={m.requirementId}
                  className={`rounded-xl border bg-card transition-colors ${
                    isSelected ? "border-primary ring-1 ring-primary/30" : "border-border hover:border-border/80"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectMatch(isSelected ? null : m.requirementId)}
                    className="w-full p-3.5 text-left flex items-start justify-between gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl"
                    aria-expanded={isSelected}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-foreground">{m.requirement.originalText}</span>
                        <span className={`text-[10px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded ${
                          m.requirement.priority === "mandatory"
                            ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                            : "bg-muted text-muted-foreground"
                        }`}>
                          {m.requirement.priority}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2">{m.explanation}</p>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className={`text-[11px] font-medium px-2 py-0.5 rounded border ${cMeta.badgeClass}`}>
                        {cMeta.label}
                      </span>
                      <span className="text-[11px] font-mono text-muted-foreground">
                        {m.scoreContribution.toFixed(1)} / {m.maxContribution} pts · {Math.round(m.confidence * 100)}%
                      </span>
                      {isSelected ? <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />}
                    </div>
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right: Resume Evidence Highlighting Inspector */}
      <div className="lg:col-span-5">
        <div className="rounded-xl border border-border bg-card p-5 sticky top-20 space-y-4" data-testid="evidence-inspector">
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <FileText className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-foreground">Resume Evidence Inspector</h3>
          </div>

          {!activeMatch ? (
            <p className="text-xs text-muted-foreground py-6 text-center">
              Select a requirement or skill on the left to inspect its JD wording and supporting resume evidence.
            </p>
          ) : (
            <div className="space-y-4 text-xs">
              <div>
                <div className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground mb-1">
                  Original JD Requirement ({activeMatch.requirement.category.replace(/_/g, " ")})
                </div>
                <div className="rounded-lg border border-border bg-background/60 p-3 text-foreground font-medium">
                  {activeMatch.requirement.originalText}
                </div>
                {activeMatch.requirement.alternatives.length > 0 && (
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Logical alternatives accepted: {activeMatch.requirement.alternatives.join(" OR ")}
                  </p>
                )}
              </div>

              <div>
                <div className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground mb-1">
                  Match Assessment
                </div>
                <div className="flex items-center gap-2 flex-wrap mb-1.5">
                  <span className={`text-[11px] font-medium px-2 py-0.5 rounded border ${(MATCH_CLASSIFICATION_META[activeMatch.classification] || MATCH_CLASSIFICATION_META.uncertain).badgeClass}`}>
                    {(MATCH_CLASSIFICATION_META[activeMatch.classification] || MATCH_CLASSIFICATION_META.uncertain).label}
                  </span>
                  <span className="text-[11px] font-mono text-muted-foreground">
                    {Math.round(activeMatch.confidence * 100)}% confidence
                  </span>
                </div>
                <p className="text-muted-foreground leading-relaxed">{activeMatch.explanation}</p>
              </div>

              <div>
                <div className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground mb-1.5">
                  Supporting Resume Evidence
                </div>
                {activeMatch.resumeEvidence.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border p-3 text-muted-foreground">
                    No direct or contextual evidence was found in the parsed resume text.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {activeMatch.resumeEvidence
                      .filter(
                        (ev, i, arr) =>
                          arr.findIndex(
                            (x) => x.sourceSection === ev.sourceSection && x.text === ev.text
                          ) === i
                      )
                      .map((ev, idx) => (
                      <div key={idx} className="rounded-lg border border-border bg-background/60 p-3 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                          <span className="inline-flex items-center gap-1 font-medium text-foreground">
                            <MapPin className="h-3 w-3 text-primary" />
                            Section: {ev.sourceSection}
                          </span>
                          <span className="font-mono">{ev.matchLayer.replace(/_/g, " ")}</span>
                        </div>
                        <div className="text-foreground/90 leading-relaxed whitespace-pre-wrap">
                          {highlightExcerptInText(result.canonicalResume.rawText, ev.text)}
                        </div>
                        {result.canonicalResume.metadata.pageCount && (
                          <div className="text-[10px] text-muted-foreground">
                            Document pages: {result.canonicalResume.metadata.pageCount} (line/page coordinates shown only when extracted)
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
