import type { CanonicalResume } from "../types/canonical.ts";
import type { DiagnosticIssue, DocumentDiagnostics } from "../types/diagnostics.ts";
import type { ParsedDocument } from "../parsing/textParser.ts";

const CID_PATTERN = /\(cid:\d+\)/g;
const REPLACEMENT_CHAR_PATTERN = /\uFFFD/g;

function detectDateFormats(text: string): {
  consistent: boolean;
  formatsDetected: string[];
  issues: string[];
} {
  const formats = new Set<string>();
  const issues: string[] = [];

  if (/\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}\b/i.test(text)) {
    formats.add("Month YYYY");
  }
  if (/\b\d{1,2}\/\d{4}\b/.test(text)) {
    formats.add("MM/YYYY");
  }
  if (/\b\d{4}-\d{2}\b/.test(text)) {
    formats.add("YYYY-MM");
  }
  if (/(?:^|[\s|–-])(19|20)\d{2}\s*[-–—to]+\s*(?:(19|20)\d{2}|Present|Current)\b/im.test(text)) {
    formats.add("YYYY-YYYY (Year-only)");
  }

  if (formats.size > 2) {
    issues.push(`Multiple date formats detected (${[...formats].join(", ")}). Standardize to 'MMM YYYY'.`);
  }
  if (formats.has("YYYY-YYYY (Year-only)")) {
    issues.push("Year-only date ranges detected; some ATS platforms cannot compute exact months of tenure.");
  }

  return {
    consistent: formats.size <= 1 && !formats.has("YYYY-YYYY (Year-only)"),
    formatsDetected: [...formats],
    issues,
  };
}

export function runDocumentDiagnostics(
  doc: ParsedDocument,
  resume?: CanonicalResume
): DocumentDiagnostics {
  const issues: DiagnosticIssue[] = [];
  const unavailableDiagnostics: string[] = [];

  const text = doc.rawText || "";
  const isPdf = doc.fileType === "pdf";
  const isDocx = doc.fileType === "docx";
  const isBinaryDocument = isPdf || isDocx;

  if (!isBinaryDocument) {
    unavailableDiagnostics.push(
      "pdf_text_layer_check",
      "font_encoding_check",
      "image_only_pdf_check",
      "pdf_text_clipping_check",
      "pdf_column_geometry_check",
      "physical_table_layout_check"
    );
  }

  // 1. Corruption check
  const isCorrupted = Boolean(doc.parseError);
  if (isCorrupted) {
    issues.push({
      code: "DOC_CORRUPTED",
      severity: "confirmed_error",
      category: "file_integrity",
      message: "Document could not be parsed reliably.",
      detail: doc.parseError || "Unknown parser error.",
      remediation: "Re-export the resume as a standard text-based PDF or DOCX file.",
      available: true,
    });
  }

  // 2. Image-only PDF & Insufficient text layer
  const isImageOnlyPdf = isPdf && !isCorrupted && doc.pageCount > 0 && doc.charCount < 35;
  const hasInsufficientTextLayer = !isCorrupted && doc.wordCount < 15;
  const textInImagesSuspected = isImageOnlyPdf || (isPdf && doc.pageCount > 0 && doc.wordCount / doc.pageCount < 45);

  if (isImageOnlyPdf) {
    issues.push({
      code: "IMAGE_ONLY_PDF",
      severity: "confirmed_error",
      category: "text_layer",
      message: "Image-only PDF detected (no extractable text layer).",
      detail: `Extracted only ${doc.charCount} characters across ${doc.pageCount} page(s).`,
      remediation: "Export directly from Word, Google Docs, or ResumeShot builder instead of scanning or flattening to an image.",
      available: true,
    });
  } else if (hasInsufficientTextLayer && !isCorrupted) {
    issues.push({
      code: "INSUFFICIENT_TEXT_LAYER",
      severity: "confirmed_error",
      category: "text_layer",
      message: "Insufficient extractable text found in resume.",
      detail: `Only ${doc.wordCount} words extracted; ATS parsers require readable text.`,
      remediation: "Verify that text is not embedded inside graphics, shapes, or text boxes.",
      available: true,
    });
  }

  // 3. CID & garbled glyphs
  const cidMatches = text.match(CID_PATTERN) || [];
  const replacementMatches = text.match(REPLACEMENT_CHAR_PATTERN) || [];
  // eslint-disable-next-line no-control-regex
  const controlChars = (text.match(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g) || []).length;
  const cidGlyphCount = cidMatches.length;
  const garbledCount = cidGlyphCount * 6 + replacementMatches.length + controlChars;
  const garbledGlyphRatio = text.length > 0 ? Math.min(1, garbledCount / text.length) : 0;
  const fontEncodingIssues = cidGlyphCount > 0 || replacementMatches.length > 2 || garbledGlyphRatio > 0.03;

  if (fontEncodingIssues) {
    issues.push({
      code: "FONT_ENCODING_CORRUPTION",
      severity: cidGlyphCount >= 5 || garbledGlyphRatio > 0.08 ? "confirmed_error" : "compatibility_risk",
      category: "encoding",
      message: "Font encoding or CID glyph corruption detected.",
      detail: `Detected ${cidGlyphCount} CID glyph tokens and ${replacementMatches.length} replacement characters.`,
      remediation: "Switch to standard embedded Unicode fonts (Arial, Calibri, Inter, Times New Roman) and re-export.",
      available: true,
    });
  }

  // 4. Multi-column & Reading Order (do NOT automatically penalize every multi-column resume)
  const isUnreadableRaw = isCorrupted || isImageOnlyPdf || hasInsufficientTextLayer || garbledGlyphRatio > 0.2;
  const multiColumnDetected = !isUnreadableRaw && doc.pages.some((p) => p.multiColumnDetected);
  const multiColumnInterleavingRisk = !isUnreadableRaw && doc.pages.some((p) => p.interleavingRisk);
  const readingOrderConfidence: number | null = isUnreadableRaw
    ? null
    : multiColumnInterleavingRisk
      ? 0.7
      : multiColumnDetected
        ? 0.9
        : 0.95;

  if (isUnreadableRaw) {
    unavailableDiagnostics.push("reading_order_check", "section_extraction_check", "date_format_check", "contact_extraction_check");
  }

  if (multiColumnDetected && multiColumnInterleavingRisk) {
    issues.push({
      code: "MULTI_COLUMN_INTERLEAVING_RISK",
      severity: "compatibility_risk",
      category: "reading_order",
      message: "Multi-column layout may interleave in legacy ATS parsers.",
      detail: "Multiple horizontal text clusters share Y-coordinates across columns. Modern parsers handle this, but older ATS systems may merge left and right lines.",
      remediation: "Consider a single-column layout for maximum legacy ATS compatibility.",
      available: true,
    });
  } else if (multiColumnDetected) {
    issues.push({
      code: "MULTI_COLUMN_CLEAN",
      severity: "info",
      category: "layout",
      message: "Multi-column layout detected with clean column separation.",
      detail: "Columns are cleanly separated; reading order was reconstructed reliably.",
      remediation: "No immediate action required.",
      available: true,
    });
  }

  // 5. Table diagnostics: distinguish clean parsed tables from actual layout/reading-order risk
  const coreSectionsCheck = ["experience", "education", "skills"];
  const detectedCanonicalPreview = new Set(
    (resume?.detectedSections || []).map((s) => s.canonicalSection.toLowerCase())
  );
  const hasMissingForTableCheck =
    resume && !isUnreadableRaw
      ? coreSectionsCheck.some((s) => !detectedCanonicalPreview.has(s))
      : false;

  if (doc.tablesDetected) {
    if (multiColumnInterleavingRisk || hasMissingForTableCheck) {
      issues.push({
        code: "COMPLEX_TABLES_DETECTED",
        severity: "compatibility_risk",
        category: "layout",
        message: "Complex table layout with potential reading-order risk.",
        detail: "Tables combined with multi-column interleaving or missing standard sections may scramble ATS parsing.",
        remediation: "Replace multi-column layout tables with standard section headings and bulleted lists.",
        available: true,
      });
    } else {
      issues.push({
        code: "TABLE_PARSED_CLEANLY",
        severity: "info",
        category: "layout",
        message: "Simple table structure detected and parsed cleanly.",
        detail: "Table rows were extracted cleanly, though some legacy employer ATS tools prefer plain bulleted lists.",
        remediation: "No immediate action required; verify imported rows in review.",
        available: true,
      });
    }
  }

  // 6. Text clipping
  const textClippingSuspected = doc.pages.some((p) => p.clippingSuspected);
  if (textClippingSuspected) {
    issues.push({
      code: "TEXT_CLIPPING_SUSPECTED",
      severity: "compatibility_risk",
      category: "layout",
      message: "Text positioned very close to page margins.",
      detail: "Some text items appear within 2pt of the page boundary and may clip during PDF/print rendering.",
      remediation: "Ensure at least 0.4 in (28pt) page margins.",
      available: true,
    });
  }

  // 7. Missing sections & ambiguous headings
  const coreSections = ["experience", "education", "skills"];
  const detectedCanonical = new Set(
    (resume?.detectedSections || []).map((s) => s.canonicalSection.toLowerCase())
  );
  const missingSections =
    resume && !isUnreadableRaw
      ? coreSections.filter((s) => {
        if (s === "experience") {
          return (
            !detectedCanonical.has("experience") &&
            resume.workExperience.length === 0 &&
            resume.internshipExperience.length === 0
          );
        }
        if (s === "education") {
          return !detectedCanonical.has("education") && resume.education.length === 0;
        }
        if (s === "skills") {
          return (
            !detectedCanonical.has("skills") &&
            resume.technicalSkills.length === 0 &&
            resume.functionalSkills.length === 0 &&
            resume.softSkills.length === 0
          );
        }
        return false;
      })
    : [];

  if (missingSections.length > 0 && !isUnreadableRaw) {
    issues.push({
      code: "MISSING_CORE_SECTIONS",
      severity: "compatibility_risk",
      category: "sections",
      message: `Missing standard section(s): ${missingSections.join(", ")}.`,
      detail: "Standard headings help ATS parsers route experience, education, and skills accurately.",
      remediation: `Use standard headings such as Experience, Education, and Skills.`,
      available: true,
    });
  }

  const ambiguousHeadings: string[] = [];
  if (resume) {
    for (const cs of resume.customSections) {
      if (/^(my story|journey|things i know|toolbox|background|what i do)$/i.test(cs.heading.trim())) {
        ambiguousHeadings.push(cs.heading);
      }
    }
    if (ambiguousHeadings.length > 0) {
      issues.push({
        code: "AMBIGUOUS_HEADINGS",
        severity: "compatibility_risk",
        category: "sections",
        message: `Ambiguous section headings detected: ${ambiguousHeadings.join(", ")}.`,
        detail: "Creative headings may prevent ATS systems from classifying your sections.",
        remediation: "Rename creative headings to standard ATS labels (e.g., Summary, Experience, Skills).",
        available: true,
      });
    }
  }

  // 8. Date format consistency
  const dateFormatConsistency = detectDateFormats(text);
  if (!dateFormatConsistency.consistent && !isUnreadableRaw) {
    issues.push({
      code: "DATE_FORMAT_INCONSISTENCY",
      severity: "compatibility_risk",
      category: "dates",
      message: "Date format inconsistency or year-only dates detected.",
      detail: dateFormatConsistency.issues.join(" "),
      remediation: "Use consistent 'MMM YYYY - MMM YYYY' (e.g., 'Jan 2022 - Present') formatting across all entries.",
      available: true,
    });
  }

  // 9. Contact extraction status
  const emailFound = resume ? Boolean(resume.contact.email?.value) : /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text);
  const phoneFound = resume ? Boolean(resume.contact.phone?.value) : /(?:\+?\d[\d\s\-()]{7,}\d)/.test(text);
  const nameFound = resume ? Boolean(resume.contact.name?.value) : text.split("\n")[0]?.trim().length > 1;
  const locationFound = resume ? Boolean(resume.contact.location?.value) : false;

  if ((!emailFound || !phoneFound) && !isUnreadableRaw) {
    const missingContact = [!emailFound ? "email" : "", !phoneFound ? "phone" : ""].filter(Boolean);
    issues.push({
      code: "CONTACT_EXTRACTION_INCOMPLETE",
      severity: "compatibility_risk",
      category: "contact",
      message: `Could not detect ${missingContact.join(" and ")} in contact header.`,
      detail: "Recruiters and ATS systems rely on a parseable email and phone number in the main text body (not inside PDF headers/images).",
      remediation: "Place your email and phone number as plain text at the top of the document body.",
      available: true,
    });
  }

  // 10. Duplicate content & headers/footers
  const duplicateContentDetected = doc.duplicateLines.length > 0;
  if (duplicateContentDetected) {
    issues.push({
      code: "DUPLICATE_CONTENT_DETECTED",
      severity: "info",
      category: "duplication",
      message: `Detected ${doc.duplicateLines.length} repeated line(s) across the resume.`,
      detail: "Duplicate bullet points or statements can dilute keyword relevance.",
      remediation: "Remove or consolidate repeated lines.",
      available: true,
    });
  }

  const headerFooterIssues: string[] = [];
  if (doc.repeatedHeaderFooterLines.length > 0) {
    headerFooterIssues.push(
      `Repeated header/footer lines across pages: ${doc.repeatedHeaderFooterLines.slice(0, 3).join("; ")}`
    );
  }

  // Compute overall heuristic parse confidence & status
  let status: "ok" | "degraded" | "unreadable" = "ok";
  let parseConfidence = 0.9;

  if (isUnreadableRaw) {
    status = "unreadable";
    parseConfidence = isCorrupted || isImageOnlyPdf ? 0.1 : 0.2;
  } else if (
    fontEncodingIssues ||
    multiColumnInterleavingRisk ||
    doc.tablesDetected ||
    missingSections.length > 1
  ) {
    status = "degraded";
    parseConfidence = 0.6;
  } else if (issues.some((i) => i.severity === "compatibility_risk")) {
    parseConfidence = 0.8;
  }

  return {
    status,
    parseConfidence,
    isImageOnlyPdf,
    hasInsufficientTextLayer,
    isCorrupted,
    cidGlyphCount,
    garbledGlyphRatio: Number(garbledGlyphRatio.toFixed(4)),
    fontEncodingIssues,
    readingOrderConfidence,
    multiColumnDetected,
    multiColumnInterleavingRisk,
    complexTablesDetected: doc.tablesDetected,
    textInImagesSuspected,
    textClippingSuspected,
    missingSections,
    ambiguousHeadings,
    dateFormatConsistency,
    contactExtractionStatus: {
      emailFound,
      phoneFound,
      nameFound,
      locationFound,
    },
    duplicateContentDetected,
    headerFooterIssues,
    issues,
    unavailableDiagnostics,
  };
}
