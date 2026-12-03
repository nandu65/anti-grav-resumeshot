/**
 * Unified Job Application Context Schema (P3D)
 * Version: 1.0.0
 *
 * Allows ATS Engine 2.1.0, Company Intelligence, Cover Letter Studio,
 * Resume Tailoring, and Interview Prep to share one validated context
 * without re-parsing identical resumes or job descriptions.
 */

import type {
  AtsEngineV2Result,
  CandidateEvidenceGraph,
  CanonicalResume,
  CareerLevel,
  DomainCategory,
  StructuredJobDescription,
  UserConfirmedFact,
} from "../types/index.ts";
import { ATS_ENGINE_V2_VERSION } from "../types/canonical.ts";
import { buildCandidateEvidenceGraph } from "../intelligence/candidateEvidenceGraph.ts";
import { parseTextOrBuilderInput } from "../parsing/textParser.ts";
import { extractCanonicalResume } from "../extraction/resumeExtractor.ts";
import { extractStructuredJobDescription } from "../extraction/jdExtractor.ts";
import { runHybridMatching } from "../skills/matchingEngine.ts";
import { SCORING_CONFIG_VERSION } from "../scoring/scoringConfig.ts";
import { sanitizeUntrustedText, validateJdInput } from "../security/inputSanitizer.ts";
import { DEFAULT_AI_MODEL_ID } from "../ai/modelConfig.ts";

export const JOB_APPLICATION_CONTEXT_SCHEMA_VERSION = "1.0.0";

export interface CompanyResearchReference {
  companyId: string;
  companyName: string;
  resolvedDomain?: string;
  researchVersion: string;
  retrievedAt?: string;
  verifiedClaimIds: string[];
}

export interface JobApplicationContext {
  schemaVersion: string;
  contextId: string;
  candidateId: string;
  resumeVersionId: string;
  rawResumeText: string;
  canonicalResume: CanonicalResume;
  evidenceGraph: CandidateEvidenceGraph;
  targetCompany: string;
  targetJobTitle: string;
  jobDescription: string;
  structuredJd?: StructuredJobDescription;
  jobLocation?: string;
  industry: string;
  functionalDomain: DomainCategory;
  careerLevel: CareerLevel;
  mandatoryRequirements: string[];
  preferredRequirements: string[];
  relevantExperience: string[];
  relevantQualifications: string[];
  relevantAchievements: string[];
  existingSkillGaps: string[];
  companyResearchReferences: CompanyResearchReference[];
  userConfirmedInformation: UserConfirmedFact[];
  analysisVersion: string;
  scoringVersion: string;
  aiConfigVersion: string;
  createdAt: string;
}

export interface BuildJobApplicationContextInput {
  candidateId: string;
  resumeVersionId?: string;
  resumeText: string;
  targetCompany: string;
  targetJobTitle?: string;
  jobDescription?: string;
  jobLocation?: string;
  industry?: string;
  existingAnalysis?: AtsEngineV2Result;
  existingEvidenceGraph?: CandidateEvidenceGraph;
  companyResearchReferences?: CompanyResearchReference[];
  userConfirmedInformation?: UserConfirmedFact[];
  aiConfigVersion?: string;
}

export interface ContextValidationResult {
  valid: boolean;
  errors: string[];
}

function stableContextHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `ctx_${(h >>> 0).toString(16)}`;
}

export function validateJobApplicationContext(ctx: JobApplicationContext): ContextValidationResult {
  const errors: string[] = [];
  if (!ctx.candidateId || !ctx.candidateId.trim()) errors.push("candidateId is required for user isolation.");
  if (!ctx.resumeVersionId || !ctx.resumeVersionId.trim()) errors.push("resumeVersionId is required.");
  if (!ctx.targetCompany || !ctx.targetCompany.trim()) errors.push("targetCompany is required.");
  if (!ctx.targetJobTitle || !ctx.targetJobTitle.trim()) errors.push("targetJobTitle is required.");
  if (!ctx.evidenceGraph || !Array.isArray(ctx.evidenceGraph.nodes)) {
    errors.push("evidenceGraph with nodes is required.");
  }
  if (!ctx.analysisVersion || !ctx.scoringVersion || !ctx.aiConfigVersion) {
    errors.push("analysisVersion, scoringVersion, and aiConfigVersion are required.");
  }
  return { valid: errors.length === 0, errors };
}

export function buildJobApplicationContext(
  input: BuildJobApplicationContextInput
): JobApplicationContext {
  const cleanResume = sanitizeUntrustedText(input.resumeText || "").sanitized;
  const { sanitizedJd } = validateJdInput(input.jobDescription || "");

  const parsedDoc = input.existingAnalysis ? undefined : parseTextOrBuilderInput({ kind: "text", text: cleanResume });
  const canonicalResume = input.existingAnalysis?.canonicalResume ?? extractCanonicalResume(parsedDoc!);
  const structuredJd =
    input.existingAnalysis?.structuredJd ??
    (sanitizedJd.trim() ? extractStructuredJobDescription(sanitizedJd) : undefined);

  const hybridMatches = input.existingAnalysis
    ? undefined
    : structuredJd
    ? runHybridMatching(canonicalResume, structuredJd)
    : undefined;

  const requirementMatches =
    input.existingAnalysis?.jobMatch.requirementMatches ?? hybridMatches ?? [];

  const evidenceGraph =
    input.existingEvidenceGraph ??
    input.existingAnalysis?.candidateEvidenceGraph ??
    buildCandidateEvidenceGraph(canonicalResume, structuredJd ?? null, requirementMatches);

  const mandatoryRequirements = requirementMatches
    .filter((r) => r.requirement.priority === "mandatory")
    .map((r) => r.requirement.originalText);

  const preferredRequirements = requirementMatches
    .filter((r) => r.requirement.priority === "preferred")
    .map((r) => r.requirement.originalText);

  const rawMissing = input.existingAnalysis?.jobMatch.missingSkills ?? [];
  const existingSkillGaps = rawMissing.map((s) => (typeof s === "string" ? s : s.canonicalName));

  const allExp = [...canonicalResume.workExperience, ...canonicalResume.internshipExperience];
  const relevantExperience = allExp
    .flatMap((exp) =>
      exp.bullets.map(
        (b) => `${exp.role.value || "Role"}${exp.company.value ? ` at ${exp.company.value}` : ""}: ${b.value}`
      )
    )
    .slice(0, 12);

  const relevantQualifications = canonicalResume.education
    .map((e) => [e.degree?.value, e.institution?.value, e.dates?.rawEnd || e.dates?.rawStart].filter(Boolean).join(" — "))
    .concat(canonicalResume.certifications.map((c) => c.name?.value || "").filter(Boolean))
    .filter(Boolean);

  const relevantAchievements = allExp
    .flatMap((e) => e.bullets.map((b) => b.value))
    .filter((b) => /\d+%|\$|₹|lakh|crore|million|reduced|increased|improved|saved|launched|led/i.test(b))
    .slice(0, 8);

  const resolvedTitle =
    (input.targetJobTitle || "").trim() ||
    structuredJd?.roleTitle ||
    "Target Role";

  const resumeVersionId = input.resumeVersionId || `rv_${stableContextHash(cleanResume)}`;
  const contextId = stableContextHash(
    `${input.candidateId}|${resumeVersionId}|${input.targetCompany}|${resolvedTitle}|${sanitizedJd.slice(0, 500)}`
  );

  const resolvedDomain: DomainCategory =
    input.existingAnalysis?.domain ?? structuredJd?.domain ?? "general";
  const resolvedLevel: CareerLevel =
    input.existingAnalysis?.careerLevel ?? structuredJd?.careerLevel ?? "mid";

  return {
    schemaVersion: JOB_APPLICATION_CONTEXT_SCHEMA_VERSION,
    contextId,
    candidateId: input.candidateId,
    resumeVersionId,
    rawResumeText: cleanResume,
    canonicalResume,
    evidenceGraph,
    targetCompany: input.targetCompany.trim(),
    targetJobTitle: resolvedTitle,
    jobDescription: sanitizedJd,
    structuredJd,
    jobLocation: input.jobLocation?.trim() || structuredJd?.location,
    industry: input.industry?.trim() || resolvedDomain,
    functionalDomain: resolvedDomain,
    careerLevel: resolvedLevel,
    mandatoryRequirements,
    preferredRequirements,
    relevantExperience,
    relevantQualifications,
    relevantAchievements,
    existingSkillGaps,
    companyResearchReferences: input.companyResearchReferences ?? [],
    userConfirmedInformation: input.userConfirmedInformation ?? [],
    analysisVersion: input.existingAnalysis?.engineVersion ?? ATS_ENGINE_V2_VERSION,
    scoringVersion: SCORING_CONFIG_VERSION,
    aiConfigVersion: input.aiConfigVersion || DEFAULT_AI_MODEL_ID,
    createdAt: new Date().toISOString(),
  };
}
