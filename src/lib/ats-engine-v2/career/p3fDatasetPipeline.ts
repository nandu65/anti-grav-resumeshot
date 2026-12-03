/**
 * Privacy-Conscious P3F Real Resume Evaluation Dataset Pipeline (Preparation Only)
 * Strictly separates model EVALUATION from model TRAINING.
 * Never uploads private resumes to external AI providers without explicit authorization.
 */

import { redactPiiForAi } from "../security/inputSanitizer.ts";
import { parseTextOrBuilderInput } from "../parsing/textParser.ts";
import { extractCanonicalResume } from "../extraction/resumeExtractor.ts";

export const P3F_EVAL_PIPELINE_VERSION = "p3f-eval-prep-v1.0.0";

export type DatasetSplit = "dev" | "validation" | "held_out_eval";

export interface AnonymizedResumeEvalRecord {
  recordId: string;
  datasetVersion: string;
  contentHash: string;
  anonymizedText: string;
  industryCategory: string;
  careerLevel: string;
  split: DatasetSplit;
  expectedEvidence: {
    expectedRoles: string[];
    expectedSkills: string[];
    notes?: string;
  };
  evaluationOnly: true;
  createdAt: string;
}

function hashContent(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `sha_fnv_${(h >>> 0).toString(16)}`;
}

export class P3fEvaluationDatasetStore {
  private readonly records = new Map<string, AnonymizedResumeEvalRecord>();
  private readonly seenHashes = new Set<string>();
  private readonly datasetVersion: string;

  constructor(datasetVersion = "p3f-synth-prep-1.0") {
    this.datasetVersion = datasetVersion;
  }

  ingestAuthorizedLocalSample(input: {
    rawText: string;
    candidateName?: string;
    industryCategory?: string;
    expectedRoles?: string[];
    expectedSkills?: string[];
    split?: DatasetSplit;
  }): { status: "ingested" | "duplicate_skipped"; record?: AnonymizedResumeEvalRecord } {
    const anonymizedText = redactPiiForAi(input.rawText, input.candidateName);
    const contentHash = hashContent(anonymizedText.toLowerCase().replace(/\s+/g, " ").trim());

    if (this.seenHashes.has(contentHash)) {
      return { status: "duplicate_skipped" };
    }

    const parsed = parseTextOrBuilderInput({ kind: "text", text: anonymizedText });
    const canonical = extractCanonicalResume(parsed);
    const careerLevel =
      canonical.workExperience.length >= 3
        ? "senior"
        : canonical.workExperience.length >= 1
        ? "mid"
        : "graduate";

    const recordId = `eval_${this.records.size + 1}_${contentHash.slice(-6)}`;
    const record: AnonymizedResumeEvalRecord = {
      recordId,
      datasetVersion: this.datasetVersion,
      contentHash,
      anonymizedText,
      industryCategory: input.industryCategory || "general",
      careerLevel,
      split: input.split || this.assignDeterministicSplit(contentHash),
      expectedEvidence: {
        expectedRoles: input.expectedRoles || [],
        expectedSkills: input.expectedSkills || [],
      },
      evaluationOnly: true,
      createdAt: new Date().toISOString(),
    };

    this.seenHashes.add(contentHash);
    this.records.set(recordId, record);
    return { status: "ingested", record };
  }

  private assignDeterministicSplit(hash: string): DatasetSplit {
    const n = parseInt(hash.slice(-2), 16) % 10;
    if (n < 5) return "dev";
    if (n < 7) return "validation";
    return "held_out_eval";
  }

  deleteRecord(recordId: string): boolean {
    const existing = this.records.get(recordId);
    if (!existing) return false;
    this.seenHashes.delete(existing.contentHash);
    return this.records.delete(recordId);
  }

  listRecords(): AnonymizedResumeEvalRecord[] {
    return Array.from(this.records.values());
  }
}
