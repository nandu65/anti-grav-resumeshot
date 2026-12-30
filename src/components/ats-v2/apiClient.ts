import { supabase } from "@/integrations/supabase/client";
import { getFunctionErrorBody } from "@/lib/functionError";
import {
  AtsEngineV2ResultSchema,
  parseDocumentInput,
  type AtsEngineV2Result,
} from "@/lib/ats-engine-v2";
import type { AnalysisStatus } from "./types";

export interface RunV2ApiParams {
  file?: File | null;
  resumeText?: string;
  builderData?: Record<string, unknown>;
  jobDescription?: string;
  onProgress?: (status: AnalysisStatus, detail: string) => void;
  invokeFn?: (fnName: string, opts: { body: unknown }) => Promise<{ data: unknown; error: unknown }>;
}

export interface RunV2ApiResponse {
  status: AnalysisStatus;
  result: AtsEngineV2Result | null;
  errorMessage: string | null;
}

export async function invokeAtsScoreV2(params: RunV2ApiParams): Promise<RunV2ApiResponse> {
  try {
    let resumeText = (params.resumeText || "").trim();
    let fileName: string | undefined;

    if (params.file) {
      params.onProgress?.("parsing", `Extracting text and layout metadata from ${params.file.name}...`);
      const parsed = await parseDocumentInput({ kind: "file", file: params.file });
      if (parsed.parseError) {
        return {
          status: "invalid_document",
          result: null,
          errorMessage: parsed.parseError,
        };
      }
      resumeText = parsed.rawText;
      fileName = params.file.name;
      if (!resumeText || resumeText.trim().length < 20) {
        return {
          status: "unreadable_document",
          result: null,
          errorMessage: "No readable text layer found in this document (it may be an image-only PDF requiring OCR).",
        };
      }
    }

    if (!params.builderData && resumeText.length < 20) {
      return {
        status: "invalid_document",
        result: null,
        errorMessage: "Please provide at least 20 characters of resume text or upload a valid PDF/DOCX/TXT file.",
      };
    }

    params.onProgress?.("analyzing", "Running ATS Engine 2.0 server-side analysis...");

    const invoke = params.invokeFn ?? ((fn, opts) => supabase.functions.invoke(fn, opts));
    const { data, error } = await invoke("ats-score-v2", {
      body: {
        resume: params.builderData ? undefined : resumeText,
        builderData: params.builderData,
        fileName,
        jobDescription: params.jobDescription?.trim() || "",
      },
    });

    if (error || (data && typeof data === "object" && "error" in data)) {
      const errObj = error as { message?: string } | null;
      const errBody = await getFunctionErrorBody(error);
      const dataObj = data as { error?: string; code?: string } | null;
      const msg = dataObj?.error || errBody.error || errObj?.message || "Analysis request failed";
      const code = (dataObj?.code || errBody.code || "").toLowerCase();
      const lower = `${msg} ${code}`.toLowerCase();
      if (lower.includes("401") || lower.includes("unauthorized")) {
        return { status: "auth_error", result: null, errorMessage: "Please sign in to run ATS Engine 2.0 analysis." };
      }
      if (lower.includes("402") || lower.includes("limit") || lower.includes("quota")) {
        return { status: "quota_exhausted", result: null, errorMessage: msg };
      }
      if (lower.includes("403") || lower.includes("feature_disabled")) {
        return { status: "feature_disabled", result: null, errorMessage: "ATS Engine 2.0 is currently disabled for this account." };
      }
      if (lower.includes("network") || lower.includes("fetch")) {
        return { status: "network_error", result: null, errorMessage: "Network error while contacting ATS Engine 2.0." };
      }
      return { status: "api_error", result: null, errorMessage: msg };
    }

    const parsedResult = AtsEngineV2ResultSchema.safeParse(data);
    if (!parsedResult.success) {
      return {
        status: "api_error",
        result: null,
        errorMessage: "Backend returned an invalid ATS Engine 2.0 response schema.",
      };
    }

    const res = parsedResult.data;
    if (res.documentDiagnostics.status === "unreadable") {
      return { status: "unreadable_document", result: res, errorMessage: "Document text layer is unreadable." };
    }
    if (res.performance.aiFallbackUsed) {
      return { status: "ai_timeout", result: res, errorMessage: null };
    }
    if (res.documentDiagnostics.status === "degraded") {
      return { status: "partial", result: res, errorMessage: null };
    }

    return { status: "success", result: res, errorMessage: null };
  } catch (err) {
    return {
      status: "network_error",
      result: null,
      errorMessage: err instanceof Error ? err.message : "Unexpected error during analysis.",
    };
  }
}
