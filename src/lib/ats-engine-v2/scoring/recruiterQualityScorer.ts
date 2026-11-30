import type { CanonicalResume } from "../types/canonical.ts";
import type { DocumentDiagnostics } from "../types/diagnostics.ts";
import type {
  ExperienceAnalysis,
  IndependentScore,
  ScoreSubcomponent,
  WritingAnalysis,
} from "../types/analysis.ts";
import { SCORE_C_WEIGHTS, SCORING_CONFIG_VERSION } from "./scoringConfig.ts";

/**
 * Score C: Recruiter Quality (0-100)
 * Evaluates presentation, clarity, achievement quality (both quantified & qualitative), action verbs, consistency, and career-level fit.
 * Never deducts arbitrary fixed points for pronouns or demands metrics in every single bullet.
 */
export function computeRecruiterQualityScore(
  resume: CanonicalResume,
  writing: WritingAnalysis,
  experience: ExperienceAnalysis,
  diagnostics: DocumentDiagnostics
): IndependentScore | null {
  if (diagnostics.status === "unreadable") {
    return null;
  }

  // 1. Achievement quality (30 pts): balance impact ratio with quantified substance and bullet depth
  // Prevents minimal 1-2 bullet resumes from automatically hitting 100/100 without depth.
  const baseImpactRatio = Math.min(1, writing.quantifiedOrQualitativeImpactRatio / 0.65);
  const depthFactor =
    writing.totalBulletsAnalyzed >= 5
      ? 1.0
      : writing.totalBulletsAnalyzed >= 3
        ? 0.85
        : writing.totalBulletsAnalyzed >= 1
          ? 0.65
          : 0.25;
  const impactedBullets = Math.round(writing.totalBulletsAnalyzed * writing.quantifiedOrQualitativeImpactRatio);
  const quantifiedBonus = impactedBullets >= 2 ? 1.0 : impactedBullets === 1 ? 0.88 : 0.72;
  const impactRatio = Math.min(1, baseImpactRatio * depthFactor * quantifiedBonus);

  // 2. Action verb strength & variety (20 pts)
  const repetitionPenalty = Math.min(0.25, writing.repeatedActionVerbs.length * 0.08);
  const verbDepthFactor = writing.totalBulletsAnalyzed >= 4 ? 1.0 : writing.totalBulletsAnalyzed >= 2 ? 0.88 : 0.7;
  const verbRatio = Math.max(0, Math.min(1, (writing.strongActionVerbRatio / 0.8) * verbDepthFactor - repetitionPenalty));

  // 3. Clarity & Readability (20 pts)
  let clarityRatio = 0.45;
  if (writing.totalBulletsAnalyzed > 0) {
    const lenScore =
      writing.averageBulletWordCount >= 8 && writing.averageBulletWordCount <= 28
        ? writing.totalBulletsAnalyzed >= 4
          ? 1.0
          : 0.85
        : writing.averageBulletWordCount <= 35
          ? 0.75
          : 0.45;
    const buzzPenalty = Math.min(0.25, writing.buzzwordsFound.length * 0.08);
    clarityRatio = Math.max(0, lenScore - buzzPenalty);
  }

  // 4. Evidence consistency (15 pts)
  let consistencyRatio = 1.0;
  if (writing.tenseConsistency === "mixed") consistencyRatio -= 0.25;
  if (diagnostics.duplicateContentDetected) consistencyRatio -= 0.2;
  if (experience.roleTitleInflationDetected) consistencyRatio -= 0.35;
  consistencyRatio = Math.max(0, consistencyRatio);

  // 5. Career-level appropriateness (15 pts)
  let careerFitRatio = 0.75;
  if (experience.inferredCareerLevel === "student_fresher" || experience.inferredCareerLevel === "intern") {
    const hasEduAndProjects = resume.education.length > 0 && (resume.projects.length > 0 || resume.internshipExperience.length > 0);
    careerFitRatio = hasEduAndProjects ? (writing.totalBulletsAnalyzed >= 3 ? 1.0 : 0.85) : 0.6;
  } else if (resume.workExperience.length > 0 && resume.summary) {
    careerFitRatio = writing.totalBulletsAnalyzed >= 4 ? 1.0 : 0.82;
  } else if (resume.workExperience.length > 0) {
    careerFitRatio = 0.8;
  }

  const subcomponents: ScoreSubcomponent[] = [
    {
      key: "achievement_quality",
      label: "Achievement & Outcome Quality",
      earned: Number((SCORE_C_WEIGHTS.achievementQuality * impactRatio).toFixed(2)),
      max: SCORE_C_WEIGHTS.achievementQuality,
      weight: SCORE_C_WEIGHTS.achievementQuality,
      applicable: true,
      detail: `${Math.round(writing.quantifiedOrQualitativeImpactRatio * 100)}% of bullets show quantified or qualitative outcomes`,
    },
    {
      key: "action_verbs",
      label: "Action Verb Strength & Variety",
      earned: Number((SCORE_C_WEIGHTS.actionVerbStrength * verbRatio).toFixed(2)),
      max: SCORE_C_WEIGHTS.actionVerbStrength,
      weight: SCORE_C_WEIGHTS.actionVerbStrength,
      applicable: true,
      detail: `${Math.round(writing.strongActionVerbRatio * 100)}% bullets start with strong action verbs`,
    },
    {
      key: "clarity_readability",
      label: "Clarity & Readability",
      earned: Number((SCORE_C_WEIGHTS.clarityAndReadability * clarityRatio).toFixed(2)),
      max: SCORE_C_WEIGHTS.clarityAndReadability,
      weight: SCORE_C_WEIGHTS.clarityAndReadability,
      applicable: true,
      detail: `Average bullet length: ${writing.averageBulletWordCount} words`,
    },
    {
      key: "evidence_consistency",
      label: "Consistency & Authenticity",
      earned: Number((SCORE_C_WEIGHTS.evidenceConsistency * consistencyRatio).toFixed(2)),
      max: SCORE_C_WEIGHTS.evidenceConsistency,
      weight: SCORE_C_WEIGHTS.evidenceConsistency,
      applicable: true,
      detail: `Tense: ${writing.tenseConsistency}${experience.roleTitleInflationDetected ? "; headline title inflation flagged" : ""}`,
    },
    {
      key: "career_level_fit",
      label: "Career-Level Appropriateness",
      earned: Number((SCORE_C_WEIGHTS.careerLevelAppropriateness * careerFitRatio).toFixed(2)),
      max: SCORE_C_WEIGHTS.careerLevelAppropriateness,
      weight: SCORE_C_WEIGHTS.careerLevelAppropriateness,
      applicable: true,
      detail: `Tailored for ${experience.inferredCareerLevel.replace(/_/g, " ")} profile`,
    },
  ];

  const score = Math.max(0, Math.min(100, Math.round(subcomponents.reduce((s, c) => s + c.earned, 0))));

  return {
    score,
    configVersion: SCORING_CONFIG_VERSION,
    confidence: diagnostics.parseConfidence,
    unavailableReason: null,
    subcomponents,
    limitations: writing.totalBulletsAnalyzed === 0 ? ["No bullet points detected to evaluate writing style."] : [],
  };
}
