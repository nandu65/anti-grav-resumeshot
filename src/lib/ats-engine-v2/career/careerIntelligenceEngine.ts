/**
 * Unified Career Intelligence Engine (P3E)
 * Connects CanonicalResume, CandidateEvidenceGraph, Directional Skill Adjacency,
 * Occupational Knowledge, Career Transitions, and Development Roadmaps.
 */

import type { CanonicalResume, CareerLevel, DomainCategory } from "../types/index.ts";
import { parseTextOrBuilderInput } from "../parsing/textParser.ts";
import { extractCanonicalResume } from "../extraction/resumeExtractor.ts";
import { buildCandidateEvidenceGraph } from "../intelligence/candidateEvidenceGraph.ts";
import { classifySkillRelationship, extractDynamicSkillsFromText } from "../skills/skillNormalizer.ts";
import { sanitizeUntrustedText } from "../security/inputSanitizer.ts";
import {
  OCCUPATIONAL_KNOWLEDGE_VERSION,
  OCCUPATIONAL_REGISTRY,
  type OccupationDefinition,
} from "./occupationalKnowledge.ts";

export const CAREER_INTELLIGENCE_VERSION = "p3e-career-v1.0.0";

export interface CareerPreferences {
  targetIndustry?: string;
  targetFunction?: DomainCategory;
  targetCareerLevel?: CareerLevel;
  preferredLocation?: string;
  workMode?: "remote" | "hybrid" | "onsite" | "any";
  roleOrientation?: "technical" | "business" | "hybrid";
  trackPreference?: "individual_contributor" | "management" | "any";
  weeklyLearningHours?: number;
  careerInterests?: string[];
}

export interface CandidateCareerProfile {
  profileVersion: string;
  education: string[];
  professionalExperience: string[];
  internshipExperience: string[];
  academicProjects: string[];
  professionalProjects: string[];
  functionalExpertise: string[];
  industryExposure: string[];
  technicalSkills: string[];
  businessSkills: string[];
  leadershipActivities: string[];
  demonstratedAchievements: string[];
  transferableCompetencies: string[];
  professionalQualifications: string[];
  careerLevel: CareerLevel;
  // Strictly separated user-provided preferences & unknown gaps
  userPreferences: CareerPreferences;
  unknownInformation: string[];
  separationNotice: string;
}

export type CareerPathTier =
  | "directly_aligned"
  | "adjacent"
  | "transferable_skill"
  | "requires_additional_preparation"
  | "longer_term_aspirational";

export interface CareerRoleRecommendation {
  occupationId: string;
  title: string;
  functionalDomain: DomainCategory;
  pathTier: CareerPathTier;
  isRegulated: boolean;
  mandatoryQualificationMet: boolean;
  missingMandatoryQualifications: string[];
  typicalResponsibilities: string[];
  demonstratedCompetencies: string[];
  partiallySupportedCompetencies: string[];
  transferableCompetencies: Array<{
    candidateSkill: string;
    targetCompetency: string;
    relationshipNote: string;
  }>;
  missingEvidence: string[];
  evidenceCoverageRatio: number; // Strictly defined evidence coverage (NOT hiring probability)
  coverageDisclaimer: string;
  preparationRequirements: string[];
  careerLevelAppropriate: boolean;
  internationalVsIndiaNotes: string;
  limitations: string[];
}

export interface CareerTransitionAnalysis {
  fromDomain: string;
  toRole: string;
  transferableEvidence: string[];
  responsibilityDifferences: string[];
  missingDomainExperience: string[];
  trainingRequirements: string[];
  intermediateRoles: string[];
  realisticPreparationSteps: string[];
  disclaimer: string;
}

export interface DevelopmentRoadmapMilestone {
  horizon: "short_term" | "medium_term" | "longer_term";
  priority: "high" | "medium" | "standard";
  targetCompetency: string;
  prerequisiteKnowledge: string[];
  existingCompetencies: string[];
  learningObjective: string;
  practicalProjectIdea: string;
  evidenceBuildingActivity: string;
  interviewPreparationFocus: string;
  planningTimeEstimate: string;
}

export interface CareerIntelligenceReport {
  engineVersion: string;
  knowledgeVersion: string;
  candidateProfile: CandidateCareerProfile;
  recommendations: CareerRoleRecommendation[];
  transitionAnalyses: CareerTransitionAnalysis[];
  selectedTargetRole?: string;
  developmentRoadmap: DevelopmentRoadmapMilestone[];
  insufficientEvidenceNotice?: string;
  disclaimer: string;
}

export function buildCandidateCareerProfile(
  resumeInput: string | CanonicalResume,
  preferences: CareerPreferences = {}
): CandidateCareerProfile {
  const canonical: CanonicalResume =
    typeof resumeInput === "string"
      ? extractCanonicalResume(
          parseTextOrBuilderInput({
            kind: "text",
            text: sanitizeUntrustedText(resumeInput).sanitized,
          })
        )
      : resumeInput;

  const education = canonical.education
    .map((e) => [e.degree?.value, e.institution?.value, e.dates?.rawEnd || e.dates?.rawStart].filter(Boolean).join(" — "))
    .filter(Boolean);

  const professionalExperience = canonical.workExperience
    .map((w) => `${w.role.value} at ${w.company.value}${w.bullets.length ? `: ${w.bullets.map((b) => b.value).join("; ")}` : ""}`)
    .filter(Boolean);

  const internshipExperience = canonical.internshipExperience
    .map((w) => `${w.role.value} at ${w.company.value}${w.bullets.length ? `: ${w.bullets.map((b) => b.value).join("; ")}` : ""}`)
    .filter(Boolean);

  const academicProjects = canonical.projects
    .filter((p) => p.isAcademic)
    .map((p) => `${p.name.value}${p.bullets.length ? `: ${p.bullets[0].value}` : ""}`);

  const professionalProjects = canonical.projects
    .filter((p) => !p.isAcademic)
    .map((p) => `${p.name.value}${p.bullets.length ? `: ${p.bullets[0].value}` : ""}`);

  const dynamicSkills = extractDynamicSkillsFromText(canonical.rawText);
  const techSet = new Set([
    ...canonical.technicalSkills.map((s) => s.value),
    ...dynamicSkills,
  ]);
  const technicalSkills = Array.from(techSet);
  const businessSkills = Array.from(
    new Set([...canonical.functionalSkills.map((s) => s.value), ...canonical.softSkills.map((s) => s.value)])
  );

  const leadershipActivities = canonical.leadership.map((l) => `${l.role.value} (${l.organization.value})`);
  const allBullets = [...canonical.workExperience, ...canonical.internshipExperience].flatMap((w) =>
    w.bullets.map((b) => b.value)
  );
  const demonstratedAchievements = allBullets
    .filter((b) => /\d+%|\$|₹|lakh|crore|million|reduced|increased|improved|saved|launched|led/i.test(b))
    .slice(0, 8);

  const professionalQualifications = [
    ...canonical.certifications.map((c) => c.name.value),
    ...canonical.professionalLicenses.map((l) => l.name.value),
  ].filter(Boolean);

  const functionalExpertise = Array.from(
    new Set(
      [...canonical.workExperience, ...canonical.internshipExperience]
        .map((w) => w.role.value)
        .filter((r) => r && r !== "Unspecified Role" && r !== "Professional")
    )
  );

  const careerLevel: CareerLevel =
    canonical.workExperience.length >= 3
      ? "senior"
      : canonical.workExperience.length >= 1
      ? "mid"
      : canonical.internshipExperience.length >= 1 || academicProjects.length >= 1
      ? "graduate"
      : "entry";

  const unknownInformation: string[] = [];
  if (professionalExperience.length === 0 && internshipExperience.length === 0) {
    unknownInformation.push("No structured work or internship history extracted.");
  }
  if (education.length === 0) {
    unknownInformation.push("No formal education or degree details extracted.");
  }
  if (technicalSkills.length === 0 && businessSkills.length === 0) {
    unknownInformation.push("Limited explicit technical or functional skills detected.");
  }

  // Build evidence graph to ensure graph linkage
  buildCandidateEvidenceGraph(canonical, null, []);

  return {
    profileVersion: CAREER_INTELLIGENCE_VERSION,
    education,
    professionalExperience,
    internshipExperience,
    academicProjects,
    professionalProjects,
    functionalExpertise,
    industryExposure: [],
    technicalSkills,
    businessSkills,
    leadershipActivities,
    demonstratedAchievements,
    transferableCompetencies: [...technicalSkills, ...businessSkills].slice(0, 10),
    professionalQualifications,
    careerLevel,
    userPreferences: preferences,
    unknownInformation,
    separationNotice:
      "Verified resume evidence is strictly separated from user-provided preferences and inferred adjacent possibilities. Protected attributes are never inferred or used.",
  };
}

function evaluateOccupationFit(
  occ: OccupationDefinition,
  profile: CandidateCareerProfile,
  rawResumeLower: string
): CareerRoleRecommendation {
  const candidateAllSkills = [...profile.technicalSkills, ...profile.businessSkills, ...profile.functionalExpertise];
  const demonstrated: string[] = [];
  const partiallySupported: string[] = [];
  const transferable: CareerRoleRecommendation["transferableCompetencies"] = [];
  const missing: string[] = [];

  for (const req of occ.requiredCompetencies) {
    const reqLower = req.toLowerCase();
    const directMatch =
      rawResumeLower.includes(reqLower) ||
      candidateAllSkills.some((s) => s.toLowerCase() === reqLower);

    if (directMatch) {
      demonstrated.push(req);
      continue;
    }

    let foundTransfer: { skill: string; note: string } | null = null;
    for (const candSkill of candidateAllSkills) {
      const rel = classifySkillRelationship(candSkill, req);
      if (rel === "exact_equivalence" || rel === "acronym_equivalence") {
        demonstrated.push(req);
        foundTransfer = null;
        break;
      }
      if (rel === "parent_category" || rel === "child_specialization" || rel === "related_competency") {
        foundTransfer = {
          skill: candSkill,
          note: `${candSkill} provides transferable/adjacent familiarity (${rel.replace(/_/g, " ")}), but does not establish full ${req} mastery.`,
        };
      } else if (rel === "competing_tool") {
        foundTransfer = {
          skill: candSkill,
          note: `${candSkill} is a distinct competing tool relative to ${req}; tool-specific training is required.`,
        };
      }
    }

    if (foundTransfer) {
      partiallySupported.push(req);
      transferable.push({
        candidateSkill: foundTransfer.skill,
        targetCompetency: req,
        relationshipNote: foundTransfer.note,
      });
    } else if (!demonstrated.includes(req)) {
      missing.push(req);
    }
  }

  // Check mandatory qualifications (regulated professions)
  const missingMandatoryQualifications = occ.mandatoryQualifications.filter((q) => {
    const qLower = q.toLowerCase();
    const hasQual =
      profile.professionalQualifications.some((pq) => pq.toLowerCase().includes(qLower)) ||
      profile.education.some((ed) => ed.toLowerCase().includes(qLower)) ||
      rawResumeLower.includes(qLower);
    return !hasQual;
  });
  const mandatoryQualificationMet = missingMandatoryQualifications.length === 0;

  const GENERIC_CROSS_DOMAIN_SKILLS = new Set([
    "microsoft excel",
    "excel",
    "reporting",
    "communication",
    "stakeholder management",
    "documentation",
  ]);

  let weightedMatched = 0;
  let totalWeight = 0;
  for (const req of occ.requiredCompetencies) {
    const w = GENERIC_CROSS_DOMAIN_SKILLS.has(req.toLowerCase()) ? 0.4 : 1.5;
    totalWeight += w;
    if (demonstrated.includes(req)) weightedMatched += w;
    else if (partiallySupported.includes(req)) weightedMatched += w * 0.4;
  }

  // Domain & existing job-title alignment bonus
  const titleMatchBonus = profile.functionalExpertise.some((role) =>
    role.toLowerCase().includes(occ.title.toLowerCase().split(" ")[0])
  )
    ? 0.12
    : 0;

  const coverageRatio = Number(
    Math.min(1, weightedMatched / Math.max(1, totalWeight) + titleMatchBonus).toFixed(2)
  );

  let pathTier: CareerPathTier = "longer_term_aspirational";
  if (!mandatoryQualificationMet) {
    pathTier = "requires_additional_preparation";
  } else if (coverageRatio >= 0.65 && demonstrated.length >= 2) {
    pathTier = "directly_aligned";
  } else if (coverageRatio >= 0.4) {
    pathTier = "adjacent";
  } else if (transferable.length > 0 || demonstrated.length >= 1) {
    pathTier = "transferable_skill";
  }

  const limitations: string[] = [];
  if (!mandatoryQualificationMet) {
    limitations.push(
      `Regulated or qualification-gated role: missing mandatory qualification (${missingMandatoryQualifications.join(", ")}). Not immediately accessible without it.`
    );
  }
  if (missing.length > 0) {
    limitations.push(`Missing resume evidence for: ${missing.join(", ")} (missing evidence does not prove inability if unrecorded).`);
  }

  return {
    occupationId: occ.occupationId,
    title: occ.title,
    functionalDomain: occ.functionalDomain,
    pathTier,
    isRegulated: occ.isRegulated,
    mandatoryQualificationMet,
    missingMandatoryQualifications,
    typicalResponsibilities: occ.typicalResponsibilities,
    demonstratedCompetencies: demonstrated,
    partiallySupportedCompetencies: partiallySupported,
    transferableCompetencies: transferable,
    missingEvidence: missing,
    evidenceCoverageRatio: coverageRatio,
    coverageDisclaimer:
      "Evidence coverage reflects documented resume skills vs. occupational requirements — NOT a hiring probability or live job vacancy count.",
    preparationRequirements: [
      ...missingMandatoryQualifications.map((q) => `Obtain required qualification: ${q}`),
      ...missing.slice(0, 3).map((m) => `Build documented evidence in ${m}`),
    ],
    careerLevelAppropriate: occ.careerLevels.includes(profile.careerLevel),
    internationalVsIndiaNotes: occ.internationalVsIndiaNotes,
    limitations,
  };
}

export function buildDevelopmentRoadmap(
  targetRole: CareerRoleRecommendation,
  profile: CandidateCareerProfile,
  weeklyHours = 6
): DevelopmentRoadmapMilestone[] {
  const milestones: DevelopmentRoadmapMilestone[] = [];
  const gaps = [...targetRole.missingMandatoryQualifications, ...targetRole.missingEvidence];

  gaps.slice(0, 6).forEach((gap, idx) => {
    const horizon: DevelopmentRoadmapMilestone["horizon"] =
      idx < 2 ? "short_term" : idx < 4 ? "medium_term" : "longer_term";
    const weeks = horizon === "short_term" ? 2 : horizon === "medium_term" ? 6 : 12;
    milestones.push({
      horizon,
      priority: idx < 2 ? "high" : idx < 4 ? "medium" : "standard",
      targetCompetency: gap,
      prerequisiteKnowledge: profile.demonstratedAchievements.slice(0, 1).length
        ? ["Existing analytical & reporting workflow"]
        : profile.technicalSkills.slice(0, 2),
      existingCompetencies: targetRole.demonstratedCompetencies.slice(0, 3),
      learningObjective: `Build verifiable applied proficiency in ${gap} relevant to ${targetRole.title}.`,
      practicalProjectIdea: `Create a portfolio case study demonstrating ${gap} using realistic public or synthetic data.`,
      evidenceBuildingActivity: `Document measurable deliverables from your ${gap} project in STAR format on your resume.`,
      interviewPreparationFocus: `Prepare concise explanations of how ${gap} complements your existing ${targetRole.demonstratedCompetencies[0] || "core"} experience.`,
      planningTimeEstimate: `~${weeks} weeks at ${weeklyHours} hrs/week (planning estimate, not a guarantee)`,
    });
  });

  return milestones;
}

export function analyzeCareerIntelligence(input: {
  resumeText: string | CanonicalResume;
  preferences?: CareerPreferences;
  selectedOccupationId?: string;
}): CareerIntelligenceReport {
  const rawLower =
    typeof input.resumeText === "string"
      ? input.resumeText.toLowerCase()
      : input.resumeText.rawText.toLowerCase();

  const profile = buildCandidateCareerProfile(input.resumeText, input.preferences);

  const scored = OCCUPATIONAL_REGISTRY.map((occ) => evaluateOccupationFit(occ, profile, rawLower)).sort(
    (a, b) => {
      // Regulated roles with unmet mandatory qualifications never outrank directly aligned non-regulated roles
      if (a.mandatoryQualificationMet !== b.mandatoryQualificationMet) {
        return a.mandatoryQualificationMet ? -1 : 1;
      }
      const prefMatchA =
        input.preferences?.targetFunction && a.functionalDomain === input.preferences.targetFunction ? 0.15 : 0;
      const prefMatchB =
        input.preferences?.targetFunction && b.functionalDomain === input.preferences.targetFunction ? 0.15 : 0;
      return b.evidenceCoverageRatio + prefMatchB - (a.evidenceCoverageRatio + prefMatchA);
    }
  );

  const topTarget =
    scored.find((r) => r.occupationId === input.selectedOccupationId) ||
    scored.find((r) => r.mandatoryQualificationMet) ||
    scored[0];

  const transitionAnalyses: CareerTransitionAnalysis[] = scored
    .filter((r) => r.pathTier === "adjacent" || r.pathTier === "transferable_skill")
    .slice(0, 3)
    .map((r) => ({
      fromDomain: profile.functionalExpertise[0] || "Current Background",
      toRole: r.title,
      transferableEvidence: r.transferableCompetencies.map((t) => `${t.candidateSkill} -> ${t.targetCompetency}: ${t.relationshipNote}`),
      responsibilityDifferences: r.typicalResponsibilities,
      missingDomainExperience: r.missingEvidence,
      trainingRequirements: r.preparationRequirements,
      intermediateRoles: scored.filter((s) => s.pathTier === "directly_aligned").slice(0, 2).map((s) => s.title),
      realisticPreparationSteps: [
        ...r.preparationRequirements,
        "Validate role expectations against live job descriptions using ATS Engine 2.1.0.",
      ],
      disclaimer: "Transition feasibility depends on individual preparation and employer criteria; success is not guaranteed.",
    }));

  const roadmap = topTarget
    ? buildDevelopmentRoadmap(topTarget, profile, input.preferences?.weeklyLearningHours || 6)
    : [];

  const insufficientEvidenceNotice =
    profile.technicalSkills.length === 0 && profile.professionalExperience.length === 0
      ? "Insufficient resume evidence detected. Add work experience, projects, education, or skills to generate stronger career alignments."
      : undefined;

  return {
    engineVersion: CAREER_INTELLIGENCE_VERSION,
    knowledgeVersion: OCCUPATIONAL_KNOWLEDGE_VERSION,
    candidateProfile: profile,
    recommendations: scored.slice(0, 10),
    transitionAnalyses,
    selectedTargetRole: topTarget?.title,
    developmentRoadmap: roadmap,
    insufficientEvidenceNotice,
    disclaimer:
      "Career Intelligence evaluates documented evidence against ESCO/O*NET/NCS-aligned occupational definitions. Suggested roles are not live job openings, salary benchmarks, or hiring probabilities.",
  };
}
