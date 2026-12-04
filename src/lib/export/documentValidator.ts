/**
 * Independent Exported Document Validator (P4D)
 *
 * Uses pdfjs-dist for independent PDF extraction & page-box verification,
 * and jszip for independent DOCX OOXML structure & editability verification.
 */
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import JSZip from "jszip";

if (typeof window !== "undefined" && pdfjsLib.GlobalWorkerOptions && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url
  ).toString();
}
import type { ResumeData } from "@/lib/resumeTemplates";
import { safeStr } from "@/lib/templates/templatePrimitives";
import type { PaperSizeId } from "@/lib/builder/previewLayout";
import { PHYSICAL_PAPER_SPECS } from "./documentLayoutModel";

export interface PdfValidationReport {
  validSignature: boolean;
  pageCount: number;
  pageDimensionsPt: Array<{ page: number; widthPt: number; heightPt: number; matchesPaper: boolean }>;
  extractedText: string;
  pageTexts: string[];
  hasSelectableText: boolean;
  hasReplacementGlyphs: boolean;
  missingRequiredFields: string[];
  fontNames: string[];
}

export interface DocxValidationReport {
  validZip: boolean;
  hasDocumentXml: boolean;
  hasContentTypes: boolean;
  hasRelationships: boolean;
  hasNumberingXml: boolean;
  pageWidthDxa: number | null;
  pageHeightDxa: number | null;
  matchesPaper: boolean;
  paragraphCount: number;
  tableCount: number;
  embeddedImageCount: number;
  extractedText: string;
  missingRequiredFields: string[];
  isEditableNativeDocx: boolean;
}

export async function validateExportedPdf(
  pdfBytes: Uint8Array,
  sourceData: ResumeData,
  expectedPaperSize: PaperSizeId = "A4"
): Promise<PdfValidationReport> {
  const validSignature =
    pdfBytes.length >= 4 &&
    pdfBytes[0] === 0x25 &&
    pdfBytes[1] === 0x50 &&
    pdfBytes[2] === 0x44 &&
    pdfBytes[3] === 0x46;

  const expected = PHYSICAL_PAPER_SPECS[expectedPaperSize];
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(pdfBytes),
    verbosity: 0,
    isEvalSupported: false,
  } as Record<string, unknown>);
  const doc = await loadingTask.promise;

  const pageTexts: string[] = [];
  const pageDimensionsPt: PdfValidationReport["pageDimensionsPt"] = [];
  const fontSet = new Set<string>();

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const vp = page.getViewport({ scale: 1 });
    const matchesPaper =
      Math.abs(vp.width - expected.ptWidth) <= 3 &&
      Math.abs(vp.height - expected.ptHeight) <= 3;
    pageDimensionsPt.push({
      page: p,
      widthPt: Number(vp.width.toFixed(2)),
      heightPt: Number(vp.height.toFixed(2)),
      matchesPaper,
    });

    const content = await page.getTextContent();
    const styles = (content.styles || {}) as Record<string, { fontFamily?: string }>;
    Object.values(styles).forEach((s) => {
      if (s?.fontFamily) fontSet.add(s.fontFamily);
    });
    const text = content.items
      .map((item) => ("str" in item ? String(item.str) : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    pageTexts.push(text);
  }

  const extractedText = pageTexts.join("\n");
  const normCmp = (s: string) => s.toLowerCase().replace(/[\u2013\u2014]/g, "-");
  const lower = normCmp(extractedText);
  const missingRequiredFields: string[] = [];
  if (safeStr(sourceData.name) && !lower.includes(normCmp(safeStr(sourceData.name)))) {
    missingRequiredFields.push(`name:${sourceData.name}`);
  }
  if (safeStr(sourceData.email) && !lower.includes(normCmp(safeStr(sourceData.email)))) {
    missingRequiredFields.push(`email:${sourceData.email}`);
  }
  if (sourceData.experience?.[0]?.role && !lower.includes(normCmp(sourceData.experience[0].role))) {
    missingRequiredFields.push(`experience:${sourceData.experience[0].role}`);
  }
  if (sourceData.education?.[0]?.school && !lower.includes(normCmp(sourceData.education[0].school))) {
    missingRequiredFields.push(`education:${sourceData.education[0].school}`);
  }

  return {
    validSignature,
    pageCount: doc.numPages,
    pageDimensionsPt,
    extractedText,
    pageTexts,
    hasSelectableText: extractedText.length > 20,
    hasReplacementGlyphs: extractedText.includes("\uFFFD"),
    missingRequiredFields,
    fontNames: Array.from(fontSet),
  };
}

export async function validateExportedDocx(
  docxBytes: Uint8Array,
  sourceData: ResumeData,
  expectedPaperSize: PaperSizeId = "A4"
): Promise<DocxValidationReport> {
  const validZip =
    docxBytes.length >= 4 &&
    docxBytes[0] === 0x50 &&
    docxBytes[1] === 0x4b &&
    docxBytes[2] === 0x03 &&
    docxBytes[3] === 0x04;

  const zip = await JSZip.loadAsync(docxBytes);
  const hasDocumentXml = !!zip.file("word/document.xml");
  const hasContentTypes = !!zip.file("[Content_Types].xml");
  const hasRelationships = !!zip.file("word/_rels/document.xml.rels");
  const hasNumberingXml = !!zip.file("word/numbering.xml");

  const docXml = hasDocumentXml ? await zip.file("word/document.xml")!.async("string") : "";
  const pgSzMatch = docXml.match(/<w:pgSz[^>]*w:w="(\d+)"[^>]*w:h="(\d+)"/);
  const pageWidthDxa = pgSzMatch ? Number(pgSzMatch[1]) : null;
  const pageHeightDxa = pgSzMatch ? Number(pgSzMatch[2]) : null;

  const expected = PHYSICAL_PAPER_SPECS[expectedPaperSize];
  const matchesPaper =
    pageWidthDxa !== null &&
    pageHeightDxa !== null &&
    Math.abs(pageWidthDxa - expected.dxaWidth) <= 50 &&
    Math.abs(pageHeightDxa - expected.dxaHeight) <= 50;

  const paragraphCount = (docXml.match(/<w:p[\s>]/g) || []).length;
  const tableCount = (docXml.match(/<w:tbl[\s>]/g) || []).length;
  const embeddedImageCount = (docXml.match(/<w:drawing>/g) || []).length;

  const textMatches = Array.from(docXml.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)).map((m) => m[1]);
  const extractedText = textMatches
    .join(" ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();

  const lower = extractedText.toLowerCase();
  const missingRequiredFields: string[] = [];
  if (safeStr(sourceData.name) && !lower.includes(safeStr(sourceData.name).toLowerCase())) {
    missingRequiredFields.push(`name:${sourceData.name}`);
  }
  if (safeStr(sourceData.email) && !lower.includes(safeStr(sourceData.email).toLowerCase())) {
    missingRequiredFields.push(`email:${sourceData.email}`);
  }
  if (sourceData.education?.[0]?.school && !lower.includes(sourceData.education[0].school.toLowerCase())) {
    missingRequiredFields.push(`education:${sourceData.education[0].school}`);
  }

  return {
    validZip,
    hasDocumentXml,
    hasContentTypes,
    hasRelationships,
    hasNumberingXml,
    pageWidthDxa,
    pageHeightDxa,
    matchesPaper,
    paragraphCount,
    tableCount,
    embeddedImageCount,
    extractedText,
    missingRequiredFields,
    isEditableNativeDocx: validZip && hasDocumentXml && paragraphCount > 0 && extractedText.length > 20,
  };
}
