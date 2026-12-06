import { z } from "zod";
import { computeGeminiCostInr, type AiEnrichmentProvider } from "./geminiEnrichment.ts";
import { PROMPT_TEMPLATES, type AiTaskType } from "./promptTemplates.ts";
import type { RequirementMatch } from "../types/analysis.ts";
import type { StructuredJobDescription } from "../types/jobDescription.ts";
import type { ExperienceAnalysis } from "../types/analysis.ts";

export const StructuredAiClaimSchema = z.object({
  claimId: z.string(),
  requirementText: z.string(),
  proposedClassification: z.enum([
    "contextually_supported",
    "transferable_related",
    "mentioned_without_evidence",
    "missing_evidence",
    "uncertain",
  ]),
  resumeExcerpt: z.string(),
  sourceSection: z.string().default("experience"),
  confidence: z.number().min(0).max(1),
  rationale: z.string(),
  isNegatedOrAspirational: z.boolean().default(false),
});
export type StructuredAiClaim = z.infer<typeof StructuredAiClaimSchema>;

export const StructuredAiEnrichmentSchema = z.object({
  unseenSkillsExtracted: z.array(z.string()).default([]),
  complexQualificationNotes: z.array(z.string()).default([]),
  contextualEvidenceNotes: z.array(z.string()).default([]),
  negationOrAmbiguityFlags: z.array(z.string()).default([]),
  groundedRecommendations: z.array(z.string()).default([]),
  structuredClaims: z.array(StructuredAiClaimSchema).default([]),
});
export type StructuredAiEnrichment = z.infer<typeof StructuredAiEnrichmentSchema>;

export type AiErrorCategory =
  | "none"
  | "provider_unavailable"
  | "timeout"
  | "rate_limited"
  | "invalid_schema"
  | "auth_error"
  | "network_error";

export interface RoutingDecision {
  task: AiTaskType | "deterministic_core";
  mode: "deterministic" | "ai_escalated" | "skipped";
  reason: string;
  model?: string;
}

export interface UnifiedAiExecutionTelemetry {
  providerAvailable: boolean;
  aiEscalated: boolean;
  aiUsed: boolean;
  aiFallbackUsed: boolean;
  errorCategory: AiErrorCategory;
  retriesAttempted: number;
  modelUsed: string | null;
  inputTokens: number;
  outputTokens: number;
  estimatedCostInr: number;
  routingDecisions: RoutingDecision[];
}

export interface TaskRoutingInput {
  jd: StructuredJobDescription | null;
  deterministicMatches: RequirementMatch[];
  experience: ExperienceAnalysis;
  unseenSkillCount: number;
  hasProvider: boolean;
}

/**
 * Deterministic-first task router:
 * - Exact skills, synonyms, dates, diagnostics, and numeric scores ALWAYS stay deterministic.
 * - Escalates to AI selectively only for ambiguous/unfamiliar/career-switcher cases.
 */
export function routeAnalysisTasks(input: TaskRoutingInput): {
  shouldEscalate: boolean;
  selectedTasks: AiTaskType[];
  decisions: RoutingDecision[];
} {
  const decisions: RoutingDecision[] = [
    {
      task: "deterministic_core",
      mode: "deterministic",
      reason: "Exact skill matching, validated synonyms, date math, diagnostics, eligibility rules, and final numeric scoring always execute deterministically.",
    },
  ];

  const selectedTasks: AiTaskType[] = [];
  const ambiguousMatches = input.deterministicMatches.filter(
    (m) => m.classification === "uncertain" || m.classification === "partially_matched" || m.classification === "transferable_related"
  );

  if (input.unseenSkillCount > 0) {
    selectedTasks.push("skill_normalization");
    decisions.push({
      task: "skill_normalization",
      mode: input.hasProvider ? "ai_escalated" : "skipped",
      reason: `Detected ${input.unseenSkillCount} unfamiliar dynamic JD skill(s) beyond curated taxonomy.`,
      model: PROMPT_TEMPLATES.skill_normalization.recommendedModel,
    });
  }

  if (ambiguousMatches.length > 0) {
    selectedTasks.push("contextual_evidence_matching");
    decisions.push({
      task: "contextual_evidence_matching",
      mode: input.hasProvider ? "ai_escalated" : "skipped",
      reason: `${ambiguousMatches.length} requirement(s) classified as partial/transferable/uncertain after deterministic matching.`,
      model: PROMPT_TEMPLATES.contextual_evidence_matching.recommendedModel,
    });
  }

  if (input.experience.inferredCareerLevel === "career_switcher") {
    selectedTasks.push("experience_reasoning");
    decisions.push({
      task: "experience_reasoning",
      mode: input.hasProvider ? "ai_escalated" : "skipped",
      reason: "Career-switcher profile benefits from transferable competency & scope interpretation.",
      model: PROMPT_TEMPLATES.experience_reasoning.recommendedModel,
    });
  }

  if (input.jd && (input.jd.educationRequirements.length > 0 || input.jd.explicitEligibility.length > 0) && input.experience.eligibilityMet === null) {
    selectedTasks.push("qualification_interpretation");
    decisions.push({
      task: "qualification_interpretation",
      mode: input.hasProvider ? "ai_escalated" : "skipped",
      reason: "Complex qualification or unconfirmed eligibility condition detected.",
      model: PROMPT_TEMPLATES.qualification_interpretation.recommendedModel,
    });
  }

  return {
    shouldEscalate: input.hasProvider && selectedTasks.length > 0,
    selectedTasks,
    decisions,
  };
}

export function classifyAiError(err: unknown): AiErrorCategory {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  if (msg.includes("timed out") || msg.includes("abort")) return "timeout";
  if (msg.includes("429") || msg.includes("rate limit")) return "rate_limited";
  if (msg.includes("401") || msg.includes("403") || msg.includes("api key")) return "auth_error";
  if (msg.includes("json") || msg.includes("zod") || msg.includes("parse")) return "invalid_schema";
  return "network_error";
}

export interface UnifiedAiCallOptions {
  provider?: AiEnrichmentProvider;
  redactedResumeText: string;
  redactedJdText: string;
  timeoutMs?: number;
  maxRetries?: number;
  maxInputChars?: number;
  routingDecisions: RoutingDecision[];
  shouldEscalate: boolean;
}

export async function executeUnifiedAiEnrichment(opts: UnifiedAiCallOptions): Promise<{
  enrichment: StructuredAiEnrichment | null;
  telemetry: UnifiedAiExecutionTelemetry;
}> {
  const baseTelemetry: UnifiedAiExecutionTelemetry = {
    providerAvailable: Boolean(opts.provider),
    aiEscalated: opts.shouldEscalate,
    aiUsed: false,
    aiFallbackUsed: false,
    errorCategory: opts.provider ? "none" : "provider_unavailable",
    retriesAttempted: 0,
    modelUsed: null,
    inputTokens: 0,
    outputTokens: 0,
    estimatedCostInr: 0,
    routingDecisions: opts.routingDecisions,
  };

  if (!opts.provider || !opts.shouldEscalate) {
    return { enrichment: null, telemetry: baseTelemetry };
  }

  const maxChars = opts.maxInputChars ?? 16000;
  const boundedResume = opts.redactedResumeText.slice(0, maxChars);
  const boundedJd = opts.redactedJdText.slice(0, Math.min(10000, maxChars));
  const maxRetries = Math.min(2, opts.maxRetries ?? 1);
  const timeoutMs = opts.timeoutMs ?? 7000;

  let lastCategory: AiErrorCategory = "none";
  let retries = 0;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const aiPromise = opts.provider.enrichAnalysis({
        redactedResumeText: boundedResume,
        redactedJdText: boundedJd,
        timeoutMs,
      });
      const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("AI enrichment timed out")), timeoutMs);
      });
      const res = await Promise.race([aiPromise, timeoutPromise]).finally(() => {
        if (timer !== undefined) clearTimeout(timer);
      });

      const parsed = StructuredAiEnrichmentSchema.safeParse(res.enrichment ?? {});
      if (!parsed.success) {
        lastCategory = "invalid_schema";
        break;
      }

      const modelUsed = res.model ?? "gemini-3-flash-preview";
      const costInr =
        res.costInr > 0
          ? res.costInr
          : computeGeminiCostInr(modelUsed, res.inputTokens, res.outputTokens);

      return {
        enrichment: parsed.data,
        telemetry: {
          ...baseTelemetry,
          aiUsed: true,
          aiFallbackUsed: false,
          errorCategory: "none",
          retriesAttempted: retries,
          modelUsed,
          inputTokens: res.inputTokens,
          outputTokens: res.outputTokens,
          estimatedCostInr: costInr,
        },
      };
    } catch (err) {
      lastCategory = classifyAiError(err);
      if (lastCategory === "rate_limited" && attempt < maxRetries) {
        retries++;
        continue;
      }
      break;
    }
  }

  return {
    enrichment: null,
    telemetry: {
      ...baseTelemetry,
      aiUsed: false,
      aiFallbackUsed: true,
      errorCategory: lastCategory,
      retriesAttempted: retries,
    },
  };
}
