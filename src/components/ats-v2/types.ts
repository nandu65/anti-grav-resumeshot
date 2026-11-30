import type { AtsEngineV2Result } from "@/lib/ats-engine-v2";

export type DashboardTabKey =
  | "overview"
  | "job-match"
  | "skills"
  | "experience"
  | "qualifications"
  | "ats-readiness"
  | "writing-quality"
  | "recommendations";

export type AnalysisStatus =
  | "idle"
  | "uploading"
  | "parsing"
  | "analyzing"
  | "ai_enriching"
  | "success"
  | "partial"
  | "invalid_document"
  | "unreadable_document"
  | "api_error"
  | "network_error"
  | "ai_timeout"
  | "auth_error"
  | "quota_exhausted"
  | "feature_disabled";

export interface V2AnalysisState {
  status: AnalysisStatus;
  result: AtsEngineV2Result | null;
  errorMessage: string | null;
  statusDetail: string | null;
  lastRequestKey: string | null;
}

export const MATCH_CLASSIFICATION_META: Record<
  string,
  { label: string; badgeClass: string; description: string }
> = {
  direct_match: {
    label: "Direct Match",
    badgeClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
    description: "Explicitly evidenced in experience or project bullets.",
  },
  equivalent_match: {
    label: "Equivalent Match",
    badgeClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
    description: "Matched via validated synonym or acronym equivalence.",
  },
  contextually_supported: {
    label: "Contextually Supported",
    badgeClass: "bg-teal-500/15 text-teal-600 dark:text-teal-400 border-teal-500/30",
    description: "Supported by aligned responsibilities and domain context.",
  },
  transferable_related: {
    label: "Transferable / Related",
    badgeClass: "bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30",
    description: "Related competency, but not an exact equivalent.",
  },
  partially_matched: {
    label: "Partially Matched",
    badgeClass: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
    description: "Only part of a multi-part requirement is evidenced.",
  },
  mentioned_without_evidence: {
    label: "Mentioned Only",
    badgeClass: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
    description: "Listed in skills/summary without supporting experience bullets.",
  },
  missing_evidence: {
    label: "Missing Evidence",
    badgeClass: "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30",
    description: "No supporting evidence found in the resume.",
  },
  uncertain: {
    label: "Uncertain",
    badgeClass: "bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border-zinc-500/30",
    description: "Ambiguous evidence; requires user confirmation.",
  },
  not_applicable: {
    label: "Not Applicable",
    badgeClass: "bg-zinc-500/10 text-zinc-500 border-zinc-500/20",
    description: "Requirement does not apply to this analysis.",
  },
};
