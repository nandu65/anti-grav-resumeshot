import type { CanonicalResume } from "../types/canonical.ts";
import type { DocumentDiagnostics } from "../types/diagnostics.ts";
import type { IndependentScore, ScoreSubcomponent } from "../types/analysis.ts";
import { SCORE_B_WEIGHTS, SCORING_CONFIG_VERSION } from "./scoringConfig.ts";

/**
 * Score B: ATS Readiness (0-100)
 * Evaluates purely technical parseability, text layer integrity, reading order, section recognition, contact & date extraction.
 * Does NOT penalize multi-column resumes unless interleaving risk is detected.
 */
export function computeAtsReadinessScore(
  resume: CanonicalResume,
  diagnostics: DocumentDiagnostics
): IndependentScore {
  const isBinaryDocument = resume.metadata.fileType === "pdf" || resume.metadata.fileType === "docx";
  const limitations: string[] = [];
  if (diagnostics.unavailableDiagnostics.length > 0) {
    limitations.push(
      `Partial ATS readiness assessment (${resume.metadata.fileType}): physical layout checks unavailable (${diagnostics.unavailableDiagnostics.join(", ")}).`
    );
  }

  // 1. Text extraction & integrity (30)
  let integrityRatio = 1.0;
  if (diagnostics.isCorrupted || diagnostics.isImageOnlyPdf) integrityRatio = 0;
  else if (diagnostics.hasInsufficientTextLayer) integrityRatio = 0.2;
  else {
    if (diagnostics.fontEncodingIssues) integrityRatio -= 0.45;
    if (diagnostics.textInImagesSuspected) integrityRatio -= 0.25;
  }
  integrityRatio = Math.max(0, integrityRatio);

  // 2. Reading order & layout compatibility (20)
  let layoutRatio = diagnostics.readingOrderConfidence ?? 0;
  if (diagnostics.readingOrderConfidence !== null) {
    if (diagnostics.complexTablesDetected) layoutRatio -= 0.2;
    if (diagnostics.textClippingSuspected) layoutRatio -= 0.1;
  }
  layoutRatio = Math.max(0, Math.min(1, layoutRatio));

  // 3. Section recognition (20)
  const isUnreadable = diagnostics.status === "unreadable";
  const expectedCore = 3; // experience, education, skills
  const missingCount = diagnostics.missingSections.length;
  let sectionRatio = isUnreadable ? 0 : Math.max(0, (expectedCore - missingCount) / expectedCore);
  if (!isUnreadable && diagnostics.ambiguousHeadings.length > 0) sectionRatio = Math.max(0, sectionRatio - 0.15);

  // 4. Contact extraction (15)
  const cStatus = diagnostics.contactExtractionStatus;
  const contactRatio = isUnreadable
    ? 0
    : (cStatus.nameFound ? 0.3 : 0) +
      (cStatus.emailFound ? 0.4 : 0) +
      (cStatus.phoneFound ? 0.3 : 0);

  // 5. Date extraction & consistency (15)
  let dateRatio = isUnreadable ? 0 : diagnostics.dateFormatConsistency.consistent ? 1.0 : 0.65;
  if (!isUnreadable && diagnostics.dateFormatConsistency.formatsDetected.length === 0 && resume.workExperience.length > 0) {
    dateRatio = 0.3;
  }

  const subcomponents: ScoreSubcomponent[] = [
    {
      key: "text_extraction",
      label: isBinaryDocument ? "Text Extraction & Integrity" : "Text Readability (Physical PDF/DOCX Not Tested)",
      earned: Number((SCORE_B_WEIGHTS.textExtractionAndIntegrity * integrityRatio).toFixed(2)),
      max: SCORE_B_WEIGHTS.textExtractionAndIntegrity,
      weight: SCORE_B_WEIGHTS.textExtractionAndIntegrity,
      applicable: isBinaryDocument,
      detail: !isBinaryDocument
        ? "Raw text / builder JSON provided — physical PDF text layer and font encoding were not tested"
        : diagnostics.isImageOnlyPdf
          ? "Image-only PDF: no text layer"
          : diagnostics.fontEncodingIssues
            ? `Font/CID issues detected (${diagnostics.cidGlyphCount} CID tokens)`
            : "Clean extractable text layer",
    },
    {
      key: "reading_order_layout",
      label: isBinaryDocument ? "Reading Order & Layout" : "Layout Geometry (Requires PDF/DOCX Export)",
      earned: Number((SCORE_B_WEIGHTS.readingOrderAndLayout * layoutRatio).toFixed(2)),
      max: SCORE_B_WEIGHTS.readingOrderAndLayout,
      weight: SCORE_B_WEIGHTS.readingOrderAndLayout,
      applicable: isBinaryDocument,
      detail: !isBinaryDocument
        ? "Column geometry and physical layout tables cannot be verified from raw text or builder JSON"
        : diagnostics.multiColumnInterleavingRisk
          ? "Multi-column interleaving risk detected"
          : diagnostics.complexTablesDetected
            ? "Table layout detected"
            : "Clean reading order",
    },
    {
      key: "section_recognition",
      label: "Section Recognition",
      earned: Number((SCORE_B_WEIGHTS.sectionRecognition * sectionRatio).toFixed(2)),
      max: SCORE_B_WEIGHTS.sectionRecognition,
      weight: SCORE_B_WEIGHTS.sectionRecognition,
      applicable: true,
      detail:
        missingCount === 0
          ? "Core sections (Experience, Education, Skills) recognized"
          : `Missing standard section(s): ${diagnostics.missingSections.join(", ")}`,
    },
    {
      key: "contact_extraction",
      label: "Contact Extraction",
      earned: Number((SCORE_B_WEIGHTS.contactExtraction * contactRatio).toFixed(2)),
      max: SCORE_B_WEIGHTS.contactExtraction,
      weight: SCORE_B_WEIGHTS.contactExtraction,
      applicable: true,
      detail: `Name: ${cStatus.nameFound ? "Yes" : "No"}, Email: ${cStatus.emailFound ? "Yes" : "No"}, Phone: ${cStatus.phoneFound ? "Yes" : "No"}`,
    },
    {
      key: "date_extraction",
      label: "Date Extraction & Consistency",
      earned: Number((SCORE_B_WEIGHTS.dateExtractionAndConsistency * dateRatio).toFixed(2)),
      max: SCORE_B_WEIGHTS.dateExtractionAndConsistency,
      weight: SCORE_B_WEIGHTS.dateExtractionAndConsistency,
      applicable: true,
      detail: diagnostics.dateFormatConsistency.consistent
        ? "Consistent date formatting"
        : diagnostics.dateFormatConsistency.issues[0] || "Inconsistent date formatting",
    },
  ];

  const score = Math.max(0, Math.min(100, Math.round(subcomponents.reduce((s, c) => s + c.earned, 0))));

  return {
    score,
    configVersion: SCORING_CONFIG_VERSION,
    confidence: diagnostics.parseConfidence,
    unavailableReason: null,
    subcomponents,
    limitations,
  };
}
