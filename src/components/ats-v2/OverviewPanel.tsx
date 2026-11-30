import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Info,
  ShieldAlert,
} from "lucide-react";
import type { AtsEngineV2Result, RequirementMatch } from "@/lib/ats-engine-v2";
import { MATCH_CLASSIFICATION_META } from "./types";

const ELIGIBILITY_META: Record<
  AtsEngineV2Result["mandatoryEligibilityStatus"],
  { title: string; badge: string; toneClass: string; summary: string; icon: React.ReactNode }
> = {
  eligible: {
    title: "Mandatory Requirements Evidenced",
    badge: "Eligible",
    toneClass: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    summary: "All identified mandatory qualifications have supporting evidence in your resume.",
    icon: <CheckCircle2 className="h-4 w-4 shrink-0" />,
  },
  missing_mandatory: {
    title: "Missing Mandatory Requirement Evidence",
    badge: "Action Needed",
    toneClass: "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300",
    summary: "One or more mandatory JD requirements lack supporting evidence in your resume. Missing evidence does not necessarily mean you lack the qualification — confirm whether it was omitted.",
    icon: <ShieldAlert className="h-4 w-4 shrink-0" />,
  },
  unconfirmed: {
    title: "Eligibility Requires User Confirmation",
    badge: "Unconfirmed",
    toneClass: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    summary: "Explicit eligibility conditions (e.g., work authorization or ambiguous mandatory items) are not explicitly confirmed in the resume text.",
    icon: <HelpCircle className="h-4 w-4 shrink-0" />,
  },
  not_applicable: {
    title: "Mandatory Eligibility Not Applicable",
    badge: "Not Applicable",
    toneClass: "border-border bg-muted/40 text-muted-foreground",
    summary: "No explicit mandatory eligibility criteria were identified, or the document could not be evaluated.",
    icon: <Info className="h-4 w-4 shrink-0" />,
  },
};

export function MandatoryEligibilityPanel({ result }: { result: AtsEngineV2Result }) {
  const meta = ELIGIBILITY_META[result.mandatoryEligibilityStatus];
  const mandatoryItems = result.requirementMatches.filter(
    (m) => m.requirement.priority === "mandatory"
  );

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-4" data-testid="mandatory-eligibility-panel">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-semibold text-foreground">Mandatory Eligibility Status</h3>
            <span className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-full border ${meta.toneClass}`}>
              {meta.icon}
              {meta.badge}
            </span>
          </div>
          <p className="text-xs text-muted-foreground max-w-3xl">{meta.summary}</p>
        </div>
      </div>

      {mandatoryItems.length > 0 && (
        <div className="divide-y divide-border rounded-lg border border-border overflow-hidden">
          {mandatoryItems.map((m) => {
            const cMeta = MATCH_CLASSIFICATION_META[m.classification] || MATCH_CLASSIFICATION_META.uncertain;
            const needsConfirm =
              m.classification === "missing_evidence" ||
              m.classification === "uncertain" ||
              m.classification === "mentioned_without_evidence";
            return (
              <div key={m.requirementId} className="p-3 bg-background/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="space-y-0.5">
                  <div className="font-medium text-foreground">{m.requirement.originalText}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {m.resumeEvidence.length > 0
                      ? `Evidence (${m.resumeEvidence[0].sourceSection}): "${m.resumeEvidence[0].text}"`
                      : m.explanation}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {needsConfirm && (
                    <span className="text-[11px] px-2 py-0.5 rounded border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300">
                      Confirm with candidate
                    </span>
                  )}
                  <span className={`text-[11px] font-medium px-2 py-0.5 rounded border ${cMeta.badgeClass}`}>
                    {cMeta.label}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="text-[11px] text-muted-foreground">
        ResumeShot provides automated qualification mapping for your review — this is not an employer hiring decision.
      </p>
    </div>
  );
}

export function RequirementCoveragePanel({
  result,
  onSelectRequirement,
}: {
  result: AtsEngineV2Result;
  onSelectRequirement?: (match: RequirementMatch) => void;
}) {
  const [openKey, setOpenKey] = useState<string | null>("mandatory_requirements");
  const scoreA = result.scores.jobCompatibility;

  if (!scoreA) {
    return (
      <div className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">
        Requirement coverage is unavailable because {result.analysisMode === "general_audit" ? "no target job description was provided" : "the document could not be parsed reliably"}.
      </div>
    );
  }

  const getMatchesForSubcomponent = (key: string): RequirementMatch[] => {
    if (key === "mandatory_requirements") return result.requirementMatches.filter((m) => m.requirement.priority === "mandatory");
    if (key === "preferred_requirements") return result.requirementMatches.filter((m) => m.requirement.priority !== "mandatory");
    if (key === "responsibility_alignment") return result.requirementMatches.filter((m) => m.requirement.category === "responsibility");
    if (key === "education_certifications") return result.requirementMatches.filter((m) => ["education", "certification", "license"].includes(m.requirement.category));
    if (key === "explicit_eligibility") return result.requirementMatches.filter((m) => m.requirement.category === "eligibility");
    return [];
  };

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-4" data-testid="requirement-coverage-panel">
      <div>
        <h3 className="text-base font-semibold text-foreground">Requirement Coverage Breakdown</h3>
        <p className="text-xs text-muted-foreground">
          Expand any applicable category to inspect underlying JD requirements and matched resume evidence.
        </p>
      </div>

      <div className="space-y-2.5">
        {scoreA.subcomponents.map((sub) => {
          const pct = sub.applicable && sub.max > 0 ? Math.round((sub.earned / sub.max) * 100) : null;
          const items = getMatchesForSubcomponent(sub.key);
          const isOpen = openKey === sub.key;

          return (
            <div key={sub.key} className="rounded-lg border border-border bg-background/40 overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenKey(isOpen ? null : sub.key)}
                className="w-full p-3.5 flex items-center justify-between gap-3 text-left hover:bg-muted/40 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-expanded={isOpen}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-foreground">{sub.label}</span>
                    {!sub.applicable && (
                      <span className="text-[11px] px-2 py-0.5 rounded bg-muted text-muted-foreground">
                        Not Applicable
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">{sub.detail}</p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {pct !== null ? (
                    <div className="text-right">
                      <div className="text-sm font-semibold font-mono text-foreground">{pct}%</div>
                      <div className="text-[11px] text-muted-foreground font-mono">
                        {sub.earned.toFixed(1)} / {sub.max.toFixed(1)} pts
                      </div>
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                  {items.length > 0 && (isOpen ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />)}
                </div>
              </button>

              {isOpen && items.length > 0 && (
                <div className="border-t border-border divide-y divide-border/70 bg-card/60">
                  {items.map((m) => {
                    const cMeta = MATCH_CLASSIFICATION_META[m.classification] || MATCH_CLASSIFICATION_META.uncertain;
                    return (
                      <div key={m.requirementId} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div className="space-y-0.5">
                          <div className="font-medium text-foreground">{m.requirement.originalText}</div>
                          <div className="text-[11px] text-muted-foreground">{m.explanation}</div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`text-[11px] px-2 py-0.5 rounded border ${cMeta.badgeClass}`}>
                            {cMeta.label}
                          </span>
                          {onSelectRequirement && (
                            <button
                              type="button"
                              onClick={() => onSelectRequirement(m)}
                              className="text-[11px] font-medium text-primary hover:underline"
                            >
                              Inspect evidence
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {result.limitations.length > 0 && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 flex items-start gap-2 text-xs text-amber-800 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-semibold">Analysis Confidence & Limitations</div>
            <ul className="list-disc pl-4 space-y-0.5">
              {result.limitations.map((lim, idx) => (
                <li key={idx}>{lim}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
