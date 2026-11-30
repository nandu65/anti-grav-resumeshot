import type { AtsEngineV2Result } from "./types/analysis.ts";
import { parseDocumentInput } from "./parsing/documentParser.ts";
import { UserIsolatedAnalysisCache } from "./caching/analysisCache.ts";
import type { AiEnrichmentProvider } from "./ai/geminiEnrichment.ts";
import { runAtsEngineV2Core } from "./coreEngine.ts";

export interface AnalyzeV2Request {
  userId: string;
  input:
    | { kind: "file"; file: File }
    | { kind: "buffer"; buffer: ArrayBuffer | Uint8Array; fileName: string }
    | { kind: "text"; text: string; fileName?: string }
    | { kind: "builder"; data: Record<string, unknown> };
  jobDescription?: string;
  aiProvider?: AiEnrichmentProvider;
  aiConfigVersion?: string;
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

export async function runAtsEngineV2(req: AnalyzeV2Request): Promise<AtsEngineV2Result> {
  if (req.input.kind === "text" || req.input.kind === "builder") {
    return runAtsEngineV2Core({
      userId: req.userId,
      input: req.input,
      jobDescription: req.jobDescription,
      aiProvider: req.aiProvider,
      aiConfigVersion: req.aiConfigVersion,
      aiTimeoutMs: req.aiTimeoutMs,
      bypassCache: req.bypassCache,
      cache: req.cache,
    });
  }

  const parsedDoc = await parseDocumentInput(req.input);
  return runAtsEngineV2Core({
    userId: req.userId,
    input: { kind: "parsed", document: parsedDoc },
    jobDescription: req.jobDescription,
    aiProvider: req.aiProvider,
    aiTimeoutMs: req.aiTimeoutMs,
    bypassCache: req.bypassCache,
    cache: req.cache,
  });
}
