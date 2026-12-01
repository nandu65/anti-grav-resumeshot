/**
 * Centralized AI Model Configuration & Accounting Registry (P3B)
 * Supports capability checks, fallback chains, model-specific pricing,
 * and thinking-token accounting (`usageMetadata.thoughtsTokenCount`).
 */

export type AiTaskCapability =
  | "structured_json"
  | "evidence_matching"
  | "resume_tailoring"
  | "lightweight_extraction";

export interface ModelSpec {
  id: string;
  provider: "gemini" | "lovable_gateway";
  supportsStructuredJson: boolean;
  supportsThinkingTokens: boolean;
  capabilities: AiTaskCapability[];
  inputUsdPer1M: number;
  outputUsdPer1M: number;
  thinkingUsdPer1M: number;
  maxContextTokens: number;
  fallbackModel?: string;
}

export const AI_MODEL_REGISTRY: Record<string, ModelSpec> = {
  "gemini-3-flash-preview": {
    id: "gemini-3-flash-preview",
    provider: "gemini",
    supportsStructuredJson: true,
    supportsThinkingTokens: true,
    capabilities: ["structured_json", "evidence_matching", "resume_tailoring", "lightweight_extraction"],
    inputUsdPer1M: 0.30,
    outputUsdPer1M: 2.50,
    thinkingUsdPer1M: 2.50,
    maxContextTokens: 1_000_000,
    fallbackModel: "gemini-flash-latest",
  },
  "gemini-flash-latest": {
    id: "gemini-flash-latest",
    provider: "gemini",
    supportsStructuredJson: true,
    supportsThinkingTokens: true,
    capabilities: ["structured_json", "evidence_matching", "resume_tailoring", "lightweight_extraction"],
    inputUsdPer1M: 0.30,
    outputUsdPer1M: 2.50,
    thinkingUsdPer1M: 2.50,
    maxContextTokens: 1_000_000,
  },
  "gemini-2.5-pro": {
    id: "gemini-2.5-pro",
    provider: "gemini",
    supportsStructuredJson: true,
    supportsThinkingTokens: true,
    capabilities: ["structured_json", "evidence_matching", "resume_tailoring"],
    inputUsdPer1M: 1.25,
    outputUsdPer1M: 10.0,
    thinkingUsdPer1M: 10.0,
    maxContextTokens: 1_000_000,
    fallbackModel: "gemini-3-flash-preview",
  },
};

export const DEFAULT_AI_MODEL_ID = "gemini-3-flash-preview";

export function resolveModelForCapability(
  capability: AiTaskCapability,
  requestedModel?: string
): ModelSpec {
  const clean = (requestedModel || DEFAULT_AI_MODEL_ID).replace(/^google\//, "");
  const spec = AI_MODEL_REGISTRY[clean];
  if (spec && spec.capabilities.includes(capability)) return spec;
  return AI_MODEL_REGISTRY[DEFAULT_AI_MODEL_ID];
}

export function computeModelCostInr(
  modelId: string,
  inputTokens: number,
  outputTokens: number,
  thinkingTokens = 0,
  usdToInr = 83
): number {
  const clean = modelId.replace(/^google\//, "");
  const spec = AI_MODEL_REGISTRY[clean] ?? AI_MODEL_REGISTRY[DEFAULT_AI_MODEL_ID];
  const usd =
    (inputTokens / 1_000_000) * spec.inputUsdPer1M +
    (outputTokens / 1_000_000) * spec.outputUsdPer1M +
    (thinkingTokens / 1_000_000) * spec.thinkingUsdPer1M;
  return Number((usd * usdToInr).toFixed(6));
}
