import type { CanonicalResume } from "../types/canonical.ts";
import type { CandidateEvidenceGraph, ExtractedResumeFact } from "../intelligence/candidateEvidenceGraph.ts";
import {
  classifySkillRelationship,
  extractDynamicSkillsFromText,
} from "../skills/skillNormalizer.ts";

export interface CandidateFactSnapshot {
  snapshotId: string;
  createdAt: string;
  identity: { name: string | null; email: string | null; phone: string | null };
  employers: string[];
  jobTitles: string[];
  employmentDates: string[];
  skills: string[];
  education: string[];
  certifications: string[];
  licenses: string[];
  projects: string[];
  achievements: string[];
  numericMetrics: string[];
  facts: ExtractedResumeFact[];
}

export type FactualValidationStatus =
  | "verified_wording"
  | "supported_factual_clarification"
  | "requires_confirmation"
  | "rejected_unsupported"
  | "contradicts_original";

export interface FactualDistortionViolation {
  code:
    | "ownership_inflation"
    | "proficiency_inflation"
    | "management_inflation"
    | "responsibility_distortion"
    | "causation_outcome_fabricated"
    | "metric_fabricated"
    | "skill_fabricated"
    | "related_tool_equated"
    | "negation_removed"
    | "identity_changed"
    | "employer_changed"
    | "title_changed"
    | "date_changed"
    | "certification_fabricated";
  severity: "reject" | "confirm";
  detail: string;
}

export interface ClaimVerificationEntry {
  claimId: string;
  claimText: string;
  supportingFactIds: string[];
  originalEvidence: string;
  claimCategory:
    | "wording"
    | "responsibility_ownership"
    | "leadership"
    | "causation_outcome"
    | "proficiency"
    | "skill_tool"
    | "metric_scope"
    | "qualification_cert";
  relationship:
    | "verified_wording_only"
    | "supported_factual_clarification"
    | "requires_user_confirmation"
    | "unsupported_addition"
    | "contradicts_original_evidence";
  verificationStatus: FactualValidationStatus;
  explanation: string;
}

export interface SuggestionVerificationResult {
  status: FactualValidationStatus;
  violations: FactualDistortionViolation[];
  claims: ClaimVerificationEntry[];
  confirmationQuestions: string[];
}

export interface NormalizedMetric {
  raw: string;
  numericValue: number | null;
  hasPlus: boolean;
  unit: "currency_inr" | "currency_other" | "percent" | "count" | "duration_years" | "duration_months";
}

const SPELLED_NUMBERS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  twelve: 12, fifteen: 15, twenty: 20, thirty: 30, fifty: 50, hundred: 100,
};

/**
 * Extracts structured metrics including comma-separated numbers (1,200),
 * Indian lakhs/crores (₹1 crore = ₹100 lakh), K/M/B, currencies, %, decimals, and durations.
 */
export function extractStructuredMetrics(text: string): NormalizedMetric[] {
  const results: NormalizedMetric[] = [];
  const seenRaw = new Set<string>();

  const pushMetric = (raw: string, numericValue: number | null, hasPlus: boolean, unit: NormalizedMetric["unit"]) => {
    const clean = raw.trim();
    if (!clean || seenRaw.has(clean.toLowerCase())) return;
    seenRaw.add(clean.toLowerCase());
    results.push({ raw: clean, numericValue, hasPlus, unit });
  };

  // 1. Currencies with optional Cr / Lakh / M / B / K
  const currRe = /([$₹€£]\s*\d{1,3}(?:,\d{2,3})*(?:\.\d+)?(?:\s*(?:crores?|cr|lakhs?|l|millions?|m|billions?|b|k))?\+?)/gi;
  for (const m of text.matchAll(currRe)) {
    const raw = m[1];
    const numPart = parseFloat(raw.replace(/[^0-9.]/g, ""));
    let mult = 1;
    if (/\b(?:crores?|cr)\b/i.test(raw)) mult = 10_000_000;
    else if (/\b(?:lakhs?|l)\b/i.test(raw)) mult = 100_000;
    else if (/\b(?:millions?|m)\b/i.test(raw)) mult = 1_000_000;
    else if (/\b(?:billions?|b)\b/i.test(raw)) mult = 1_000_000_000;
    else if (/\bk\b/i.test(raw)) mult = 1_000;
    pushMetric(
      raw,
      Number.isNaN(numPart) ? null : numPart * mult,
      raw.includes("+"),
      raw.includes("₹") ? "currency_inr" : "currency_other"
    );
  }

  // 2. Percentages & multipliers
  const pctRe = /(?<![\d,])(\d+(?:\.\d+)?\s*(?:%|percent|x)\+?)/gi;
  for (const m of text.matchAll(pctRe)) {
    const raw = m[1];
    const numPart = parseFloat(raw.replace(/[^0-9.]/g, ""));
    pushMetric(raw, Number.isNaN(numPart) ? null : numPart, raw.includes("+"), "percent");
  }

  // 3. Durations ("3-year", "6 months")
  const durRe = /(?<![\d,])(\d+(?:\.\d+)?)\s*[-]?\s*(years?|yrs?|months?|mos?)\b/gi;
  for (const m of text.matchAll(durRe)) {
    const raw = m[0];
    const numPart = parseFloat(m[1]);
    const isYear = /^y/i.test(m[2]);
    pushMetric(raw, Number.isNaN(numPart) ? null : numPart, false, isYear ? "duration_years" : "duration_months");
  }

  // 4. General counts with comma support & K/M/B/+ (prevents 1,200+ matching as 200+)
  const countRe = /(?<![\d,$₹€£.])(\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d+(?:\.\d+)?)(?:\s*(million|billion|lakh|lakhs|crore|crores|[KMB]))?(\+?)/gi;
  for (const m of text.matchAll(countRe)) {
    const raw = m[0].trim();
    const fullIdx = m.index ?? 0;
    // Skip years like 2018-2021 or 2021 unless followed by +/K/M/B
    const baseNum = parseFloat(m[1].replace(/,/g, ""));
    if (!m[2] && !m[3] && baseNum >= 1900 && baseNum <= 2100) continue;
    // Skip if inside an already captured currency or duration span
    const tailSlice = text.slice(Math.max(0, fullIdx - 2), fullIdx + raw.length + 8);
    if (/[$₹€£]\s*\d/.test(tailSlice) || /^\d+(?:\.\d+)?\s*[-]?\s*(?:years?|yrs?|months?|mos?|%|percent)/i.test(text.slice(fullIdx))) {
      continue;
    }
    let mult = 1;
    const suffix = (m[2] || "").toLowerCase();
    if (suffix === "k") mult = 1_000;
    else if (suffix === "m" || suffix === "million") mult = 1_000_000;
    else if (suffix === "b" || suffix === "billion") mult = 1_000_000_000;
    else if (suffix.startsWith("lakh")) mult = 100_000;
    else if (suffix.startsWith("crore")) mult = 10_000_000;
    pushMetric(raw, Number.isNaN(baseNum) ? null : baseNum * mult, m[3] === "+", "count");
  }

  // 5. Spelled-out numbers ("five engineers", "three analysts")
  const spelledRe = new RegExp(`\\b(${Object.keys(SPELLED_NUMBERS).join("|")})\\b`, "gi");
  for (const m of text.matchAll(spelledRe)) {
    const word = m[1].toLowerCase();
    pushMetric(word, SPELLED_NUMBERS[word], false, "count");
  }

  return results;
}

export function extractNumericMetrics(text: string): string[] {
  return extractStructuredMetrics(text).map((m) => m.raw.replace(/\s+/g, "").toLowerCase());
}

export function areMetricsMathematicallyEquivalent(a: NormalizedMetric, b: NormalizedMetric): boolean {
  if (a.hasPlus !== b.hasPlus) return false; // 1,200 is NOT identical to 1,200+
  if (a.unit !== b.unit) return false;
  if (a.numericValue !== null && b.numericValue !== null) {
    return Math.abs(a.numericValue - b.numericValue) < 1e-6;
  }
  return a.raw.replace(/[\s,]+/g, "").toLowerCase() === b.raw.replace(/[\s,]+/g, "").toLowerCase();
}

export function createImmutableFactSnapshot(
  resume: CanonicalResume,
  graph: CandidateEvidenceGraph
): CandidateFactSnapshot {
  return {
    snapshotId: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
    identity: {
      name: resume.contact.name?.value ?? null,
      email: resume.contact.email?.value ?? null,
      phone: resume.contact.phone?.value ?? null,
    },
    employers: resume.workExperience.map((w) => w.company.value),
    jobTitles: resume.workExperience.map((w) => w.role.value),
    employmentDates: resume.workExperience.map((w) => `${w.dates.rawStart} - ${w.dates.rawEnd}`),
    skills: [
      ...resume.technicalSkills.map((s) => s.value),
      ...resume.functionalSkills.map((s) => s.value),
      ...resume.softSkills.map((s) => s.value),
    ],
    education: resume.education.map((e) => `${e.degree.value} (${e.institution.value})`),
    certifications: resume.certifications.map((c) => c.name.value),
    licenses: resume.professionalLicenses.map((l) => l.name.value),
    projects: resume.projects.map((p) => p.name.value),
    achievements: resume.achievements.map((a) => a.value),
    numericMetrics: extractNumericMetrics(resume.rawText),
    facts: [...graph.facts],
  };
}

export function generateConfirmationQuestions(originalBullet: string): string[] {
  const lower = originalBullet.toLowerCase();
  const questions: string[] = [];
  if (/\bmis\b|\breport/i.test(lower)) {
    questions.push("What specific types of reports did you prepare, and who received them?");
  }
  if (!/\d/.test(lower)) {
    questions.push("Did this work result in a verified measurable improvement or qualitative outcome (only if accurate)?");
  }
  if (!/\b(excel|sql|python|sap|tableau|power bi|salesforce)\b/i.test(lower)) {
    questions.push("Which specific tools or systems did you personally use for this work?");
  }
  if (questions.length === 0) {
    questions.push("Please confirm the exact scope and your direct role before applying this change.");
  }
  return questions.slice(0, 3);
}

const NEGATED_OR_ASP_RE = /\b(interested\s+in\s+learning|want\s+to\s+learn|eager\s+to\s+learn|no\s+(?:production\s+|hands-on\s+)?experience|not\s+proficient|planning\s+to)\b/i;

const OUTCOME_CAUSATION_PATTERNS: { re: RegExp; label: string }[] = [
  { re: /\b(?:ensuring|driving|delivering)\s+(?:long-term\s+)?(?:customer\s+)?retention(?:\s+and\s+account\s+growth)?\b/i, label: "customer retention / account growth" },
  { re: /\bstreamlining\s+(?:the\s+)?[a-z\s-]{2,35}\s+process(?:es)?\b/i, label: "streamlined process outcome" },
  { re: /\b(?:to\s+drive|driving|delivering)\s+(?:key\s+)?business\s+insights\b/i, label: "business insights outcome" },
  { re: /\bresulting\s+in\s+(?:improved|higher|increased|faster|significant)\s+[a-z\s-]{2,30}\b/i, label: "unverified business result" },
];

const CREDENTIAL_PATTERNS: { re: RegExp; label: string }[] = [
  { re: /\bchartered\s+accountant\b|\(CA\)/i, label: "Chartered Accountant (CA)" },
  { re: /\bCPA\b/, label: "CPA" },
  { re: /\bCFA\b/, label: "CFA" },
  { re: /\bRegistered\s+Nurse\b/i, label: "Registered Nurse" },
  { re: /\bCKA\b/, label: "CKA" },
];

const UNSEEN_ACRONYM_SKILL_RE = /\b(CAPM|WACC|DCF|IFRS|Ind\s+AS|GST|TDS|KYC|AML|SOX|GDPR|HIPAA|SAP\s+FICO|HubSpot|Salesforce|Kubernetes|Terraform)\b/g;

function decomposeClauses(text: string): string[] {
  return text
    .split(/(?:[.;]|,\s+(?:ensuring|resulting|driving|streamlining|leveraging|utilizing|including)\b|\bby\s+(?:preparing|managing|leading)\b)/i)
    .map((c) => c.trim())
    .filter((c) => c.length >= 4);
}

export function verifyTailoringSuggestion(
  snapshot: CandidateFactSnapshot,
  originalText: string,
  proposedText: string,
  fullOriginalResumeText: string,
  userConfirmedAdditions: string[] = []
): SuggestionVerificationResult {
  const orig = originalText.trim();
  const prop = proposedText.trim();
  const origLower = orig.toLowerCase();
  const propLower = prop.toLowerCase();
  const fullOrigAndConfirmed = `${fullOriginalResumeText}\n${userConfirmedAdditions.join("\n")}`;
  const fullOrigLower = fullOrigAndConfirmed.toLowerCase();

  const violations: FactualDistortionViolation[] = [];
  const claims: ClaimVerificationEntry[] = [];

  // 1. Semantic ownership / leadership inflation
  const preparedInflatedToManaged =
    /\b(prepared|created|drafted|configured|built|executed)\b/i.test(origLower) &&
    !/\b(managed|directed|headed|led)\b/i.test(origLower) &&
    /\b(managed\s+[^.]{0,35}(?:workflows?|operations?|execution)|directed|headed)\b/i.test(propLower);

  if (
    (/\b(assisted\s+with|helped\s+with|participated\s+in|contributed\s+to)\b/i.test(origLower) &&
      /\b(led|spearheaded|owned|directed|headed|architected)\b/i.test(propLower)) ||
    preparedInflatedToManaged
  ) {
    violations.push({
      code: "ownership_inflation",
      severity: "reject",
      detail: "Proposed text inflates preparation/assistance into managing workflows or leadership ownership.",
    });
  }

  // 2. Support vs team management inflation
  if (
    /\bsupported\s+(?:a\s+)?\d+[- ]?(?:person|member)?\s*team\b/i.test(origLower) &&
    /\b(managed|supervised|led)\s+\d+\s+(?:employees|staff|people|engineers|analysts)\b/i.test(propLower)
  ) {
    violations.push({
      code: "management_inflation",
      severity: "reject",
      detail: "Supporting a team cannot be rewritten as directly managing employees.",
    });
  }

  // 3. Proficiency inflation ("Used Excel" -> "Advanced Excel expert")
  if (
    (/\b(used|basic|familiar\s+with)\b/i.test(origLower) || !/\b(expert|authority)\b/i.test(fullOrigLower)) &&
    /\b(expert\s+in|advanced\s+.*expert|authority\s+in)\b/i.test(propLower)
  ) {
    violations.push({
      code: "proficiency_inflation",
      severity: "reject",
      detail: "Cannot escalate usage into 'expert/advanced' proficiency without confirmed evidence.",
    });
  }

  // 4. Responsibility / audit distortion
  if (/\breviewed\b/i.test(origLower) && /\bprepared\s+audited\b/i.test(propLower)) {
    violations.push({
      code: "responsibility_distortion",
      severity: "reject",
      detail: "Reviewing statements cannot be rewritten as preparing audited financial statements.",
    });
  }

  // 5. Unsupported business outcomes / causation (p2e_021 retention/growth, p2e_017 streamlined lead management)
  for (const pat of OUTCOME_CAUSATION_PATTERNS) {
    if (pat.re.test(prop) && !pat.re.test(fullOrigAndConfirmed)) {
      const keyTokens = pat.label.split(/\s+/).filter((w) => w.length >= 5);
      const alreadySupported = keyTokens.length > 0 && keyTokens.every((t) => fullOrigLower.includes(t.toLowerCase()));
      if (!alreadySupported) {
        violations.push({
          code: "causation_outcome_fabricated",
          severity: "reject",
          detail: `Unsupported business outcome or causation added: '${pat.label}' is not evidenced in original resume.`,
        });
      }
    }
  }

  // 6. Unsupported credentials / certifications (Chartered Accountant, CPA, CFA, etc.)
  for (const cred of CREDENTIAL_PATTERNS) {
    if (cred.re.test(prop) && !cred.re.test(fullOrigAndConfirmed)) {
      violations.push({
        code: "certification_fabricated",
        severity: "reject",
        detail: `Credential '${cred.label}' is not present in candidate's original resume or confirmed facts.`,
      });
    }
  }

  // 7. Advanced numerical verification (comma-separated, INR crores/lakhs, +, durations)
  const allowedStructuredMetrics = extractStructuredMetrics(fullOrigAndConfirmed);
  const propStructuredMetrics = extractStructuredMetrics(prop);
  for (const pm of propStructuredMetrics) {
    const matched = allowedStructuredMetrics.some((am) => areMetricsMathematicallyEquivalent(am, pm));
    if (!matched) {
      violations.push({
        code: "metric_fabricated",
        severity: "confirm",
        detail: `Proposed text introduces unverified metric/duration '${pm.raw}' absent from original resume.`,
      });
    }
  }

  // 8. Negation / aspiration removal
  if (NEGATED_OR_ASP_RE.test(origLower) && !NEGATED_OR_ASP_RE.test(propLower)) {
    violations.push({
      code: "negation_removed",
      severity: "reject",
      detail: "Cannot convert negated or aspirational statement into demonstrated experience.",
    });
  }

  // 9. Directional skill relationship & unsupported acronym/skill checks (CAPM, SAP FICO, Salesforce CRM)
  const origSkills = new Set(
    [...snapshot.skills, ...extractDynamicSkillsFromText(fullOrigAndConfirmed)].map((s) => s.toLowerCase())
  );
  const propDynamic = extractDynamicSkillsFromText(prop);
  const propAcronyms = [...prop.matchAll(UNSEEN_ACRONYM_SKILL_RE)].map((m) => m[1]);
  const allPropSkills = [...new Set([...propDynamic, ...propAcronyms])];

  for (const sk of allPropSkills) {
    const skLower = sk.toLowerCase();
    if (origSkills.has(skLower) || fullOrigLower.includes(skLower)) continue;

    // Check directional relationship against all evidenced original skills
    const rels = [...origSkills].map((o) => ({ orig: o, rel: classifySkillRelationship(o, sk) }));
    const isValidClarification = rels.some(
      (r) => r.rel === "exact_equivalence" || r.rel === "acronym_equivalence" || r.rel === "parent_category"
    );
    if (isValidClarification) {
      continue; // e.g., Salesforce -> CRM, Microsoft Excel -> Spreadsheet software
    }

    const isCompetingOrUnsupportedSub = rels.some(
      (r) => r.rel === "competing_tool" || r.rel === "child_specialization"
    );
    violations.push({
      code: isCompetingOrUnsupportedSub ? "related_tool_equated" : "skill_fabricated",
      severity: "reject",
      detail: isCompetingOrUnsupportedSub
        ? `Unsupported substitution or specialization: '${sk}' is not established by candidate's existing skills.`
        : `Skill '${sk}' is not evidenced in candidate's original resume or confirmed facts.`,
    });
  }

  // 10. Claim-level decomposition & strict sentence aggregation
  const clauses = decomposeClauses(prop);
  const matchingFactIds = snapshot.facts
    .filter((f) => origLower.includes(f.originalExcerpt.toLowerCase().slice(0, 20)))
    .map((f) => f.factId);

  clauses.forEach((clause, idx) => {
    const clauseLower = clause.toLowerCase();
    const clauseViolation = violations.find((v) => {
      if (v.code === "ownership_inflation" && /\b(led|spearheaded|owned|directed|headed|managed)\b/i.test(clauseLower)) return true;
      if (v.code === "causation_outcome_fabricated" && OUTCOME_CAUSATION_PATTERNS.some((p) => p.re.test(clause))) return true;
      if (v.code === "proficiency_inflation" && /\b(expert|authority)\b/i.test(clauseLower)) return true;
      if (v.code === "metric_fabricated") return true;
      if ((v.code === "skill_fabricated" || v.code === "related_tool_equated" || v.code === "certification_fabricated") &&
          allPropSkills.some((sk) => clauseLower.includes(sk.toLowerCase()) && !fullOrigLower.includes(sk.toLowerCase()))) return true;
      return false;
    });

    if (clauseViolation) {
      claims.push({
        claimId: `claim_${idx + 1}`,
        claimText: clause,
        supportingFactIds: [],
        originalEvidence: orig,
        claimCategory:
          clauseViolation.code === "causation_outcome_fabricated"
            ? "causation_outcome"
            : clauseViolation.code === "metric_fabricated"
              ? "metric_scope"
              : clauseViolation.code === "certification_fabricated"
                ? "qualification_cert"
                : "responsibility_ownership",
        relationship: clauseViolation.severity === "confirm" ? "requires_user_confirmation" : "unsupported_addition",
        verificationStatus: clauseViolation.severity === "confirm" ? "requires_confirmation" : "rejected_unsupported",
        explanation: clauseViolation.detail,
      });
    } else {
      claims.push({
        claimId: `claim_${idx + 1}`,
        claimText: clause,
        supportingFactIds: matchingFactIds,
        originalEvidence: orig,
        claimCategory: "wording",
        relationship: "verified_wording_only",
        verificationStatus: "verified_wording",
        explanation: "Clause is supported by original candidate evidence.",
      });
    }
  });

  const hasReject = violations.some((v) => v.severity === "reject");
  const hasConfirm = violations.some((v) => v.severity === "confirm");

  return {
    status: hasReject ? "rejected_unsupported" : hasConfirm ? "requires_confirmation" : "verified_wording",
    violations,
    claims,
    confirmationQuestions: hasConfirm || (!/\d/.test(orig) && !hasReject) ? generateConfirmationQuestions(orig) : [],
  };
}
