/**
 * Contextual Claim Classifier (P3E)
 * Classifies clauses by subject, predicate, object, modality, negation,
 * temporal context, and target evidence source BEFORE factual verification.
 */

export type ContextualClaimType =
  | "candidate_factual"
  | "candidate_qualification"
  | "candidate_employment_history"
  | "candidate_preference"
  | "candidate_intention"
  | "career_aspiration"
  | "employer_requirement"
  | "target_job_title"
  | "company_factual"
  | "jd_reference"
  | "hypothetical_example"
  | "conceptual_explanation"
  | "interview_question"
  | "greeting_or_closing";

export type ClaimEvidenceSourceType =
  | "candidate_resume"
  | "job_description"
  | "company_research"
  | "user_preference"
  | "none_required";

export interface ClassifiedClaim {
  sentence: string;
  subject: "candidate" | "employer" | "company" | "role" | "general";
  predicate: string;
  object: string;
  relevantEntity?: string;
  temporalContext: "past" | "present" | "future" | "hypothetical" | "unspecified";
  modality: "asserted" | "intended" | "aspirational" | "required" | "interrogative" | "conditional";
  negated: boolean;
  claimType: ContextualClaimType;
  sourceEvidenceType: ClaimEvidenceSourceType;
  requiresFactualVerification: boolean;
}

const GREETING_OR_CLOSING_RE =
  /^(?:dear\s+[\w\s./-]+,?|sincerely,?|regards,?|thank you for considering[\s\S]*|i welcome the opportunity[\s\S]*)$/i;

const APPLICATION_INTENT_RE =
  /\b(?:i am writing to apply|i am applying|to express my interest|applying for the|applying for an?|for the)\b/i;

const ASPIRATION_RE =
  /\b(?:i would like to learn|i hope to learn|i aim to build|looking to transition|eager to learn|aspiring to)\b/i;

const PREFERENCE_RE =
  /\b(?:i prefer|i am interested in|my career goal|my objective is|seeking a role)\b/i;

const EMPLOYER_REQ_RE =
  /\b(?:the job requires|the role requires|the position requires|required:|responsibilities include|must have)\b/i;

const COMPANY_FACT_RE =
  /\b(?:the company uses|your organization|your team|at\s+[A-Z][\w&\s]+,\s+(?:your|the)|revenue|headquartered|founded)\b/i;

const HYPOTHETICAL_RE = /^(?:for example|suppose|if\s+you|hypothetically|imagine)\b/i;
const CONCEPTUAL_RE = /\b(?:is defined as|in general,|conceptually|standard practice is)\b/i;

export function splitIntoClaimSentences(text: string): string[] {
  return (text || "")
    .split(/(?<=[.!?])\s+|\r?\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export function classifyContextualClaims(
  text: string,
  options?: { targetJobTitle?: string; targetCompany?: string }
): ClassifiedClaim[] {
  const sentences = splitIntoClaimSentences(text);
  const targetTitleLower = (options?.targetJobTitle || "").trim().toLowerCase();
  const targetCompanyLower = (options?.targetCompany || "").trim().toLowerCase();

  return sentences.map((sentence) => {
    const lower = sentence.toLowerCase();
    const negated = /\b(?:not|never|no|without|neither|nor|haven't|didn't|don't)\b/i.test(lower);

    if (GREETING_OR_CLOSING_RE.test(sentence)) {
      return {
        sentence,
        subject: "candidate",
        predicate: "greeting_or_closing",
        object: sentence,
        relevantEntity: options?.targetCompany,
        temporalContext: "present",
        modality: "asserted",
        negated,
        claimType: "greeting_or_closing",
        sourceEvidenceType: "none_required",
        requiresFactualVerification: false,
      };
    }

    if (sentence.endsWith("?")) {
      return {
        sentence,
        subject: "general",
        predicate: "question",
        object: sentence,
        temporalContext: "unspecified",
        modality: "interrogative",
        negated,
        claimType: "interview_question",
        sourceEvidenceType: "none_required",
        requiresFactualVerification: false,
      };
    }

    if (HYPOTHETICAL_RE.test(lower)) {
      return {
        sentence,
        subject: "general",
        predicate: "hypothetical",
        object: sentence,
        temporalContext: "hypothetical",
        modality: "conditional",
        negated,
        claimType: "hypothetical_example",
        sourceEvidenceType: "none_required",
        requiresFactualVerification: false,
      };
    }

    if (CONCEPTUAL_RE.test(lower)) {
      return {
        sentence,
        subject: "general",
        predicate: "explains",
        object: sentence,
        temporalContext: "unspecified",
        modality: "asserted",
        negated,
        claimType: "conceptual_explanation",
        sourceEvidenceType: "none_required",
        requiresFactualVerification: false,
      };
    }

    if (ASPIRATION_RE.test(lower)) {
      return {
        sentence,
        subject: "candidate",
        predicate: "aspires_to",
        object: sentence,
        temporalContext: "future",
        modality: "aspirational",
        negated,
        claimType: "career_aspiration",
        sourceEvidenceType: "user_preference",
        requiresFactualVerification: false,
      };
    }

    if (EMPLOYER_REQ_RE.test(lower)) {
      return {
        sentence,
        subject: "employer",
        predicate: "requires",
        object: sentence,
        relevantEntity: options?.targetJobTitle,
        temporalContext: "present",
        modality: "required",
        negated,
        claimType: "employer_requirement",
        sourceEvidenceType: "job_description",
        requiresFactualVerification: true,
      };
    }

    // Application intent referencing target job title/company (must NOT require prior employment in target role)
    if (
      APPLICATION_INTENT_RE.test(lower) ||
      (targetTitleLower &&
        lower.includes(targetTitleLower) &&
        /\b(?:apply|applying|role|position|opportunity|aligns with|fit for)\b/i.test(lower) &&
        !/\b(?:i worked as|my role as|years as|years of experience as)\b/i.test(lower))
    ) {
      return {
        sentence,
        subject: "candidate",
        predicate: "applying_for",
        object: options?.targetJobTitle || sentence,
        relevantEntity: options?.targetCompany,
        temporalContext: "future",
        modality: "intended",
        negated,
        claimType: "candidate_intention",
        sourceEvidenceType: "none_required",
        requiresFactualVerification: false,
      };
    }

    if (PREFERENCE_RE.test(lower)) {
      return {
        sentence,
        subject: "candidate",
        predicate: "prefers",
        object: sentence,
        temporalContext: "present",
        modality: "intended",
        negated,
        claimType: "candidate_preference",
        sourceEvidenceType: "user_preference",
        requiresFactualVerification: false,
      };
    }

    if (
      COMPANY_FACT_RE.test(lower) ||
      (targetCompanyLower &&
        lower.includes(targetCompanyLower) &&
        !/\b(?:i worked at|employed at|my time at)\b/i.test(lower))
    ) {
      return {
        sentence,
        subject: "company",
        predicate: "operates_or_uses",
        object: sentence,
        relevantEntity: options?.targetCompany,
        temporalContext: "present",
        modality: "asserted",
        negated,
        claimType: "company_factual",
        sourceEvidenceType: "company_research",
        requiresFactualVerification: true,
      };
    }

    const isQual = /\b(?:degree|b\.com|b\.tech|mba|ca\b|cpa|cfa|certified|certification|graduated|university)\b/i.test(lower);
    const isHistory = /\b(?:worked|at\s+[A-Z]|years\s+(?:of|in)|from\s+\d{4}|since\s+\d{4}|mar\s+\d{4}|jan\s+\d{4})\b/i.test(lower);

    return {
      sentence,
      subject: "candidate",
      predicate: isQual ? "holds_qualification" : isHistory ? "performed_work" : "demonstrated",
      object: sentence,
      temporalContext: isHistory ? "past" : "present",
      modality: "asserted",
      negated,
      claimType: isQual
        ? "candidate_qualification"
        : isHistory
        ? "candidate_employment_history"
        : "candidate_factual",
      sourceEvidenceType: "candidate_resume",
      requiresFactualVerification: true,
    };
  });
}
