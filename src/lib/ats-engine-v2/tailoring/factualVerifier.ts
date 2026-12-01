import type { CanonicalResume } from "../types/canonical.ts";
import type { CandidateEvidenceGraph, ExtractedResumeFact } from "../intelligence/candidateEvidenceGraph.ts";
import { areRelatedButNonEquivalent, extractDynamicSkillsFromText } from "../skills/skillNormalizer.ts";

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
  | "requires_confirmation"
  | "rejected_unsupported";

export interface FactualDistortionViolation {
  code:
    | "ownership_inflation"
    | "proficiency_inflation"
    | "management_inflation"
    | "responsibility_distortion"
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

export interface SuggestionVerificationResult {
  status: FactualValidationStatus;
  violations: FactualDistortionViolation[];
  confirmationQuestions: string[];
}

export function extractNumericMetrics(text: string): string[] {
  const matches =
    text.match(/(?:[$₹€£]\s*\d+(?:\.\d+)?(?:\s*(?:Cr|Lakh|Lakhs|M|B|K))?|\d+(?:\.\d+)?\s*(?:%|x|X|\+|M\+|K\+|B\+))/g) ||
    [];
  return [...new Set(matches.map((m) => m.replace(/\s+/g, "").toLowerCase()))];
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
    questions.push("What specific types of reports did you prepare, and who used them?");
  }
  if (!/\d/.test(lower)) {
    questions.push("Can you share any verified scope, frequency, or measurable outcome (only if accurate)?");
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
  const fullOrigLower = fullOriginalResumeText.toLowerCase();
  const confirmedLower = userConfirmedAdditions.join(" ").toLowerCase();

  const violations: FactualDistortionViolation[] = [];

  // 1. Semantic ownership / leadership inflation
  if (/\b(assisted\s+with|helped\s+with|participated\s+in|contributed\s+to)\b/i.test(origLower) && /\b(led|spearheaded|owned|directed|headed|architected)\b/i.test(propLower)) {
    violations.push({
      code: "ownership_inflation",
      severity: "reject",
      detail: "Cannot upgrade 'assisted/participated' into 'led/owned/directed' without verified ownership evidence.",
    });
  }

  // 2. Support vs team management inflation
  if (/\bsupported\s+(?:a\s+)?\d+[- ]?(?:person|member)?\s*team\b/i.test(origLower) && /\b(managed|supervised|led)\s+\d+\s+(?:employees|staff|people|engineers|analysts)\b/i.test(propLower)) {
    violations.push({
      code: "management_inflation",
      severity: "reject",
      detail: "Supporting a team cannot be rewritten as directly managing employees.",
    });
  }

  // 3. Proficiency inflation ("Used Excel" -> "Advanced Excel expert")
  if (/\b(used|basic|familiar\s+with)\b/i.test(origLower) && /\b(expert|mastery|advanced\s+.*expert|authority)\b/i.test(propLower)) {
    violations.push({
      code: "proficiency_inflation",
      severity: "reject",
      detail: "Cannot escalate basic usage into 'expert/advanced' proficiency without confirmed evidence.",
    });
  }

  // 4. Responsibility / audit distortion ("Reviewed financial statements" -> "Prepared audited financial statements")
  if (/\breviewed\b/i.test(origLower) && /\bprepared\s+audited\b/i.test(propLower)) {
    violations.push({
      code: "responsibility_distortion",
      severity: "reject",
      detail: "Reviewing statements cannot be rewritten as preparing audited financial statements.",
    });
  }

  // 5. Fabricated numerical metrics not in original or confirmed facts
  const allowedMetrics = new Set([...snapshot.numericMetrics, ...extractNumericMetrics(confirmedLower)]);
  for (const m of extractNumericMetrics(prop)) {
    if (!allowedMetrics.has(m)) {
      violations.push({
        code: "metric_fabricated",
        severity: "confirm",
        detail: `Proposed text introduces unverified metric '${m}' absent from original resume.`,
      });
    }
  }

  // 6. Negation / aspiration removal
  if (NEGATED_OR_ASP_RE.test(origLower) && !NEGATED_OR_ASP_RE.test(propLower)) {
    violations.push({
      code: "negation_removed",
      severity: "reject",
      detail: "Cannot convert negated or aspirational statement into demonstrated experience.",
    });
  }

  // 7. Unsupported skills or related-but-non-equivalent tool substitution (e.g. Tally -> SAP FICO)
  const origSkills = new Set(
    [...snapshot.skills, ...extractDynamicSkillsFromText(fullOriginalResumeText), ...extractDynamicSkillsFromText(confirmedLower)].map((s) =>
      s.toLowerCase()
    )
  );
  const propSkills = extractDynamicSkillsFromText(prop);
  for (const sk of propSkills) {
    const skLower = sk.toLowerCase();
    if (!origSkills.has(skLower) && !fullOrigLower.includes(skLower) && !confirmedLower.includes(skLower)) {
      const isRelatedSub =
        [...origSkills].some((o) => areRelatedButNonEquivalent(sk, o)) ||
        (/\b(?:sap\s*fico|sap)\b/i.test(sk) && /\btally\b/i.test(fullOrigLower)) ||
        (/\b(?:aml|anti-money\s+laundering)\b/i.test(sk) && /\bgeneral\s+compliance\b/i.test(fullOrigLower));
      violations.push({
        code: isRelatedSub ? "related_tool_equated" : "skill_fabricated",
        severity: "reject",
        detail: isRelatedSub
          ? `Cannot introduce '${sk}' based solely on related tool experience.`
          : `Skill '${sk}' is not evidenced in original resume or confirmed facts.`,
      });
    }
  }

  const hasReject = violations.some((v) => v.severity === "reject");
  const hasConfirm = violations.some((v) => v.severity === "confirm");

  return {
    status: hasReject ? "rejected_unsupported" : hasConfirm ? "requires_confirmation" : "verified_wording",
    violations,
    confirmationQuestions: hasConfirm || (!/\d/.test(orig) && !hasReject) ? generateConfirmationQuestions(orig) : [],
  };
}
