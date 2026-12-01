import { z } from "zod";
import { CanonicalResumeSchema } from "./canonical.ts";
import { DocumentDiagnosticsSchema } from "./diagnostics.ts";
import { JobRequirementSchema, StructuredJobDescriptionSchema } from "./jobDescription.ts";

export const MatchClassificationEnum = z.enum([
  "direct_match",
  "equivalent_match",
  "contextually_supported",
  "transferable_related",
  "partially_matched",
  "mentioned_without_evidence",
  "missing_evidence",
  "uncertain",
  "not_applicable",
]);
export type MatchClassification = z.infer<typeof MatchClassificationEnum>;

export const RequirementMatchSchema = z.object({
  requirementId: z.string(),
  requirement: JobRequirementSchema,
  classification: MatchClassificationEnum,
  confidence: z.number().min(0).max(1),
  resumeEvidence: z.array(
    z.object({
      text: z.string(),
      sourceSection: z.string(),
      matchLayer: z.enum([
        "exact_normalized",
        "validated_synonym",
        "acronym",
        "multi_word_phrase",
        "contextual",
        "semantic_similarity",
        "experience_evidence",
        "qualification_verification",
      ]),
      isNegatedOrAspirational: z.boolean().default(false),
    })
  ),
  explanation: z.string(),
  scoreContribution: z.number(),
  maxContribution: z.number(),
});
export type RequirementMatch = z.infer<typeof RequirementMatchSchema>;

export const ScoreSubcomponentSchema = z.object({
  key: z.string(),
  label: z.string(),
  earned: z.number(),
  max: z.number(),
  weight: z.number(),
  applicable: z.boolean(),
  detail: z.string(),
});
export type ScoreSubcomponent = z.infer<typeof ScoreSubcomponentSchema>;

export const IndependentScoreSchema = z.object({
  score: z.number().min(0).max(100),
  configVersion: z.string(),
  confidence: z.number().min(0).max(1),
  unavailableReason: z.string().nullable().optional(),
  subcomponents: z.array(ScoreSubcomponentSchema),
  limitations: z.array(z.string()),
});
export type IndependentScore = z.infer<typeof IndependentScoreSchema>;

export const ExperienceAnalysisSchema = z.object({
  totalExperienceMonths: z.number().nonnegative(),
  relevantExperienceMonths: z.number().nonnegative(),
  internshipMonths: z.number().nonnegative(),
  overlappingMonthsDeduplicated: z.number().nonnegative(),
  inferredCareerLevel: z.enum([
    "student_fresher",
    "intern",
    "entry",
    "mid",
    "senior",
    "manager",
    "executive",
    "career_switcher",
  ]),
  roleTitleInflationDetected: z.boolean(),
  educationAlignment: z.enum(["exceeds", "meets", "equivalent", "partial", "missing", "not_applicable"]),
  certificationAlignment: z.enum(["all_met", "partial", "missing", "not_applicable"]),
  eligibilityMet: z.boolean().nullable(),
  notes: z.array(z.string()),
});
export type ExperienceAnalysis = z.infer<typeof ExperienceAnalysisSchema>;

export const BulletFeedbackSchema = z.object({
  section: z.string(),
  originalBullet: z.string(),
  issues: z.array(
    z.enum([
      "vague_responsibility",
      "weak_achievement",
      "repeated_action_verb",
      "excessive_buzzwords",
      "unnecessary_repetition",
      "unclear_abbreviation",
      "grammar_issue",
      "inconsistent_tense",
      "excessively_long",
      "missing_context",
      "opportunity_for_outcome",
    ])
  ),
  detectedMetrics: z.array(
    z.object({
      type: z.enum([
        "currency",
        "percentage",
        "volume",
        "time_saved",
        "cost_reduction",
        "team_size",
        "transaction_count",
        "process_improvement",
        "qualitative_result",
      ]),
      rawText: z.string(),
    })
  ),
  explanation: z.string(),
  truthfulSuggestion: z.string(),
});
export type BulletFeedback = z.infer<typeof BulletFeedbackSchema>;

export const WritingAnalysisSchema = z.object({
  totalBulletsAnalyzed: z.number().int().nonnegative(),
  strongActionVerbRatio: z.number().min(0).max(1),
  quantifiedOrQualitativeImpactRatio: z.number().min(0).max(1),
  averageBulletWordCount: z.number().nonnegative(),
  repeatedActionVerbs: z.array(z.object({ verb: z.string(), count: z.number().int() })),
  buzzwordsFound: z.array(z.string()),
  tenseConsistency: z.enum(["consistent", "mixed", "not_applicable"]),
  bulletFeedback: z.array(BulletFeedbackSchema),
});
export type WritingAnalysis = z.infer<typeof WritingAnalysisSchema>;

export const RecommendationCategoryEnum = z.enum([
  "document_problem",
  "missing_mandatory",
  "underrepresented_experience",
  "missing_preferred",
  "writing_improvement",
  "formatting_improvement",
  "transferable_skill",
  "skill_development",
]);
export type RecommendationCategory = z.infer<typeof RecommendationCategoryEnum>;

export const PrioritizedRecommendationSchema = z.object({
  id: z.string(),
  priority: z.number().int().min(1).max(100),
  category: RecommendationCategoryEnum,
  actionType: z.enum(["improve_wording", "fix_document", "acquire_qualification", "confirm_with_user"]),
  title: z.string(),
  explanation: z.string(),
  suggestedAction: z.string(),
  requiresUserConfirmation: z.boolean(),
});
export type PrioritizedRecommendation = z.infer<typeof PrioritizedRecommendationSchema>;

export const MandatoryEligibilityStatusEnum = z.enum([
  "eligible",
  "missing_mandatory",
  "unconfirmed",
  "not_applicable",
]);
export type MandatoryEligibilityStatus = z.infer<typeof MandatoryEligibilityStatusEnum>;

export const AtsEngineV2ResultSchema = z.object({
  analysisId: z.string(),
  engineVersion: z.string(),
  schemaVersion: z.string(),
  analysisMode: z.enum(["jd_targeted", "general_audit"]),
  mandatoryEligibilityStatus: MandatoryEligibilityStatusEnum,
  scores: z.object({
    jobCompatibility: IndependentScoreSchema.nullable(),
    atsReadiness: IndependentScoreSchema,
    recruiterQuality: IndependentScoreSchema.nullable(),
  }),
  missingMandatoryRequirements: z.array(RequirementMatchSchema),
  requirementMatches: z.array(RequirementMatchSchema),
  canonicalResume: CanonicalResumeSchema,
  structuredJd: StructuredJobDescriptionSchema.nullable(),
  experienceAnalysis: ExperienceAnalysisSchema,
  documentDiagnostics: DocumentDiagnosticsSchema,
  writingAnalysis: WritingAnalysisSchema,
  recommendations: z.array(PrioritizedRecommendationSchema),
  overallConfidence: z.number().min(0).max(1),
  isConfidenceCalibrated: z.boolean().default(false),
  confidenceBasis: z.string().optional(),
  limitations: z.array(z.string()),
  evidenceGraphSummary: z
    .object({
      totalNodes: z.number().int().nonnegative(),
      totalEdges: z.number().int().nonnegative(),
      leadershipFactCount: z.number().int().nonnegative(),
      outcomeFactCount: z.number().int().nonnegative(),
      processImprovementCount: z.number().int().nonnegative(),
    })
    .optional(),
  aiIntelligence: z
    .object({
      mode: z.enum(["deterministic_only", "hybrid_ai_enriched"]),
      modelUsed: z.string().nullable(),
      errorCategory: z.string(),
      unsupportedInferenceRate: z.number().min(0).max(1),
      routingDecisions: z.array(
        z.object({
          task: z.string(),
          mode: z.enum(["deterministic", "ai_escalated", "skipped"]),
          reason: z.string(),
          model: z.string().optional(),
        })
      ),
      validationAudit: z.array(
        z.object({
          claimId: z.string(),
          requirementText: z.string(),
          decision: z.enum(["accepted", "rejected", "downgraded_to_uncertain"]),
          reason: z.string(),
        })
      ),
    })
    .optional(),
  performance: z.object({
    totalDurationMs: z.number().nonnegative(),
    aiUsed: z.boolean(),
    aiFallbackUsed: z.boolean(),
    cacheHit: z.boolean(),
    inputTokens: z.number().int().nonnegative(),
    outputTokens: z.number().int().nonnegative(),
    estimatedCostInr: z.number().nonnegative(),
  }),
});
export type AtsEngineV2Result = z.infer<typeof AtsEngineV2ResultSchema>;
