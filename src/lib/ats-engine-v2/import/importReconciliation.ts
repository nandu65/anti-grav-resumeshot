/**
 * Unified Document Import Pipeline, Content Reconciliation & Import Review (P4A)
 *
 * Ensures zero silent content loss: every meaningful source line/paragraph is
 * accounted for as imported_standard, imported_custom, unassigned_preserved,
 * excluded_with_reason, or requires_review.
 */

import { parseDocumentInput, type ParsedDocument } from "../parsing/documentParser.ts";
import { extractCanonicalResume } from "../extraction/resumeExtractor.ts";
import { runDocumentDiagnostics } from "../diagnostics/documentDiagnostics.ts";
import { sanitizeUntrustedText } from "../security/inputSanitizer.ts";
import type { CanonicalResume } from "../types/canonical.ts";
import type { DocumentDiagnostics } from "../types/diagnostics.ts";
import {
  canonicalResumeToBuilderV2,
  makeStableId,
  type CanonicalResumeDocumentV2,
} from "@/lib/builder/builderSchemaV2.ts";
import type { TemplateId } from "@/lib/resumeTemplates.tsx";

export type ImportMode = "create_new" | "replace_confirmed" | "merge_selected" | "review_only";

export type SourceLineDisposition =
  | "imported_standard"
  | "imported_custom"
  | "partially_imported"
  | "unassigned_preserved"
  | "duplicate_source"
  | "structural_heading"
  | "excluded_with_reason"
  | "requires_review";

const STRUCTURAL_HEADING_RE = /^(?:professional\s+summary|career\s+summary|executive\s+summary|summary|profile|objective|career\s+objective|work\s+experience|professional\s+experience|experience|employment\s+history|internships?|summer\s+internships?|education|academic\s+qualifications?|academic\s+background|qualifications?|skills|technical\s+skills|core\s+competencies|key\s+skills|projects|academic\s+projects|certifications?|licenses?|achievements?|awards?|honors?|leadership|positions?\s+of\s+responsibility|extracurricular\s+activities|volunteering|publications?|research|conferences?|languages?|interests?|references?)$/i;

export interface ReconciledSourceLine {
  id: string;
  text: string;
  disposition: SourceLineDisposition;
  targetSection?: string;
  reason?: string;
}

export interface DuplicateCandidateWarning {
  id: string;
  category: "experience" | "education" | "skill" | "project";
  label: string;
  reason: string;
}

export interface StagedImportResult {
  importId: string;
  fileName: string;
  fileType: ParsedDocument["fileType"];
  parsedDocument: ParsedDocument;
  canonicalResume: CanonicalResume;
  diagnostics: DocumentDiagnostics;
  stagedDocument: CanonicalResumeDocumentV2;
  summaryCounts: {
    educationCount: number;
    experienceCount: number;
    internshipCount: number;
    skillsCount: number;
    projectsCount: number;
    customSectionsCount: number;
    unassignedCount: number;
    reviewNeededCount: number;
  };
  reconciliation: ReconciledSourceLine[];
  unassignedLines: ReconciledSourceLine[];
  duplicateWarnings: DuplicateCandidateWarning[];
  ambiguousFields: Array<{ id: string; field: string; value: string; reason: string }>;
}

const MAX_IMPORT_BYTES = 15 * 1024 * 1024;

export function validateImportSignature(bytes: Uint8Array, fileName: string): { valid: boolean; reason?: string } {
  if (bytes.byteLength === 0) return { valid: false, reason: "Empty file" };
  if (bytes.byteLength > MAX_IMPORT_BYTES) return { valid: false, reason: "File exceeds 15MB limit" };
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".pdf")) {
    const isPdf = bytes.length >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
    return isPdf ? { valid: true } : { valid: false, reason: "Invalid PDF file signature" };
  }
  if (lower.endsWith(".docx")) {
    const isZip = bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
    return isZip ? { valid: true } : { valid: false, reason: "Invalid DOCX archive signature" };
  }
  return { valid: true };
}

export async function runUnifiedDocumentImport(
  input:
    | { kind: "file"; file: File }
    | { kind: "buffer"; buffer: ArrayBuffer | Uint8Array; fileName: string }
    | { kind: "text"; text: string; fileName?: string },
  options?: { templateId?: TemplateId; ownerId?: string }
): Promise<StagedImportResult> {
  if (input.kind === "file") {
    const ab = await input.file.arrayBuffer();
    const check = validateImportSignature(new Uint8Array(ab), input.file.name);
    if (!check.valid) throw new Error(check.reason || "Unsupported or malformed import file");
  } else if (input.kind === "buffer") {
    const u8 = input.buffer instanceof Uint8Array ? input.buffer : new Uint8Array(input.buffer);
    const check = validateImportSignature(u8, input.fileName);
    if (!check.valid) throw new Error(check.reason || "Unsupported or malformed import buffer");
  }

  const parsedDocument = await parseDocumentInput(
    input.kind === "text"
      ? { kind: "text", text: sanitizeUntrustedText(input.text).sanitized, fileName: input.fileName }
      : input
  );

  if (parsedDocument.parseError) {
    throw new Error(parsedDocument.parseError);
  }

  const canonicalResume = extractCanonicalResume(parsedDocument);
  const diagnostics = runDocumentDiagnostics(parsedDocument, canonicalResume);

  const sourceFormat: "pdf" | "docx" | "txt" | "json" =
    parsedDocument.fileType === "pdf"
      ? "pdf"
      : parsedDocument.fileType === "docx"
      ? "docx"
      : "txt";

  const stagedDocument = canonicalResumeToBuilderV2(canonicalResume, {
    templateId: options?.templateId,
    ownerId: options?.ownerId,
    sourceFormat,
  });

  // Build content reconciliation: verify every meaningful source line is accounted for
  const capturedTexts = new Set<string>();
  const normText = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
  const addCaptured = (s?: string | null) => {
    if (s && s.trim().length >= 2) capturedTexts.add(normText(s));
  };
  addCaptured(stagedDocument.content.personal.name);
  addCaptured(stagedDocument.content.personal.title);
  addCaptured(stagedDocument.content.personal.email);
  addCaptured(stagedDocument.content.personal.phone);
  addCaptured(stagedDocument.content.personal.location);
  addCaptured(stagedDocument.content.personal.linkedin);
  addCaptured(stagedDocument.content.personal.github);
  addCaptured(stagedDocument.content.personal.portfolio);
  addCaptured(stagedDocument.content.summary);
  for (const e of [...stagedDocument.content.experience, ...stagedDocument.content.internships]) {
    addCaptured(e.role);
    addCaptured(e.company);
    addCaptured(e.location);
    addCaptured(e.start);
    addCaptured(e.end);
    if (e.start || e.end) addCaptured(`${e.start} ${e.end}`);
    e.bullets.forEach((b) => addCaptured(b.text));
  }
  for (const ed of stagedDocument.content.education) {
    addCaptured(ed.degree);
    addCaptured(ed.school);
    addCaptured(ed.university);
    addCaptured(ed.board);
    addCaptured(ed.specialization);
    addCaptured(ed.location);
    addCaptured(ed.start);
    addCaptured(ed.end);
    addCaptured(ed.academicYear);
    addCaptured(ed.expectedCompletion);
    addCaptured(ed.gpa);
    addCaptured(ed.cgpa);
    addCaptured(ed.percentage);
    addCaptured(ed.grade);
    addCaptured(ed.details);
    addCaptured(ed.status);
  }
  for (const sg of stagedDocument.content.skills) {
    addCaptured(sg.category);
    sg.items.forEach((i) => addCaptured(i.name));
  }
  for (const pr of stagedDocument.content.projects) {
    addCaptured(pr.name);
    addCaptured(pr.tech);
    pr.bullets.forEach((b) => addCaptured(b.text));
  }
  stagedDocument.content.certifications.forEach((c) => addCaptured(c.text));
  stagedDocument.content.achievements.forEach((a) => addCaptured(a.text));
  stagedDocument.content.leadership.forEach((l) => addCaptured(l.text));
  stagedDocument.content.volunteering.forEach((v) => addCaptured(v.text));
  stagedDocument.content.customSections.forEach((cs) => {
    addCaptured(cs.title);
    cs.items.forEach((i) => addCaptured(i.text));
  });

  const capturedBlob = Array.from(capturedTexts).join("\n");
  const rawLines = (parsedDocument.rawText || "")
    .split(/\r?\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 4);

  // "Product Analyst, Bluefin Retail  Jan 2023 – Present" is stored in several fields, so no
  // single field holds the line. It is still imported when every one of its words is.
  const wordsOf = (s: string) => normText(s).match(/[\p{L}\p{N}+#%.]*[\p{L}\p{N}+#%]/gu) || [];
  const capturedWords = new Set(wordsOf(capturedBlob));
  const isEveryWordCaptured = (line: string) => {
    const words = wordsOf(line);
    return words.length > 1 && words.every((w) => capturedWords.has(w));
  };

  const seenRawLines = new Set<string>();
  const isSegmentCaptured = (seg: string): boolean => {
    const n = normText(seg);
    if (n.length < 2) return true;
    if (capturedTexts.has(n)) return true;
    if (n.length >= 4 && capturedBlob.includes(n)) return true;
    if (n.length >= 12 && capturedBlob.includes(n.slice(0, 28))) return true;
    return false;
  };

  const reconciliation: ReconciledSourceLine[] = rawLines.map((line, idx) => {
    const clean = line.replace(/^[-•*▪●·◦‣–\s]+/, "").replace(/[:：]+$/, "").trim();
    const lower = normText(clean);

    if (parsedDocument.repeatedHeaderFooterLines.includes(line)) {
      return {
        id: makeStableId("rec", `${idx}_${clean}`),
        text: line,
        disposition: "excluded_with_reason",
        reason: "Repeated page header/footer",
      };
    }

    if (STRUCTURAL_HEADING_RE.test(clean)) {
      return {
        id: makeStableId("rec", `${idx}_${clean}`),
        text: line,
        disposition: "structural_heading",
        reason: "Recognized section heading",
      };
    }

    if (seenRawLines.has(lower)) {
      return {
        id: makeStableId("rec", `${idx}_${clean}`),
        text: line,
        disposition: "duplicate_source",
        reason: "Duplicate source line already accounted for",
      };
    }
    seenRawLines.add(lower);

    const segments = clean
      .split(/[|•·\t]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);
    const matchedSegments = segments.filter((seg) => isSegmentCaptured(seg));

    if (isSegmentCaptured(lower) || (segments.length > 0 && matchedSegments.length === segments.length) || isEveryWordCaptured(clean)) {
      return {
        id: makeStableId("rec", `${idx}_${clean}`),
        text: line,
        disposition: "imported_standard",
      };
    }

    if (matchedSegments.length > 0) {
      return {
        id: makeStableId("rec", `${idx}_${clean}`),
        text: line,
        disposition: "partially_imported",
        reason: `Matched ${matchedSegments.length}/${segments.length} segments; remaining text preserved for review.`,
      };
    }

    return {
      id: makeStableId("rec", `${idx}_${clean}`),
      text: line,
      disposition: "unassigned_preserved",
      reason: "Did not match a standard field; preserved for user review or custom section import.",
    };
  });

  const unassignedLines = reconciliation.filter((r) => r.disposition === "unassigned_preserved");
  if (stagedDocument.importMetadata) {
    stagedDocument.importMetadata.unassignedLinesCount = unassignedLines.length;
  }

  // Detect duplicate candidate entries
  const duplicateWarnings: DuplicateCandidateWarning[] = [];
  const seenEdu = new Set<string>();
  for (const ed of stagedDocument.content.education) {
    const key = `${ed.degree.toLowerCase()}|${ed.school.toLowerCase()}`;
    if (seenEdu.has(key)) {
      duplicateWarnings.push({
        id: makeStableId("dup", key),
        category: "education",
        label: `${ed.degree} — ${ed.school}`,
        reason: "Potential duplicate education entry detected.",
      });
    }
    seenEdu.add(key);
  }

  const ambiguousFields: StagedImportResult["ambiguousFields"] = [];
  if (!stagedDocument.content.personal.name) {
    ambiguousFields.push({
      id: "amb_name",
      field: "Full Name",
      value: "",
      reason: "Candidate name could not be confidently extracted from header.",
    });
  }
  if (stagedDocument.content.education.some((e) => !e.school)) {
    ambiguousFields.push({
      id: "amb_edu_school",
      field: "Education Institution",
      value: "",
      reason: "One or more education rows lacked a clear institution name.",
    });
  }
  const jobs = [...stagedDocument.content.experience, ...stagedDocument.content.internships];
  if (jobs.some((e) => !e.role || !e.company)) {
    ambiguousFields.push({
      id: "amb_exp_heading",
      field: "Job Title or Company",
      value: "",
      reason: "One or more jobs have no clear title or company. They are left empty for you to fill in.",
    });
  }

  return {
    importId: makeStableId("imp"),
    fileName: parsedDocument.fileName,
    fileType: parsedDocument.fileType,
    parsedDocument,
    canonicalResume,
    diagnostics,
    stagedDocument,
    summaryCounts: {
      educationCount: stagedDocument.content.education.length,
      experienceCount: stagedDocument.content.experience.length,
      internshipCount: stagedDocument.content.internships.length,
      skillsCount: stagedDocument.content.skills.reduce((s, g) => s + g.items.length, 0),
      projectsCount: stagedDocument.content.projects.length,
      customSectionsCount: stagedDocument.content.customSections.length,
      unassignedCount: unassignedLines.length,
      reviewNeededCount: ambiguousFields.length + duplicateWarnings.length,
    },
    reconciliation,
    unassignedLines,
    duplicateWarnings,
    ambiguousFields,
  };
}

export function applyImportToBuilderDocument(
  current: CanonicalResumeDocumentV2,
  staged: StagedImportResult,
  mode: ImportMode,
  options?: { restoredUnassignedIds?: string[] }
): CanonicalResumeDocumentV2 {
  if (mode === "review_only") return current;

  const restoredLines = staged.unassignedLines.filter((u) =>
    options?.restoredUnassignedIds?.includes(u.id)
  );
  const nextDoc: CanonicalResumeDocumentV2 = JSON.parse(JSON.stringify(staged.stagedDocument));

  if (restoredLines.length > 0) {
    const existingTexts = new Set(
      nextDoc.content.customSections.flatMap((cs) => cs.items.map((i) => i.text.toLowerCase().trim()))
    );
    const dedupedRestored = restoredLines.filter((l) => !existingTexts.has(l.text.toLowerCase().trim()));
    if (dedupedRestored.length > 0) {
      nextDoc.content.customSections.push({
        id: makeStableId("csec", "restored"),
        title: "Restored Source Content",
        visible: true,
        items: dedupedRestored.map((l) => ({ id: l.id, text: l.text, provenanceExcerpt: l.text })),
      });
    }
  }

  if (mode === "create_new" || mode === "replace_confirmed") {
    nextDoc.presentation.templateId = current.presentation.templateId;
    return nextDoc;
  }

  // merge_selected: append non-duplicate entries onto current working resume
  const merged: CanonicalResumeDocumentV2 = JSON.parse(JSON.stringify(current));
  merged.updatedAt = new Date().toISOString();
  const existingExpKeys = new Set(merged.content.experience.map((e) => `${e.role}|${e.company}`.toLowerCase()));
  for (const exp of nextDoc.content.experience) {
    if ((!exp.role && !exp.company) || !existingExpKeys.has(`${exp.role}|${exp.company}`.toLowerCase())) {
      merged.content.experience.push(exp);
    }
  }
  const existingEduKeys = new Set(merged.content.education.map((e) => `${e.degree}|${e.school}`.toLowerCase()));
  for (const ed of nextDoc.content.education) {
    if (!existingEduKeys.has(`${ed.degree}|${ed.school}`.toLowerCase())) {
      merged.content.education.push(ed);
    }
  }
  for (const cs of nextDoc.content.customSections) {
    merged.content.customSections.push(cs);
  }
  return merged;
}
