/**
 * Evidence-First AI Cover Letter Engine & Claim-Level Verification (P3D)
 * Config Version: p3d-cover-letter-v1 | Prompt Version: p3d-cl-prompt-v1
 */

import type { JobApplicationContext } from "../context/jobApplicationContext.ts";
import type { CompanyIntelligenceReport } from "../company/companyResearchService.ts";
import {
  createImmutableFactSnapshot,
  verifyTailoringSuggestion,
} from "../tailoring/factualVerifier.ts";
import { classifyContextualClaims } from "../tailoring/claimClassifier.ts";
import type { ClaimVerificationEntry } from "../tailoring/factualVerifier.ts";
import { computeModelCostInr, DEFAULT_AI_MODEL_ID } from "../ai/modelConfig.ts";
import { sanitizeUntrustedText } from "../security/inputSanitizer.ts";

export const COVER_LETTER_CONFIG_VERSION = "p3d-cover-letter-v1";
export const COVER_LETTER_PROMPT_VERSION = "p3d-cl-prompt-v1";

export type CoverLetterWritingMode =
  | "professional"
  | "concise"
  | "formal"
  | "entry_level"
  | "internship"
  | "career_transition"
  | "achievement_focused"
  | "executive"
  | "referral_based";

export type CoverLetterLength = "short" | "standard" | "detailed";

export type CoverLetterCareerPersona =
  | "undergraduate"
  | "mba_student"
  | "fresh_graduate"
  | "internship"
  | "experienced"
  | "career_switcher"
  | "manager"
  | "senior_specialist"
  | "executive";

export type ParagraphVerificationStatus =
  | "verified"
  | "supported_clarification"
  | "requires_confirmation"
  | "unsupported"
  | "contradicted";

export type CoverLetterParagraphType =
  | "salutation"
  | "opening"
  | "experience_alignment"
  | "company_motivation"
  | "closing";

export interface CoverLetterParagraph {
  paragraphId: string;
  paragraphType: CoverLetterParagraphType;
  text: string;
  candidateFactRefs: string[];
  companyClaimRefs: string[];
  jobRequirementRefs: string[];
  verificationStatus: ParagraphVerificationStatus;
  candidateClaims: ClaimVerificationEntry[];
  detectedUnsupportedClaims: string[];
  confirmationRequirements: string[];
  explanation: string;
}

export interface CoverLetterPlan {
  targetCompany: string;
  targetRole: string;
  selectedCandidateStrengths: string[];
  selectedCompanyFacts: string[];
  writingMode: CoverLetterWritingMode;
  careerPersona: CoverLetterCareerPersona;
  length: CoverLetterLength;
  companyResearchUsed: boolean;
}

export interface UserMotivationInput {
  reasonForApplying?: string;
  industryInterest?: string;
  careerObjectives?: string;
  companyInterests?: string;
  professionalValues?: string;
  personalConnectionsOrReferral?: string;
  hiringManagerName?: string;
  usedCompanyProductsConfirmed?: boolean;
}

export interface CoverLetterGenerationInput {
  context: JobApplicationContext;
  companyReport?: CompanyIntelligenceReport;
  writingMode?: CoverLetterWritingMode;
  length?: CoverLetterLength;
  careerPersona?: CoverLetterCareerPersona;
  userMotivation?: UserMotivationInput;
  aiModel?: string;
}

export type CoverLetterLifecycleState =
  | "draft"
  | "partially_verified"
  | "requires_confirmation"
  | "contains_unsupported_claims"
  | "verified"
  | "user_approved"
  | "exported";

export interface CoverLetterSessionResult {
  configVersion: string;
  promptVersion: string;
  source: "ai_live" | "deterministic_fallback";
  modelUsed: string;
  plan: CoverLetterPlan;
  paragraphs: CoverLetterParagraph[];
  fullText: string;
  overallStatus: ParagraphVerificationStatus;
  lifecycleState: CoverLetterLifecycleState;
  companyResearchDisclaimer?: string;
  confirmationQuestions: string[];
  aiUsage?: {
    inputTokens: number;
    outputTokens: number;
    thinkingTokens: number;
    estimatedCostInr: number;
    latencyMs: number;
  };
}

export type CoverLetterAiAdapter = (
  input: CoverLetterGenerationInput,
  plan: CoverLetterPlan
) => Promise<{
  paragraphs: Array<{ paragraphType: CoverLetterParagraphType; text: string }>;
  modelUsed: string;
  inputTokens: number;
  outputTokens: number;
  thinkingTokens: number;
  latencyMs: number;
} | null>;

// ---------- Guardrails & Claim-Level Verification ----------

const UNSUPPORTED_ADMIRATION_PATTERNS = [
  /\b(?:long admired|admired your (?:organization|company)(?:'s)? work|followed your (?:company|organization) for years)\b/i,
  /\b(?:passionate user of|used your products for years|loyal customer)\b/i,
  /\b(?:dream company|always wanted to work at)\b/i,
];

const REFERRAL_PATTERNS = [
  /\b(?:referred by|referral from|spoke with|recommended by)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i,
  /\bmy colleague\s+([A-Z][a-z]+)\s+at\b/i,
];

const REVENUE_OR_PROFIT_PATTERN =
  /(?:(?:revenue|profit|ebitda|turnover|valuation|arr|market cap)[^.]{0,40}?(?:₹|\$|€|£|USD|INR|crore|million|billion|\d+%)|(?:₹|\$|€|£|USD|INR|crore|million|billion)\s*[\d,.]+[^.]{0,30}?(?:revenue|profit|ebitda|turnover|valuation|arr|market cap))/i;

const URL_PATTERN = /https?:\/\/[^\s)]+/gi;

export function verifyCoverLetterParagraph(
  paragraph: { paragraphId: string; paragraphType: CoverLetterParagraphType; text: string },
  input: CoverLetterGenerationInput
): CoverLetterParagraph {
  const { context, companyReport, userMotivation } = input;
  const text = (paragraph.text || "").trim();

  // Mask verified company URLs, verified company financial metrics, and verified company claim phrases before checking candidate-only claims
  let textForCandidateCheck = text;
  for (const s of companyReport?.sources || []) {
    if (s.url) textForCandidateCheck = textForCandidateCheck.split(s.url).join(" ");
  }
  for (const m of companyReport?.financialIntelligence?.metrics || []) {
    if (m.value) textForCandidateCheck = textForCandidateCheck.split(`${m.value} ${m.currency}`).join(" ");
    if (m.value) textForCandidateCheck = textForCandidateCheck.split(m.value).join(" ");
    if (m.reportingPeriod) textForCandidateCheck = textForCandidateCheck.split(m.reportingPeriod).join(" ");
    if (m.label) textForCandidateCheck = textForCandidateCheck.split(m.label).join(" ");
  }
  if (paragraph.paragraphType === "company_motivation") {
    const companyPhrases: string[] = [
      ...(companyReport?.overview?.mainBusinessActivities || []),
      ...(companyReport?.claims || [])
        .filter(
          (c) =>
            (c.evidenceStatus === "verified_authoritative" ||
              c.evidenceStatus === "supported_secondary" ||
              c.evidenceStatus === "user_provided") &&
            c.claimText
        )
        .map((c) => c.claimText),
    ];
    for (const phrase of companyPhrases) {
      const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      textForCandidateCheck = textForCandidateCheck.replace(new RegExp(escaped, "gi"), " ");
    }
  }

  // 1) Classify sentences contextually before invoking candidate-fact verification
  const classified = classifyContextualClaims(textForCandidateCheck, {
    targetJobTitle: context.targetJobTitle,
    targetCompany: context.targetCompany,
  });

  const candidateSentencesToVerify = classified
    .filter((c) => c.requiresFactualVerification && c.sourceEvidenceType === "candidate_resume")
    .map((c) => c.sentence)
    .join(" ")
    .trim();

  const snapshot = createImmutableFactSnapshot(context.canonicalResume, context.evidenceGraph);
  const candidateCheck = candidateSentencesToVerify
    ? verifyTailoringSuggestion(
        snapshot,
        context.relevantExperience.join(" ") || context.targetJobTitle,
        candidateSentencesToVerify,
        context.rawResumeText,
        context.userConfirmedInformation.map((f) => f.statement)
      )
    : { status: "verified_wording" as const, violations: [], claims: [], confirmationQuestions: [] };

  const unsupported: string[] = [];
  const confirmations: string[] = [];
  let status: ParagraphVerificationStatus = "verified";

  if (candidateCheck.status === "rejected_unsupported" || candidateCheck.status === "contradicts_original") {
    status = "unsupported";
    unsupported.push(...candidateCheck.violations.map((v) => v.detail));
  } else if (candidateCheck.status === "requires_confirmation") {
    status = "requires_confirmation";
    confirmations.push(...candidateCheck.confirmationQuestions);
  }

  // Verify employer_requirement / jd_reference sentences against JD instead of candidate resume
  const jdLower = (context.jobDescription || "").toLowerCase();
  for (const c of classified) {
    if (c.sourceEvidenceType === "job_description" && c.requiresFactualVerification && jdLower) {
      const keyTokens = c.object.toLowerCase().split(/\W+/).filter((t) => t.length > 4).slice(0, 3);
      if (keyTokens.length > 0 && !keyTokens.some((t) => jdLower.includes(t))) {
        status = "unsupported";
        unsupported.push(`Job requirement claim "${c.sentence}" is not evidenced in the target job description.`);
      }
    }
  }

  // 2) Hiring manager fabrication check
  if (paragraph.paragraphType === "salutation") {
    const namedSalutation = text.match(/^Dear\s+(?!Hiring Manager\b|Recruitment Team\b|Hiring Team\b|Sir\/Madam\b)([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/);
    if (namedSalutation) {
      const provided = (userMotivation?.hiringManagerName || "").toLowerCase();
      if (!provided || !provided.includes(namedSalutation[1].toLowerCase())) {
        status = "unsupported";
        unsupported.push(`Unverified hiring manager name "${namedSalutation[1]}". Use "Dear Hiring Manager," unless confirmed.`);
      }
    }
  }

  // 3) Referral fabrication check
  for (const pat of REFERRAL_PATTERNS) {
    const m = text.match(pat);
    if (m) {
      const refProvided = (userMotivation?.personalConnectionsOrReferral || "").trim();
      if (!refProvided || !refProvided.toLowerCase().includes(m[1].toLowerCase())) {
        status = "unsupported";
        unsupported.push(`Unverified referral or personal connection ("${m[0]}").`);
      }
    }
  }

  // 4) Unsupported personal motivation / product usage check
  for (const pat of UNSUPPORTED_ADMIRATION_PATTERNS) {
    if (pat.test(text)) {
      const userMotText = [
        userMotivation?.reasonForApplying,
        userMotivation?.companyInterests,
        userMotivation?.usedCompanyProductsConfirmed ? "used products" : "",
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!userMotText) {
        if (status !== "unsupported") status = "requires_confirmation";
        confirmations.push("Confirm genuine personal motivation or product familiarity before keeping this statement.");
      }
    }
  }

  // 5) Company claim & URL verification (strictly against companyReport.claims & sources)
  const companyClaimRefs: string[] = [];
  const verifiedCompanyClaims = (companyReport?.claims || []).filter(
    (c) => c.evidenceStatus === "verified_authoritative" || c.evidenceStatus === "supported_secondary" || c.evidenceStatus === "user_provided"
  );

  for (const c of verifiedCompanyClaims) {
    const keyTokens = c.claimText.toLowerCase().split(/\W+/).filter((t) => t.length > 4).slice(0, 4);
    if (keyTokens.some((t) => text.toLowerCase().includes(t))) {
      companyClaimRefs.push(c.claimId);
    }
  }

  // Check for fabricated financial figures in cover letter
  const finMatch = text.match(REVENUE_OR_PROFIT_PATTERN);
  if (finMatch) {
    const matchedMetric = companyReport?.financialIntelligence?.metrics?.some((m) =>
      text.includes(m.value)
    );
    if (!matchedMetric) {
      status = "unsupported";
      unsupported.push(`Unverified company financial claim ("${finMatch[0]}").`);
    }
  }

  // Check for invented URLs
  const urlsInText = (text.match(URL_PATTERN) || []).map((u) => u.replace(/[.,;!?]+$/, ""));
  for (const u of urlsInText) {
    const known = companyReport?.sources?.some((s) => s.url === u) ||
      companyReport?.identity?.resolved?.officialWebsite === u;
    if (!known) {
      status = "unsupported";
      unsupported.push(`Unverified URL "${u}" not found in retrieved company sources.`);
    }
  }

  // 6) Check for outdated company claims referenced as current
  const outdatedClaims = (companyReport?.claims || []).filter((c) => c.freshness === "outdated");
  for (const oc of outdatedClaims) {
    if (oc.claimText && text.toLowerCase().includes(oc.claimText.toLowerCase().slice(0, 20))) {
      if (status === "verified") status = "requires_confirmation";
      confirmations.push(`References an outdated company development (${oc.publicationDate || oc.eventDate || "older source"}).`);
    }
  }

  const candidateFactRefs = candidateCheck.claims
    .flatMap((c) => c.supportingFactIds)
    .filter((v, i, a) => a.indexOf(v) === i);

  const jobRequirementRefs = context.mandatoryRequirements
    .filter((req) => {
      const tokens = req.toLowerCase().split(/\W+/).filter((t) => t.length > 3);
      return tokens.some((t) => text.toLowerCase().includes(t));
    })
    .slice(0, 4);

  const explanation =
    status === "verified"
      ? "All candidate facts and company references match verified evidence."
      : status === "requires_confirmation"
      ? confirmations.join(" ") || "Requires candidate confirmation before approval."
      : unsupported.join(" ") || "Contains unverified claims that are not supported by resume or company evidence.";

  return {
    paragraphId: paragraph.paragraphId,
    paragraphType: paragraph.paragraphType,
    text,
    candidateFactRefs,
    companyClaimRefs,
    jobRequirementRefs,
    verificationStatus: status,
    candidateClaims: candidateCheck.claims,
    detectedUnsupportedClaims: unsupported,
    confirmationRequirements: confirmations,
    explanation,
  };
}

// ---------- Deterministic Fallback & Plan Builder ----------

export function buildCoverLetterPlan(input: CoverLetterGenerationInput): CoverLetterPlan {
  const companyResearchUsed =
    !!input.companyReport &&
    (input.companyReport.researchMode === "live_web_grounded" ||
      input.companyReport.researchMode === "user_provided_only");

  const verifiedFacts = (input.companyReport?.claims || [])
    .filter((c) => c.evidenceStatus === "verified_authoritative" || c.evidenceStatus === "supported_secondary")
    .map((c) => c.claimText)
    .slice(0, 3);

  return {
    targetCompany: input.context.targetCompany,
    targetRole: input.context.targetJobTitle,
    selectedCandidateStrengths: input.context.relevantExperience.slice(0, 3),
    selectedCompanyFacts: verifiedFacts,
    writingMode: input.writingMode || "professional",
    careerPersona: input.careerPersona || mapCareerLevelToPersona(input.context.careerLevel),
    length: input.length || "standard",
    companyResearchUsed,
  };
}

function mapCareerLevelToPersona(level: string): CoverLetterCareerPersona {
  if (level === "graduate" || level === "entry") return "fresh_graduate";
  if (level === "executive") return "executive";
  if (level === "senior") return "senior_specialist";
  return "experienced";
}

function generateDeterministicParagraphs(
  input: CoverLetterGenerationInput,
  plan: CoverLetterPlan
): Array<{ paragraphType: CoverLetterParagraphType; text: string }> {
  const { context, companyReport, userMotivation } = input;
  const salutation = userMotivation?.hiringManagerName?.trim()
    ? `Dear ${userMotivation.hiringManagerName.trim()},`
    : "Dear Hiring Manager,";

  const verifiedReferral =
    plan.writingMode === "referral_based" && userMotivation?.personalConnectionsOrReferral?.trim()
      ? ` Following my conversation with ${userMotivation.personalConnectionsOrReferral.trim()},`
      : "";

  const candidateRoles = [...context.canonicalResume.workExperience, ...context.canonicalResume.internshipExperience]
    .map((e) => e.role.value)
    .filter((r) => r && r !== "Unspecified Role" && r !== "Professional");
  const primaryRole = candidateRoles[0];
  const candidateSkills = [
    ...context.canonicalResume.technicalSkills,
    ...context.canonicalResume.functionalSkills,
  ]
    .map((s) => s.value)
    .filter(Boolean)
    .slice(0, 4);

  const domainPhrase =
    primaryRole
      ? `as a ${primaryRole}`
      : candidateSkills.length > 0
      ? `in ${candidateSkills.slice(0, 2).join(" and ")}`
      : context.functionalDomain !== "general"
      ? `in ${context.functionalDomain}`
      : "";

  const opening =
    plan.careerPersona === "fresh_graduate" || plan.careerPersona === "internship"
      ? `I am writing to apply for the ${context.targetJobTitle} position at ${context.targetCompany}.${verifiedReferral} My academic training and hands-on project work align with the core requirements of this role.`
      : plan.careerPersona === "career_switcher"
      ? `I am writing to express my interest in the ${context.targetJobTitle} role at ${context.targetCompany}.${verifiedReferral} While transitioning into this function, I bring transferable experience${domainPhrase ? ` ${domainPhrase}` : ""} that supports the team's objectives.`
      : `I am writing to apply for the ${context.targetJobTitle} position at ${context.targetCompany}.${verifiedReferral}${domainPhrase ? ` My background ${domainPhrase} prepares me to contribute effectively to your team.` : ""}`;

  const rawBullets = [...context.canonicalResume.workExperience, ...context.canonicalResume.internshipExperience]
    .flatMap((exp) => exp.bullets.map((b) => b.value))
    .filter(Boolean)
    .slice(0, plan.length === "short" ? 1 : 2);

  const expText =
    rawBullets.length > 0
      ? `${primaryRole ? `My experience as a ${primaryRole} includes: ` : "In my previous work, "}${rawBullets.join(". ")}.`.replace(/\.\./g, ".")
      : candidateSkills.length > 0
      ? `My documented skills include ${candidateSkills.join(", ")}. Please add specific project or work achievements if you would like to expand this section.`
      : `[Incomplete draft — please add verified work experience, projects, or skills from your background.]`;

  let companyParaText = "";
  if (plan.companyResearchUsed && companyReport?.overview?.mainBusinessActivities?.[0]) {
    companyParaText = `I am particularly interested in ${context.targetCompany}'s work in ${companyReport.overview.mainBusinessActivities[0]}.`;
  } else if (userMotivation?.reasonForApplying?.trim()) {
    companyParaText = sanitizeUntrustedText(userMotivation.reasonForApplying.trim(), 600).sanitized;
  } else if (candidateSkills.length > 0) {
    companyParaText = `This ${context.targetJobTitle} role aligns with my hands-on work with ${candidateSkills.slice(0, 3).join(", ")}.`;
  } else {
    companyParaText = `I welcome the chance to apply my experience to the ${context.targetJobTitle} responsibilities at ${context.targetCompany}.`;
  }

  const closing = `Thank you for considering my application. I welcome the opportunity to discuss how my background aligns with the ${context.targetJobTitle} role at ${context.targetCompany}.`;

  const result: Array<{ paragraphType: CoverLetterParagraphType; text: string }> = [
    { paragraphType: "salutation", text: salutation },
    { paragraphType: "opening", text: opening },
    { paragraphType: "experience_alignment", text: expText },
  ];
  if (plan.length !== "short") {
    result.push({ paragraphType: "company_motivation", text: companyParaText });
  }
  result.push({ paragraphType: "closing", text: closing });
  return result;
}

// ---------- Gemini Live Cover Letter Adapter ----------

export function createGeminiCoverLetterAdapter(options: {
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
}): CoverLetterAiAdapter {
  const model = options.model || DEFAULT_AI_MODEL_ID;
  const timeoutMs = options.timeoutMs ?? 20_000;

  return async (input, plan) => {
    if (!options.apiKey) return null;

    const startedAt = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const prompt = [
        `Write an evidence-grounded cover letter for ${plan.targetRole} at ${plan.targetCompany}.`,
        `Mode: ${plan.writingMode}, Persona: ${plan.careerPersona}, Length: ${plan.length}.`,
        `VERIFIED CANDIDATE FACTS:\n${plan.selectedCandidateStrengths.map((s) => `- ${s}`).join("\n") || "- None specified"}`,
        `VERIFIED COMPANY FACTS:\n${plan.selectedCompanyFacts.map((c) => `- ${c}`).join("\n") || "- None verified (do NOT invent company facts or news)"}`,
        input.userMotivation?.reasonForApplying ? `USER MOTIVATION: ${input.userMotivation.reasonForApplying}` : "",
        input.userMotivation?.hiringManagerName ? `HIRING MANAGER: ${input.userMotivation.hiringManagerName}` : "HIRING MANAGER: Unknown (use 'Dear Hiring Manager,')",
        `STRICT RULES:`,
        `1. Never invent metrics, employers, degrees, certifications, referrals, or hiring manager names.`,
        `2. Never claim long-term admiration or product usage unless stated in USER MOTIVATION.`,
        `3. Return STRICT JSON: { "paragraphs": [{ "paragraphType": "salutation"|"opening"|"experience_alignment"|"company_motivation"|"closing", "text": string }] }`,
      ]
        .filter(Boolean)
        .join("\n\n");

      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${options.apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: "application/json",
            },
          }),
          signal: controller.signal,
        }
      );

      if (!resp.ok) return null;
      const data = await resp.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || "").join("") || "";
      let parsed: { paragraphs?: Array<{ paragraphType: CoverLetterParagraphType; text: string }> } = {};
      try {
        parsed = JSON.parse(rawText);
      } catch {
        const m = rawText.match(/\{[\s\S]*\}/);
        if (m) parsed = JSON.parse(m[0]);
      }

      if (!Array.isArray(parsed.paragraphs) || parsed.paragraphs.length === 0) return null;
      const usage = data?.usageMetadata || {};
      return {
        paragraphs: parsed.paragraphs,
        modelUsed: model,
        inputTokens: usage.promptTokenCount ?? 0,
        outputTokens: usage.candidatesTokenCount ?? 0,
        thinkingTokens: usage.thoughtsTokenCount ?? 0,
        latencyMs: Date.now() - startedAt,
      };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };
}

// ---------- Public Orchestrator & Paragraph Revalidation ----------

function computeLifecycleState(paragraphs: CoverLetterParagraph[]): CoverLetterLifecycleState {
  if (paragraphs.some((p) => p.verificationStatus === "unsupported" || p.verificationStatus === "contradicted")) {
    return "contains_unsupported_claims";
  }
  if (paragraphs.some((p) => p.verificationStatus === "requires_confirmation")) {
    return "requires_confirmation";
  }
  if (paragraphs.some((p) => p.verificationStatus === "supported_clarification")) {
    return "partially_verified";
  }
  if (paragraphs.every((p) => p.verificationStatus === "verified")) {
    return "verified";
  }
  return "draft";
}

export function validateCoverLetterForExport(
  session: CoverLetterSessionResult,
  allowUnverifiedDraft = false
): {
  allowed: boolean;
  isVerifiedExport: boolean;
  warning?: string;
  nextLifecycleState: CoverLetterLifecycleState;
} {
  const hasUnsupported = session.paragraphs.some(
    (p) => p.verificationStatus === "unsupported" || p.verificationStatus === "contradicted"
  );
  const needsConfirmation = session.paragraphs.some(
    (p) => p.verificationStatus === "requires_confirmation"
  );

  if (hasUnsupported || needsConfirmation) {
    if (!allowUnverifiedDraft) {
      return {
        allowed: false,
        isVerifiedExport: false,
        warning: hasUnsupported
          ? "Resolve unsupported claims before verified export, or export explicitly as an unverified draft."
          : "Confirm flagged statements before verified export, or export explicitly as an unverified draft.",
        nextLifecycleState: computeLifecycleState(session.paragraphs),
      };
    }
    return {
      allowed: true,
      isVerifiedExport: false,
      warning: "Exported as an unverified draft. Unsupported or unconfirmed claims remain flagged.",
      nextLifecycleState: computeLifecycleState(session.paragraphs),
    };
  }

  return {
    allowed: true,
    isVerifiedExport: true,
    nextLifecycleState: "exported",
  };
}

function computeOverallStatus(paragraphs: CoverLetterParagraph[]): ParagraphVerificationStatus {
  if (paragraphs.some((p) => p.verificationStatus === "contradicted")) return "contradicted";
  if (paragraphs.some((p) => p.verificationStatus === "unsupported")) return "unsupported";
  if (paragraphs.some((p) => p.verificationStatus === "requires_confirmation")) return "requires_confirmation";
  if (paragraphs.some((p) => p.verificationStatus === "supported_clarification")) return "supported_clarification";
  return "verified";
}

export async function generateVerifiedCoverLetter(
  input: CoverLetterGenerationInput,
  aiAdapter?: CoverLetterAiAdapter
): Promise<CoverLetterSessionResult> {
  const plan = buildCoverLetterPlan(input);
  const aiResult = aiAdapter ? await aiAdapter(input, plan) : null;

  const rawParagraphs = aiResult?.paragraphs ?? generateDeterministicParagraphs(input, plan);
  const paragraphs = rawParagraphs.map((p, idx) =>
    verifyCoverLetterParagraph(
      {
        paragraphId: `para_${idx + 1}_${p.paragraphType}`,
        paragraphType: p.paragraphType,
        text: p.text,
      },
      input
    )
  );

  const overallStatus = computeOverallStatus(paragraphs);
  const confirmationQuestions = Array.from(
    new Set(paragraphs.flatMap((p) => p.confirmationRequirements))
  );

  return {
    configVersion: COVER_LETTER_CONFIG_VERSION,
    promptVersion: COVER_LETTER_PROMPT_VERSION,
    source: aiResult ? "ai_live" : "deterministic_fallback",
    modelUsed: aiResult?.modelUsed || "deterministic-template-v1",
    plan,
    paragraphs,
    fullText: paragraphs.map((p) => p.text).join("\n\n"),
    overallStatus,
    lifecycleState: computeLifecycleState(paragraphs),
    companyResearchDisclaimer: plan.companyResearchUsed
      ? undefined
      : "Live company research unavailable; generated as a role-specific cover letter grounded strictly in candidate evidence and the job description.",
    confirmationQuestions,
    aiUsage: aiResult
      ? {
          inputTokens: aiResult.inputTokens,
          outputTokens: aiResult.outputTokens,
          thinkingTokens: aiResult.thinkingTokens,
          estimatedCostInr: computeModelCostInr(
            aiResult.modelUsed,
            aiResult.inputTokens,
            aiResult.outputTokens,
            aiResult.thinkingTokens
          ),
          latencyMs: aiResult.latencyMs,
        }
      : undefined,
  };
}

export function revalidateEditedCoverLetterParagraph(
  session: CoverLetterSessionResult,
  paragraphId: string,
  newText: string,
  input: CoverLetterGenerationInput
): CoverLetterSessionResult {
  const updatedParagraphs = session.paragraphs.map((p) => {
    if (p.paragraphId !== paragraphId) return p;
    return verifyCoverLetterParagraph(
      {
        paragraphId: p.paragraphId,
        paragraphType: p.paragraphType,
        text: sanitizeUntrustedText(newText, 4000).sanitized,
      },
      input
    );
  });

  return {
    ...session,
    paragraphs: updatedParagraphs,
    fullText: updatedParagraphs.map((p) => p.text).join("\n\n"),
    overallStatus: computeOverallStatus(updatedParagraphs),
    lifecycleState: computeLifecycleState(updatedParagraphs),
    confirmationQuestions: Array.from(
      new Set(updatedParagraphs.flatMap((p) => p.confirmationRequirements))
    ),
  };
}

export async function regenerateCoverLetterParagraph(
  session: CoverLetterSessionResult,
  paragraphId: string,
  input: CoverLetterGenerationInput,
  aiAdapter?: CoverLetterAiAdapter
): Promise<CoverLetterSessionResult> {
  const target = session.paragraphs.find((p) => p.paragraphId === paragraphId);
  if (!target) return session;

  const plan = buildCoverLetterPlan(input);
  const det = generateDeterministicParagraphs(input, plan);
  const replacement = det.find((d) => d.paragraphType === target.paragraphType)?.text || target.text;

  // Optionally use AI if adapter is provided, else deterministic
  let nextText = replacement;
  if (aiAdapter) {
    const aiOut = await aiAdapter(input, plan);
    const match = aiOut?.paragraphs.find((d) => d.paragraphType === target.paragraphType);
    if (match?.text) nextText = match.text;
  }

  return revalidateEditedCoverLetterParagraph(session, paragraphId, nextText, input);
}
