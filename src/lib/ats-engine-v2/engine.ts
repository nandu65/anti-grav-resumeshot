import {
  ATS_ENGINE_V2_VERSION,
  CANONICAL_SCHEMA_VERSION,
  type CanonicalResume,
} from "./types/canonical";
import { AtsEngineV2ResultSchema, type AtsEngineV2Result } from "./types/analysis";
import { parseDocumentInput } from "./parsing/documentParser";
import { runDocumentDiagnostics } from "./diagnostics/documentDiagnostics";
import { extractCanonicalResume } from "./extraction/resumeExtractor";
import { extractStructuredJobDescription } from "./extraction/jdExtractor";
import { runHybridMatching } from "./skills/matchingEngine";
import { analyzeExperienceAndQualifications } from "./experience/experienceAnalyzer";
import { analyzeWritingQuality } from "./writing/writingAnalyzer";
import { computeJobCompatibilityScore } from "./scoring/jobCompatibilityScorer";
import { computeAtsReadinessScore } from "./scoring/atsReadinessScorer";
import { computeRecruiterQualityScore } from "./scoring/recruiterQualityScorer";
import { generatePrioritizedRecommendations } from "./recommendations/recommendationEngine";
import { globalAnalysisCache, UserIsolatedAnalysisCache } from "./caching/analysisCache";
import { redactPiiForAi, sanitizeUntrustedText, validateJdInput } from "./security/inputSanitizer";

export interface AiEnrichmentProvider {
  enrichAnalysis(payload: {
    redactedResumeText: string;
    redactedJdText: string;
    timeoutMs: number;
  }): Promise<{
    summaryNote?: string;
    inputTokens: number;
    outputTokens: number;
    costInr: number;
  }>;
}

export interface AnalyzeV2Request {
  userId: string;
  input:
    | { kind: "file"; file: File }
    | { kind: "buffer"; buffer: ArrayBuffer | Uint8Array; fileName: string }
    | { kind: "text"; text: string; fileName?: string }
    | { kind: "builder"; data: Record<string, unknown> };
  jobDescription?: string;
  aiProvider?: AiEnrichmentProvider;
  aiTimeoutMs?: number;
  bypassCache?: boolean;
  cache?: UserIsolatedAnalysisCache;
}

export function isAtsEngineV2FeatureEnabled(): boolean {
  try {
    const metaEnv = (import.meta as unknown as { env?: Record<string, string> })?.env;
    if (metaEnv && metaEnv.VITE_ATS_ENGINE_V2_ENABLED === "true") return true;
  } catch {
    // ignore in non-vite environments
  }
  if (typeof process !== "undefined" && process.env?.VITE_ATS_ENGINE_V2_ENABLED === "true") {
    return true;
  }
  return false;
}

function generateAnalysisId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `ats2_${crypto.randomUUID()}`;
  }
  return `ats2_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export async function runAtsEngineV2(req: AnalyzeV2Request): Promise<AtsEngineV2Result> {
  const startedAt = Date.now();
  const cache = req.cache ?? globalAnalysisCache;

  const { sanitizedJd, injectionAttemptDetected: jdInjection } = validateJdInput(req.jobDescription);
  const analysisMode: AtsEngineV2Result["analysisMode"] = sanitizedJd.trim().length > 0 ? "jd_targeted" : "general_audit";

  const execute = async (): Promise<AtsEngineV2Result> => {
    const parsedDoc = await parseDocumentInput(req.input);

    // Sanitize raw text against prompt injection while keeping original for deterministic diagnostics
    const { sanitized: safeResumeText, injectionAttemptDetected: resumeInjection } = sanitizeUntrustedText(
      parsedDoc.rawText
    );
    const sanitizedDoc = {
      ...parsedDoc,
      rawText: safeResumeText,
    };

    const canonicalResume: CanonicalResume = extractCanonicalResume(sanitizedDoc);
    const diagnostics = runDocumentDiagnostics(sanitizedDoc, canonicalResume);
    const structuredJd = analysisMode === "jd_targeted" ? extractStructuredJobDescription(sanitizedJd) : null;

    const requirementMatches =
      structuredJd && diagnostics.status !== "unreadable"
        ? runHybridMatching(canonicalResume, structuredJd)
        : [];

    const experienceAnalysis = analyzeExperienceAndQualifications(canonicalResume, structuredJd);
    const writingAnalysis = analyzeWritingQuality(canonicalResume);

    // Three independent deterministic scoring engines
    const jobCompatibility = computeJobCompatibilityScore(
      structuredJd,
      requirementMatches,
      experienceAnalysis,
      diagnostics
    );
    const atsReadiness = computeAtsReadinessScore(canonicalResume, diagnostics);
    const recruiterQuality = computeRecruiterQualityScore(
      canonicalResume,
      writingAnalysis,
      experienceAnalysis,
      diagnostics
    );

    const missingMandatoryRequirements = requirementMatches.filter(
      (m) => m.requirement.priority === "mandatory" && m.classification === "missing_evidence"
    );

    const recommendations = generatePrioritizedRecommendations(
      diagnostics,
      requirementMatches,
      experienceAnalysis,
      writingAnalysis
    );

    // Selective AI enrichment with timeout, retry limit (1), PII redaction, and graceful fallback
    let aiUsed = false;
    let aiFallbackUsed = false;
    let inputTokens = 0;
    let outputTokens = 0;
    let estimatedCostInr = 0;
    const limitations: string[] = [];

    if (resumeInjection || jdInjection) {
      limitations.push("Potential prompt-injection pattern was detected and neutralized in input text.");
    }
    if (diagnostics.status === "unreadable") {
      limitations.push("Document is unreadable; qualification matching and Job Compatibility scoring were skipped.");
    }

    if (req.aiProvider && diagnostics.status !== "unreadable") {
      const timeoutMs = req.aiTimeoutMs ?? 8000;
      try {
        const aiPromise = req.aiProvider.enrichAnalysis({
          redactedResumeText: redactPiiForAi(safeResumeText).slice(0, 18000),
          redactedJdText: redactPiiForAi(sanitizedJd).slice(0, 10000),
          timeoutMs,
        });
        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("AI enrichment timed out")), timeoutMs)
        );
        const aiRes = await Promise.race([aiPromise, timeoutPromise]);
        aiUsed = true;
        inputTokens = aiRes.inputTokens;
        outputTokens = aiRes.outputTokens;
        estimatedCostInr = aiRes.costInr;
      } catch {
        aiFallbackUsed = true;
        limitations.push("AI qualitative enrichment unavailable or timed out; deterministic analysis returned.");
      }
    }

    const overallConfidence = Number(
      (
        (diagnostics.parseConfidence +
          (jobCompatibility ? jobCompatibility.confidence : atsReadiness.confidence) +
          recruiterQuality.confidence) /
        3
      ).toFixed(2)
    );

    const result: AtsEngineV2Result = {
      analysisId: generateAnalysisId(),
      engineVersion: ATS_ENGINE_V2_VERSION,
      schemaVersion: CANONICAL_SCHEMA_VERSION,
      analysisMode,
      scores: {
        jobCompatibility,
        atsReadiness,
        recruiterQuality,
      },
      missingMandatoryRequirements,
      requirementMatches,
      canonicalResume,
      structuredJd,
      experienceAnalysis,
      documentDiagnostics: diagnostics,
      writingAnalysis,
      recommendations,
      overallConfidence,
      limitations,
      performance: {
        totalDurationMs: Math.max(1, Date.now() - startedAt),
        aiUsed,
        aiFallbackUsed,
        cacheHit: false,
        inputTokens,
        outputTokens,
        estimatedCostInr,
      },
    };

    return AtsEngineV2ResultSchema.parse(result);
  };

  if (req.bypassCache) {
    return execute();
  }

  const fingerprint =
    req.input.kind === "text"
      ? req.input.text
      : req.input.kind === "builder"
        ? JSON.stringify(req.input.data)
        : req.input.kind === "file"
          ? `${req.input.file.name}:${req.input.file.size}:${req.input.file.lastModified}`
          : `${req.input.fileName}:${req.input.buffer.byteLength}`;

  const cacheKey = cache.buildKey(req.userId, fingerprint, sanitizedJd);
  return cache.deduplicate(cacheKey, req.userId, execute);
}
