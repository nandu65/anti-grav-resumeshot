import {
  ATS_ENGINE_V2_VERSION,
  CANONICAL_SCHEMA_VERSION,
  type CanonicalResume,
} from "./types/canonical.ts";
import {
  AtsEngineV2ResultSchema,
  type AtsEngineV2Result,
  type MandatoryEligibilityStatus,
} from "./types/analysis.ts";
import { parseTextOrBuilderInput, type ParsedDocument } from "./parsing/textParser.ts";
import { runDocumentDiagnostics } from "./diagnostics/documentDiagnostics.ts";
import { extractCanonicalResume } from "./extraction/resumeExtractor.ts";
import { extractStructuredJobDescription } from "./extraction/jdExtractor.ts";
import { runHybridMatching } from "./skills/matchingEngine.ts";
import { analyzeExperienceAndQualifications } from "./experience/experienceAnalyzer.ts";
import { analyzeWritingQuality } from "./writing/writingAnalyzer.ts";
import { computeJobCompatibilityScore } from "./scoring/jobCompatibilityScorer.ts";
import { computeAtsReadinessScore } from "./scoring/atsReadinessScorer.ts";
import { computeRecruiterQualityScore } from "./scoring/recruiterQualityScorer.ts";
import { generatePrioritizedRecommendations } from "./recommendations/recommendationEngine.ts";
import { globalAnalysisCache, UserIsolatedAnalysisCache } from "./caching/analysisCache.ts";
import { redactPiiForAi, sanitizeUntrustedText, validateJdInput } from "./security/inputSanitizer.ts";
import type { AiEnrichmentProvider } from "./ai/geminiEnrichment.ts";

export interface AnalyzeCoreRequest {
  userId: string;
  input:
    | { kind: "parsed"; document: ParsedDocument }
    | { kind: "text"; text: string; fileName?: string }
    | { kind: "builder"; data: Record<string, unknown> };
  jobDescription?: string;
  aiProvider?: AiEnrichmentProvider;
  aiConfigVersion?: string;
  aiTimeoutMs?: number;
  bypassCache?: boolean;
  cache?: UserIsolatedAnalysisCache;
}

function generateAnalysisId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `ats2_${crypto.randomUUID()}`;
  }
  return `ats2_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export async function runAtsEngineV2Core(req: AnalyzeCoreRequest): Promise<AtsEngineV2Result> {
  const startedAt = Date.now();
  const cache = req.cache ?? globalAnalysisCache;

  const { sanitizedJd, injectionAttemptDetected: jdInjection } = validateJdInput(req.jobDescription);
  const analysisMode: AtsEngineV2Result["analysisMode"] = sanitizedJd.trim().length > 0 ? "jd_targeted" : "general_audit";

  const execute = async (): Promise<AtsEngineV2Result> => {
    const parsedDoc: ParsedDocument =
      req.input.kind === "parsed" ? req.input.document : parseTextOrBuilderInput(req.input);

    const { sanitized: safeResumeText, injectionAttemptDetected: resumeInjection } = sanitizeUntrustedText(
      parsedDoc.rawText
    );
    const sanitizedDoc: ParsedDocument = {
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
    const uncertainMandatory = requirementMatches.some(
      (m) => m.requirement.priority === "mandatory" && m.classification === "uncertain"
    );

    const nonEligibilityMissingMandatory = missingMandatoryRequirements.filter(
      (m) => m.requirement.category !== "eligibility"
    );
    const SATISFIED_MANDATORY = new Set([
      "direct_match",
      "equivalent_match",
      "contextually_supported",
      "not_applicable",
    ]);
    const partialOrMissingMandatory = requirementMatches.some(
      (m) =>
        m.requirement.priority === "mandatory" &&
        m.requirement.category !== "eligibility" &&
        !SATISFIED_MANDATORY.has(m.classification) &&
        m.classification !== "uncertain" &&
        m.classification !== "mentioned_without_evidence"
    );
    const mentionedOnlyMandatory = requirementMatches.some(
      (m) =>
        m.requirement.priority === "mandatory" &&
        m.requirement.category !== "eligibility" &&
        m.classification === "mentioned_without_evidence"
    );

    let mandatoryEligibilityStatus: MandatoryEligibilityStatus = "not_applicable";
    if (analysisMode === "jd_targeted" && diagnostics.status !== "unreadable" && structuredJd) {
      const hasMandatoryReqs =
        requirementMatches.some((m) => m.requirement.priority === "mandatory") ||
        structuredJd.explicitEligibility.some((e) => e.mandatory);
      if (!hasMandatoryReqs) {
        mandatoryEligibilityStatus = "not_applicable";
      } else if (
        nonEligibilityMissingMandatory.length > 0 ||
        partialOrMissingMandatory ||
        experienceAnalysis.eligibilityMet === false
      ) {
        mandatoryEligibilityStatus = "missing_mandatory";
      } else if (
        uncertainMandatory ||
        mentionedOnlyMandatory ||
        (structuredJd.explicitEligibility.length > 0 && experienceAnalysis.eligibilityMet === null)
      ) {
        mandatoryEligibilityStatus = "unconfirmed";
      } else {
        mandatoryEligibilityStatus = "eligible";
      }
    }

    const recommendations = generatePrioritizedRecommendations(
      diagnostics,
      requirementMatches,
      experienceAnalysis,
      writingAnalysis
    );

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
      limitations.push("Document is unreadable; Job Compatibility score is null (unavailable) rather than fabricated.");
    }

    if (req.aiProvider && diagnostics.status !== "unreadable") {
      const timeoutMs = req.aiTimeoutMs ?? 8000;
      try {
        const aiPromise = req.aiProvider.enrichAnalysis({
          redactedResumeText: redactPiiForAi(safeResumeText).slice(0, 18000),
          redactedJdText: redactPiiForAi(sanitizedJd).slice(0, 10000),
          timeoutMs,
        });
        let aiTimer: ReturnType<typeof setTimeout> | undefined;
        const timeoutPromise = new Promise<never>((_, reject) => {
          aiTimer = setTimeout(() => reject(new Error("AI enrichment timed out")), timeoutMs);
        });
        const aiRes = await Promise.race([aiPromise, timeoutPromise]).finally(() => {
          if (aiTimer !== undefined) clearTimeout(aiTimer);
        });
        aiUsed = true;
        inputTokens = aiRes.inputTokens;
        outputTokens = aiRes.outputTokens;
        estimatedCostInr = aiRes.costInr;
        if (aiRes.enrichment?.negationOrAmbiguityFlags?.length) {
          limitations.push(...aiRes.enrichment.negationOrAmbiguityFlags.slice(0, 3));
        }
      } catch {
        aiFallbackUsed = true;
        limitations.push("AI qualitative enrichment unavailable or timed out; deterministic analysis returned.");
      }
    }

    const recConf = recruiterQuality ? recruiterQuality.confidence : diagnostics.parseConfidence;
    const overallConfidence = Number(
      (
        (diagnostics.parseConfidence +
          (jobCompatibility ? jobCompatibility.confidence : atsReadiness.confidence) +
          recConf) /
        3
      ).toFixed(1)
    );

    const result: AtsEngineV2Result = {
      analysisId: generateAnalysisId(),
      engineVersion: ATS_ENGINE_V2_VERSION,
      schemaVersion: CANONICAL_SCHEMA_VERSION,
      analysisMode,
      mandatoryEligibilityStatus,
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
      isConfidenceCalibrated: false,
      confidenceBasis:
        "Uncalibrated heuristic estimate derived from document parseability, extractable section coverage, and structured match evidence.",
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
        : req.input.document.rawText;

  const aiConfigKey = req.aiConfigVersion ?? "default";
  const cacheKey = cache.buildKey(req.userId, fingerprint, sanitizedJd, aiConfigKey);
  return cache.deduplicate(cacheKey, req.userId, execute);
}
