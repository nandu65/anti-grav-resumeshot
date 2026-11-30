import type { DocumentDiagnostics } from "../types/diagnostics.ts";
import type {
  ExperienceAnalysis,
  PrioritizedRecommendation,
  RequirementMatch,
  WritingAnalysis,
} from "../types/analysis.ts";

export function generatePrioritizedRecommendations(
  diagnostics: DocumentDiagnostics,
  matches: RequirementMatch[],
  experience: ExperienceAnalysis,
  writing: WritingAnalysis
): PrioritizedRecommendation[] {
  const recs: PrioritizedRecommendation[] = [];

  // 1. Document problems requiring correction (highest priority)
  for (const issue of diagnostics.issues) {
    if (issue.severity === "confirmed_error") {
      recs.push({
        id: `rec_doc_${issue.code}`,
        priority: 98,
        category: "document_problem",
        actionType: "fix_document",
        title: issue.message,
        explanation: issue.detail,
        suggestedAction: issue.remediation,
        requiresUserConfirmation: false,
      });
    } else if (issue.severity === "compatibility_risk") {
      recs.push({
        id: `rec_fmt_${issue.code}`,
        priority: 70,
        category: "formatting_improvement",
        actionType: "fix_document",
        title: issue.message,
        explanation: issue.detail,
        suggestedAction: issue.remediation,
        requiresUserConfirmation: false,
      });
    }
  }

  // 2. Missing mandatory requirements
  const missingMandatory = matches.filter(
    (m) => m.requirement.priority === "mandatory" && m.classification === "missing_evidence"
  );
  for (const m of missingMandatory.slice(0, 5)) {
    const isCertOrEdu =
      m.requirement.category === "certification" ||
      m.requirement.category === "education" ||
      m.requirement.category === "license";
    recs.push({
      id: `rec_mand_${m.requirementId}`,
      priority: 92,
      category: "missing_mandatory",
      actionType: isCertOrEdu ? "confirm_with_user" : "acquire_qualification",
      title: `Missing mandatory requirement: ${m.requirement.originalText}`,
      explanation: m.explanation,
      suggestedAction: isCertOrEdu
        ? `Confirm if you hold '${m.requirement.originalText}'. If yes, add it explicitly; otherwise note this as a qualification gap.`
        : `If you have hands-on experience with '${m.requirement.originalText}', add concrete bullets describing it; otherwise treat it as a skill-development target.`,
      requiresUserConfirmation: true,
    });
  }

  // 3. Underrepresented existing experience (mentioned without experience backing)
  const mentionedOnly = matches.filter((m) => m.classification === "mentioned_without_evidence");
  for (const m of mentionedOnly.slice(0, 4)) {
    recs.push({
      id: `rec_under_${m.requirementId}`,
      priority: 84,
      category: "underrepresented_experience",
      actionType: "improve_wording",
      title: `Demonstrate '${m.requirement.originalText}' in experience bullets`,
      explanation: m.explanation,
      suggestedAction: `You listed '${m.requirement.originalText}', but recruiters look for applied evidence. Add a bullet under a relevant role or project showing how you used it.`,
      requiresUserConfirmation: true,
    });
  }

  // 4. Transferable / related skills
  const transferable = matches.filter((m) => m.classification === "transferable_related");
  for (const m of transferable.slice(0, 3)) {
    recs.push({
      id: `rec_trans_${m.requirementId}`,
      priority: 76,
      category: "transferable_skill",
      actionType: "improve_wording",
      title: `Bridge related skill toward '${m.requirement.originalText}'`,
      explanation: m.explanation,
      suggestedAction: `Highlight transferable aspects of your adjacent experience without misrepresenting it as exact equivalence.`,
      requiresUserConfirmation: true,
    });
  }

  // 5. Missing preferred requirements / skill development
  const missingPreferred = matches.filter(
    (m) => m.requirement.priority !== "mandatory" && m.classification === "missing_evidence"
  );
  if (missingPreferred.length > 0) {
    const names = missingPreferred.slice(0, 4).map((m) => m.requirement.originalText).join(", ");
    recs.push({
      id: "rec_pref_skills",
      priority: 60,
      category: missingPreferred.length >= 2 ? "skill_development" : "missing_preferred",
      actionType: "acquire_qualification",
      title: `Preferred qualification(s) not evidenced: ${names}`,
      explanation: "These are preferred/nice-to-have items in the JD rather than strict blockers.",
      suggestedAction: "Confirm if you have experience with any of these; otherwise prioritize them for upskilling.",
      requiresUserConfirmation: true,
    });
  }

  // 6. Writing improvements
  if (writing.totalBulletsAnalyzed > 0) {
    if (writing.strongActionVerbRatio < 0.65) {
      recs.push({
        id: "rec_write_verbs",
        priority: 68,
        category: "writing_improvement",
        actionType: "improve_wording",
        title: "Strengthen bullet opening action verbs",
        explanation: `Only ${Math.round(writing.strongActionVerbRatio * 100)}% of bullets start with strong action verbs.`,
        suggestedAction: "Replace passive openers ('Responsible for', 'Helped with') with specific verbs reflecting your actual contribution.",
        requiresUserConfirmation: false,
      });
    }
    if (writing.quantifiedOrQualitativeImpactRatio < 0.45) {
      recs.push({
        id: "rec_write_impact",
        priority: 65,
        category: "writing_improvement",
        actionType: "improve_wording",
        title: "Add verified outcomes to key bullets",
        explanation: `${Math.round(writing.quantifiedOrQualitativeImpactRatio * 100)}% of bullets currently state measurable or qualitative outcomes.`,
        suggestedAction: "Where truthful, add verified metrics (%, ₹/$, hours saved, volume) or concrete qualitative results.",
        requiresUserConfirmation: true,
      });
    }
    if (writing.tenseConsistency === "mixed") {
      recs.push({
        id: "rec_write_tense",
        priority: 55,
        category: "writing_improvement",
        actionType: "improve_wording",
        title: "Standardize verb tense across roles",
        explanation: "Mixed past and present tense verbs detected across experience bullets.",
        suggestedAction: "Use past tense for completed roles and present tense only for your current role.",
        requiresUserConfirmation: false,
      });
    }
  }

  if (experience.roleTitleInflationDetected) {
    recs.push({
      id: "rec_title_inflation",
      priority: 74,
      category: "writing_improvement",
      actionType: "confirm_with_user",
      title: "Align headline title with verified experience level",
      explanation: "Headline claims a senior/executive title while work history shows under 2 years of experience.",
      suggestedAction: "Use an authentic target role or current level in your headline so recruiters do not flag title inflation.",
      requiresUserConfirmation: true,
    });
  }

  return recs.sort((a, b) => b.priority - a.priority);
}
