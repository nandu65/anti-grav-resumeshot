import {
  buildBoundedSkillRegex,
  extractCanonicalResume,
  extractStructuredJobDescription,
  parseTextOrBuilderInput,
  runAtsEngineV2,
  SCORING_CONFIG_VERSION,
  type AtsEngineV2Result,
  type RequirementMatch,
} from "./ats-engine-v2/index.ts";

export interface LocalPreviewParams {
  userId?: string;
  resumeText?: string;
  builderData?: Record<string, unknown>;
  jobDescription?: string;
}

/**
 * Lightweight local deterministic ATS Engine 2.0 execution for:
 * - Anonymous landing page preview (TryNow)
 * - Debounced Resume Builder quality checks (0 scan credits consumed)
 * - Side-by-side comparison and tool views when running deterministic V2 locally
 */
export async function runLocalAtsV2Preview(
  params: LocalPreviewParams
): Promise<AtsEngineV2Result> {
  return runAtsEngineV2({
    userId: params.userId || "local-preview",
    input: params.builderData
      ? { kind: "builder", data: params.builderData }
      : { kind: "text", text: params.resumeText || "" },
    jobDescription: params.jobDescription?.trim() || undefined,
    bypassCache: false,
  });
}

export interface V2VersionComparison {
  engineVersion: string;
  scoringConfigVersion: string;
  targetJdPresent: boolean;
  versionA: AtsEngineV2Result;
  versionB: AtsEngineV2Result;
  deltas: {
    jobCompatibility: number | null;
    atsReadiness: number;
    recruiterQuality: number | null;
    mandatoryMatchedDelta: number;
    preferredMatchedDelta: number;
  };
  changedRequirements: {
    requirement: string;
    beforeClass: string;
    afterClass: string;
  }[];
  explanation: string[];
}

const SATISFIED_SET = new Set(["direct_match", "equivalent_match", "contextually_supported"]);

export async function compareResumeVersionsV2(
  resumeAText: string,
  resumeBText: string,
  jdText: string
): Promise<V2VersionComparison> {
  const [versionA, versionB] = await Promise.all([
    runLocalAtsV2Preview({ userId: "compare-a", resumeText: resumeAText, jobDescription: jdText }),
    runLocalAtsV2Preview({ userId: "compare-b", resumeText: resumeBText, jobDescription: jdText }),
  ]);

  const countSatisfied = (r: AtsEngineV2Result, priority: "mandatory" | "preferred") =>
    r.requirementMatches.filter(
      (m) =>
        (priority === "mandatory" ? m.requirement.priority === "mandatory" : m.requirement.priority !== "mandatory") &&
        SATISFIED_SET.has(m.classification)
    ).length;

  const jobCompatibilityDelta =
    versionA.scores.jobCompatibility && versionB.scores.jobCompatibility
      ? versionB.scores.jobCompatibility.score - versionA.scores.jobCompatibility.score
      : null;
  const atsReadinessDelta = versionB.scores.atsReadiness.score - versionA.scores.atsReadiness.score;
  const recruiterQualityDelta =
    versionA.scores.recruiterQuality && versionB.scores.recruiterQuality
      ? versionB.scores.recruiterQuality.score - versionA.scores.recruiterQuality.score
      : null;

  const mandatoryMatchedDelta = countSatisfied(versionB, "mandatory") - countSatisfied(versionA, "mandatory");
  const preferredMatchedDelta = countSatisfied(versionB, "preferred") - countSatisfied(versionA, "preferred");

  const mapA = new Map(versionA.requirementMatches.map((m) => [m.requirement.normalizedLabel, m.classification]));
  const changedRequirements: V2VersionComparison["changedRequirements"] = [];
  for (const mB of versionB.requirementMatches) {
    const beforeClass = mapA.get(mB.requirement.normalizedLabel) ?? "missing_evidence";
    if (beforeClass !== mB.classification) {
      changedRequirements.push({
        requirement: mB.requirement.originalText,
        beforeClass,
        afterClass: mB.classification,
      });
    }
  }

  const explanation: string[] = [];
  if (jobCompatibilityDelta !== null) {
    explanation.push(
      `Job Compatibility ${jobCompatibilityDelta >= 0 ? "changed by +" : "changed by "}${jobCompatibilityDelta} pts under Engine v${versionB.engineVersion} (config v${SCORING_CONFIG_VERSION}).`
    );
  }
  if (mandatoryMatchedDelta !== 0) {
    explanation.push(`Mandatory requirement satisfaction shifted by ${mandatoryMatchedDelta > 0 ? `+${mandatoryMatchedDelta}` : mandatoryMatchedDelta}.`);
  }
  if (recruiterQualityDelta !== null && recruiterQualityDelta !== 0) {
    explanation.push(`Recruiter Writing Quality shifted by ${recruiterQualityDelta > 0 ? `+${recruiterQualityDelta}` : recruiterQualityDelta} pts.`);
  }

  return {
    engineVersion: versionB.engineVersion,
    scoringConfigVersion: SCORING_CONFIG_VERSION,
    targetJdPresent: Boolean(jdText.trim()),
    versionA,
    versionB,
    deltas: {
      jobCompatibility: jobCompatibilityDelta,
      atsReadiness: atsReadinessDelta,
      recruiterQuality: recruiterQualityDelta,
      mandatoryMatchedDelta,
      preferredMatchedDelta,
    },
    changedRequirements,
    explanation,
  };
}

export interface V2KeywordMappingRow {
  requirementText: string;
  canonicalTerms: string[];
  literalOccurrences: number;
  classification: RequirementMatch["classification"];
  importance: RequirementMatch["requirement"]["priority"];
  sections: string[];
  stuffingRisk: boolean;
  explanation: string;
}

/**
 * Separates literal keyword frequency from semantic/equivalent matching.
 */
export function buildV2KeywordMapping(result: AtsEngineV2Result): V2KeywordMappingRow[] {
  const raw = result.canonicalResume.rawText;
  return result.requirementMatches.map((m) => {
    const terms = m.requirement.canonicalTerms.length ? m.requirement.canonicalTerms : [m.requirement.originalText];
    let literalOccurrences = 0;
    for (const term of terms) {
      if (term.length >= 2 && term.length <= 40) {
        const matches = raw.match(buildBoundedSkillRegex(term, false));
        if (matches) literalOccurrences += matches.length;
      }
    }
    const sections = [...new Set(m.resumeEvidence.map((e) => e.sourceSection))];
    const onlyInSkills = sections.length > 0 && sections.every((s) => s === "skills");
    const stuffingRisk = m.classification === "mentioned_without_evidence" || (onlyInSkills && literalOccurrences >= 3);

    return {
      requirementText: m.requirement.originalText,
      canonicalTerms: terms,
      literalOccurrences,
      classification: m.classification,
      importance: m.requirement.priority,
      sections,
      stuffingRisk,
      explanation: m.explanation,
    };
  });
}

export interface V2SkillGapGroups {
  confirmedExisting: RequirementMatch[];
  equivalentSkills: RequirementMatch[];
  contextuallySupported: RequirementMatch[];
  transferable: RequirementMatch[];
  partiallySupported: RequirementMatch[];
  mentionedWithoutEvidence: RequirementMatch[];
  missingEvidence: RequirementMatch[];
  unconfirmedMandatory: RequirementMatch[];
}

export function groupV2SkillGaps(result: AtsEngineV2Result): V2SkillGapGroups {
  const matches = result.requirementMatches;
  return {
    confirmedExisting: matches.filter((m) => m.classification === "direct_match"),
    equivalentSkills: matches.filter((m) => m.classification === "equivalent_match"),
    contextuallySupported: matches.filter((m) => m.classification === "contextually_supported"),
    transferable: matches.filter((m) => m.classification === "transferable_related"),
    partiallySupported: matches.filter((m) => m.classification === "partially_matched"),
    mentionedWithoutEvidence: matches.filter((m) => m.classification === "mentioned_without_evidence"),
    missingEvidence: matches.filter((m) => m.classification === "missing_evidence" && m.requirement.priority !== "mandatory"),
    unconfirmedMandatory: matches.filter(
      (m) =>
        m.requirement.priority === "mandatory" &&
        (m.classification === "missing_evidence" || m.classification === "uncertain")
    ),
  };
}

export interface V2RecruiterSummary {
  careerLevel: string;
  relevantExperienceMonths: number;
  totalExperienceMonths: number;
  topAchievements: string[];
  supportingCompetencies: string[];
  potentialConcerns: string[];
  recruiterQualityScore: number | null;
  clarityFindings: string[];
}

export function buildV2RecruiterSummary(result: AtsEngineV2Result): V2RecruiterSummary {
  const achievements = [
    ...result.canonicalResume.workExperience.flatMap((w) => w.bullets.map((b) => b.value)),
    ...result.canonicalResume.internshipExperience.flatMap((i) => i.bullets.map((b) => b.value)),
  ].slice(0, 4);

  const competencies = [
    ...result.canonicalResume.technicalSkills.map((s) => s.value),
    ...result.canonicalResume.functionalSkills.map((s) => s.value),
  ].slice(0, 12);

  const concerns: string[] = [];
  if (result.experienceAnalysis.roleTitleInflationDetected) {
    concerns.push("Headline title claims senior/executive level with under 2 years of verified work history.");
  }
  if (result.documentDiagnostics.status !== "ok") {
    concerns.push(`Document parse status: ${result.documentDiagnostics.status}.`);
  }
  if (result.mandatoryEligibilityStatus === "missing_mandatory") {
    concerns.push("One or more mandatory JD requirements lack supporting evidence in the resume.");
  }

  const clarityFindings: string[] = [];
  clarityFindings.push(
    `Strong action verbs in ${Math.round(result.writingAnalysis.strongActionVerbRatio * 100)}% of bullets.`
  );
  clarityFindings.push(
    `Quantified or qualitative outcomes evidenced in ${Math.round(result.writingAnalysis.quantifiedOrQualitativeImpactRatio * 100)}% of bullets.`
  );

  return {
    careerLevel: result.experienceAnalysis.inferredCareerLevel.replace(/_/g, " "),
    relevantExperienceMonths: result.experienceAnalysis.relevantExperienceMonths,
    totalExperienceMonths: result.experienceAnalysis.totalExperienceMonths,
    topAchievements: achievements,
    supportingCompetencies: competencies,
    potentialConcerns: concerns,
    recruiterQualityScore: result.scores.recruiterQuality?.score ?? null,
    clarityFindings,
  };
}

export interface TailoringViolation {
  type:
    | "identity_changed"
    | "employer_changed"
    | "date_changed"
    | "title_changed"
    | "education_changed"
    | "certification_fabricated"
    | "metric_fabricated";
  detail: string;
}

export interface TruthfulTailoringAudit {
  isTruthful: boolean;
  requiresUserConfirmation: boolean;
  violations: TailoringViolation[];
  preservedFacts: {
    identityPreserved: boolean;
    employersPreserved: boolean;
    datesPreserved: boolean;
    titlesPreserved: boolean;
    educationPreserved: boolean;
    certificationsPreserved: boolean;
  };
}

function extractNumericMetrics(text: string): string[] {
  const matches = text.match(/(?:[$₹€£]\s*\d+(?:\.\d+)?(?:\s*(?:Cr|Lakh|Lakhs|M|B|K))?|\d+(?:\.\d+)?\s*(?:%|x|X|\+|M\+|K\+|B\+))/g) || [];
  return [...new Set(matches.map((m) => m.replace(/\s+/g, "").toLowerCase()))];
}

/**
 * Verifies that an AI-tailored resume preserves factual candidate identity,
 * employers, dates, titles, education, certifications, and never fabricates metrics.
 */
export function verifyTruthfulTailoring(
  originalResumeText: string,
  tailoredResumeText: string
): TruthfulTailoringAudit {
  const origDoc = parseTextOrBuilderInput({ kind: "text", text: originalResumeText });
  const tailDoc = parseTextOrBuilderInput({ kind: "text", text: tailoredResumeText });
  const orig = extractCanonicalResume(origDoc);
  const tail = extractCanonicalResume(tailDoc);

  const violations: TailoringViolation[] = [];

  // 1. Identity preservation
  const origName = (orig.contact.name?.value || "").trim().toLowerCase();
  const tailName = (tail.contact.name?.value || "").trim().toLowerCase();
  const origEmail = (orig.contact.email?.value || "").trim().toLowerCase();
  const tailEmail = (tail.contact.email?.value || "").trim().toLowerCase();
  const identityPreserved =
    (!origName || origName === tailName) &&
    (!origEmail || origEmail === tailEmail);
  if (!identityPreserved) {
    violations.push({
      type: "identity_changed",
      detail: `Candidate identity mismatch: expected "${orig.contact.name?.value || origEmail}" but got "${tail.contact.name?.value || tailEmail}".`,
    });
  }

  // 2. Employers, Dates, Titles
  const origCompanies = new Set(orig.workExperience.map((e) => e.company.value.trim().toLowerCase()).filter(Boolean));
  const tailCompanies = new Set(tail.workExperience.map((e) => e.company.value.trim().toLowerCase()).filter(Boolean));
  const employersPreserved =
    [...origCompanies].every((c) => tailCompanies.has(c)) &&
    [...tailCompanies].every((c) => origCompanies.has(c));
  if (!employersPreserved) {
    violations.push({
      type: "employer_changed",
      detail: "Employer list was modified or fabricated during tailoring.",
    });
  }

  const origDates = new Set(orig.workExperience.map((e) => `${e.dates.normalizedStart || ""}_${e.dates.normalizedEnd || (e.dates.isCurrent ? "present" : "")}`));
  const tailDates = new Set(tail.workExperience.map((e) => `${e.dates.normalizedStart || ""}_${e.dates.normalizedEnd || (e.dates.isCurrent ? "present" : "")}`));
  const datesPreserved = [...origDates].every((d) => tailDates.has(d)) && [...tailDates].every((d) => origDates.has(d));
  if (!datesPreserved) {
    violations.push({
      type: "date_changed",
      detail: "Employment date intervals were altered during tailoring.",
    });
  }

  const origTitles = new Set(orig.workExperience.map((e) => e.role.value.trim().toLowerCase()).filter(Boolean));
  const tailTitles = new Set(tail.workExperience.map((e) => e.role.value.trim().toLowerCase()).filter(Boolean));
  const titlesPreserved = [...origTitles].every((t) => tailTitles.has(t)) && [...tailTitles].every((t) => origTitles.has(t));
  if (!titlesPreserved) {
    violations.push({
      type: "title_changed",
      detail: "Job titles were altered or inflated during tailoring.",
    });
  }

  // 3. Education & Certifications
  const origEdu = new Set(orig.education.map((e) => e.degree.value.trim().toLowerCase()).filter(Boolean));
  const tailEdu = new Set(tail.education.map((e) => e.degree.value.trim().toLowerCase()).filter(Boolean));
  const educationPreserved = [...origEdu].every((e) => tailEdu.has(e)) && [...tailEdu].every((e) => origEdu.has(e));
  if (!educationPreserved) {
    violations.push({
      type: "education_changed",
      detail: "Education credentials were added or altered during tailoring.",
    });
  }

  const origCerts = new Set([...orig.certifications, ...orig.professionalLicenses].map((c) => c.name.value.trim().toLowerCase()));
  const tailCerts = new Set([...tail.certifications, ...tail.professionalLicenses].map((c) => c.name.value.trim().toLowerCase()));
  const certificationsPreserved = [...origCerts].every((c) => tailCerts.has(c)) && [...tailCerts].every((c) => origCerts.has(c));
  if (!certificationsPreserved) {
    violations.push({
      type: "certification_fabricated",
      detail: "Certifications or professional licenses were added or altered without source evidence.",
    });
  }

  // 4. Fabricated numerical metrics check
  const origMetrics = new Set(extractNumericMetrics(originalResumeText));
  const tailMetrics = extractNumericMetrics(tailoredResumeText);
  const newMetrics = tailMetrics.filter((m) => !origMetrics.has(m));
  if (newMetrics.length > 0) {
    violations.push({
      type: "metric_fabricated",
      detail: `Unsupported numerical metrics introduced without user confirmation: ${newMetrics.join(", ")}.`,
    });
  }

  return {
    isTruthful: violations.length === 0,
    requiresUserConfirmation: violations.length > 0,
    violations,
    preservedFacts: {
      identityPreserved,
      employersPreserved,
      datesPreserved,
      titlesPreserved,
      educationPreserved,
      certificationsPreserved,
    },
  };
}

export { extractCanonicalResume, extractStructuredJobDescription };
