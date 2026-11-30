import type { DocumentDiagnostics } from "../types/diagnostics";
import type { StructuredJobDescription } from "../types/jobDescription";
import type {
  ExperienceAnalysis,
  IndependentScore,
  RequirementMatch,
  ScoreSubcomponent,
} from "../types/analysis";
import { SCORE_A_WEIGHTS, SCORING_CONFIG_VERSION } from "./scoringConfig";

/**
 * Score A: Job Compatibility (0-100)
 * Evaluates purely qualification alignment (mandatory/preferred skills, experience, education, certs, eligibility).
 * Formatting and writing style NEVER reduce this score.
 * Returns null in general mode (no JD) or when document is unreadable.
 */
export function computeJobCompatibilityScore(
  jd: StructuredJobDescription | null,
  matches: RequirementMatch[],
  experience: ExperienceAnalysis,
  diagnostics: DocumentDiagnostics
): IndependentScore | null {
  if (!jd) return null;

  if (diagnostics.status === "unreadable") {
    return {
      score: 0,
      configVersion: SCORING_CONFIG_VERSION,
      confidence: 0,
      unavailableReason:
        "Document could not be parsed reliably; Job Compatibility score cannot be computed from an unreadable resume.",
      subcomponents: [],
      limitations: ["Document text layer is missing, corrupted, or unreadable."],
    };
  }

  const mandatoryMatches = matches.filter((m) => m.requirement.priority === "mandatory");
  const preferredMatches = matches.filter((m) => m.requirement.priority !== "mandatory");
  const respMatches = matches.filter((m) => m.requirement.category === "responsibility");

  const ratioFromMatches = (list: RequirementMatch[]): { applicable: boolean; ratio: number; detail: string } => {
    if (list.length === 0) return { applicable: false, ratio: 0, detail: "None specified in JD" };
    const earned = list.reduce((s, m) => s + m.scoreContribution, 0);
    const max = list.reduce((s, m) => s + m.maxContribution, 0);
    const matchedCount = list.filter(
      (m) =>
        m.classification === "direct_match" ||
        m.classification === "equivalent_match" ||
        m.classification === "contextually_supported"
    ).length;
    return {
      applicable: true,
      ratio: max > 0 ? Math.min(1, earned / max) : 0,
      detail: `${matchedCount}/${list.length} requirements satisfied`,
    };
  };

  const mand = ratioFromMatches(mandatoryMatches);
  const pref = ratioFromMatches(preferredMatches);
  const resp = ratioFromMatches(respMatches);

  // Relevant experience ratio
  const expApplicable = jd.minExperienceYears !== null || jd.seniority !== "unspecified";
  let expRatio = 0.8;
  let expDetail = `${(experience.relevantExperienceMonths / 12).toFixed(1)} yrs relevant experience`;
  if (jd.minExperienceYears !== null && jd.minExperienceYears > 0) {
    const reqMonths = jd.minExperienceYears * 12;
    expRatio = Math.min(1, experience.relevantExperienceMonths / reqMonths);
    expDetail = `${(experience.relevantExperienceMonths / 12).toFixed(1)} / ${jd.minExperienceYears} yrs required`;
  } else if (jd.seniority === "intern" || jd.seniority === "entry") {
    expRatio = 1.0;
    expDetail = "Entry/intern level; experience requirement met";
  }

  // Education & Certifications
  const eduCertApplicable =
    experience.educationAlignment !== "not_applicable" ||
    experience.certificationAlignment !== "not_applicable";
  const eduScoreMap: Record<ExperienceAnalysis["educationAlignment"], number> = {
    exceeds: 1.0,
    meets: 1.0,
    equivalent: 0.95,
    partial: 0.5,
    missing: 0.0,
    not_applicable: 1.0,
  };
  const certScoreMap: Record<ExperienceAnalysis["certificationAlignment"], number> = {
    all_met: 1.0,
    partial: 0.5,
    missing: 0.0,
    not_applicable: 1.0,
  };
  const eduRatio =
    experience.educationAlignment !== "not_applicable" && experience.certificationAlignment !== "not_applicable"
      ? eduScoreMap[experience.educationAlignment] * 0.6 + certScoreMap[experience.certificationAlignment] * 0.4
      : experience.educationAlignment !== "not_applicable"
        ? eduScoreMap[experience.educationAlignment]
        : certScoreMap[experience.certificationAlignment];

  // Explicit eligibility
  const eligApplicable = jd.explicitEligibility.length > 0;
  const eligRatio = experience.eligibilityMet === true ? 1.0 : experience.eligibilityMet === false ? 0.0 : 0.5;

  const rawComponents: {
    key: string;
    label: string;
    weight: number;
    applicable: boolean;
    ratio: number;
    detail: string;
  }[] = [
    {
      key: "mandatory_requirements",
      label: "Mandatory Requirements",
      weight: SCORE_A_WEIGHTS.mandatoryRequirements,
      applicable: mand.applicable,
      ratio: mand.ratio,
      detail: mand.detail,
    },
    {
      key: "preferred_requirements",
      label: "Preferred Requirements",
      weight: SCORE_A_WEIGHTS.preferredRequirements,
      applicable: pref.applicable,
      ratio: pref.ratio,
      detail: pref.detail,
    },
    {
      key: "relevant_experience",
      label: "Relevant Experience",
      weight: SCORE_A_WEIGHTS.relevantExperience,
      applicable: expApplicable,
      ratio: expRatio,
      detail: expDetail,
    },
    {
      key: "responsibility_alignment",
      label: "Responsibility Alignment",
      weight: SCORE_A_WEIGHTS.responsibilityAlignment,
      applicable: resp.applicable,
      ratio: resp.ratio,
      detail: resp.detail,
    },
    {
      key: "education_certifications",
      label: "Education & Certifications",
      weight: SCORE_A_WEIGHTS.educationAndCerts,
      applicable: eduCertApplicable,
      ratio: eduRatio,
      detail: `Education: ${experience.educationAlignment}, Certifications: ${experience.certificationAlignment}`,
    },
    {
      key: "explicit_eligibility",
      label: "Explicit Eligibility",
      weight: SCORE_A_WEIGHTS.explicitEligibility,
      applicable: eligApplicable,
      ratio: eligRatio,
      detail: eligApplicable
        ? experience.eligibilityMet === true
          ? "Confirmed in resume"
          : "Not explicitly stated in resume (confirm with candidate)"
        : "No explicit eligibility constraints in JD",
    },
  ];

  // Redistribute weights across applicable categories transparently
  const applicableWeightSum = rawComponents.filter((c) => c.applicable).reduce((s, c) => s + c.weight, 0);
  const scale = applicableWeightSum > 0 ? 100 / applicableWeightSum : 1;

  const subcomponents: ScoreSubcomponent[] = rawComponents.map((c) => {
    const normalizedMax = c.applicable ? Number((c.weight * scale).toFixed(2)) : 0;
    const earned = c.applicable ? Number((normalizedMax * c.ratio).toFixed(2)) : 0;
    return {
      key: c.key,
      label: c.label,
      earned,
      max: normalizedMax,
      weight: c.weight,
      applicable: c.applicable,
      detail: c.detail,
    };
  });

  const totalScore = Math.max(
    0,
    Math.min(100, Math.round(subcomponents.reduce((s, c) => s + c.earned, 0)))
  );

  const limitations: string[] = [];
  if (diagnostics.status === "degraded") {
    limitations.push("Document parsing was degraded; some qualifications may have lower extraction confidence.");
  }
  if (jd.ambiguities.length > 0) {
    limitations.push(...jd.ambiguities);
  }

  return {
    score: totalScore,
    configVersion: SCORING_CONFIG_VERSION,
    confidence: Number((diagnostics.parseConfidence * (matches.length > 0 ? 0.92 : 0.7)).toFixed(2)),
    unavailableReason: null,
    subcomponents,
    limitations,
  };
}
