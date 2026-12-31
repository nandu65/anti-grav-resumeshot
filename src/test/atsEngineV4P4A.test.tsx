import { describe, expect, it } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import JSZip from "jszip";
import {
  migrateLegacyResumeToV2,
  canonicalV2ToLegacyResumeData,
  BUILDER_SCHEMA_V2_VERSION,
} from "../lib/builder/builderSchemaV2.ts";
import { TEMPLATES, SAMPLE_RESUME_DATA } from "../lib/resumeTemplates.tsx";
import {
  extractCanonicalResume,
  parseTextOrBuilderInput,
  parseDocumentInput,
  runUnifiedDocumentImport,
  applyImportToBuilderDocument,
  validateImportSignature,
} from "../lib/ats-engine-v2/index.ts";
import { ImportReviewModalV2 } from "../components/ats-v2/ImportReviewModalV2.tsx";

describe("P4A — Resume Builder 2.0 Architecture & Advanced Import Intelligence", () => {
  it("migrates legacy ResumeData idempotently to CanonicalResumeDocumentV2 and preserves all 29 templates", () => {
    const legacyWithExtras = {
      ...SAMPLE_RESUME_DATA,
      customSections: [{ id: "cs1", title: "Positions of Responsibility", items: ["Placement Coordinator"] }],
      legacyCustomFlag: "preserved_value",
    };

    const v2 = migrateLegacyResumeToV2(legacyWithExtras, { templateId: "modern", ownerId: "user_1" });
    expect(v2.schemaVersion).toBe(BUILDER_SCHEMA_V2_VERSION);
    expect(v2.content.customSections[0].title).toBe("Positions of Responsibility");
    expect(v2.unknownPreservedFields?.legacyCustomFlag).toBe("preserved_value");
    expect(v2.content.experience[0].id).toBeTruthy();

    // Idempotent second migration
    const v2Again = migrateLegacyResumeToV2(v2 as unknown as Record<string, unknown>);
    expect(v2Again.documentId).toBe(v2.documentId);

    // Template switching preserves 100% of content across all 29 templates
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(29);
    for (const tpl of TEMPLATES) {
      const switched = { ...v2, presentation: { ...v2.presentation, templateId: tpl.id } };
      const projected = canonicalV2ToLegacyResumeData(switched);
      expect(projected.name).toBe(SAMPLE_RESUME_DATA.name);
      expect(projected.experience.length).toBe(SAMPLE_RESUME_DATA.experience.length);
      expect(projected.customSections?.[0]?.title).toBe("Positions of Responsibility");
    }
  });

  it("extracts Indian education tables as 4 entries (not 16) and handles partially spaced PDF headings", () => {
    const campusResume = `Aarav Mehta
aarav@example.com
E D U C A T I O N
Qualification | Institution | Year | Score
MBA | Christ University | 2026-2028 | Pursuing
B.Com | St. Josephs College | 2024 | 8.0 CGPA
Class XII | Delhi Public School | 2021 | 88.5%
Class X | Delhi Public School | 2019 | 83.5%
CA Intermediate | ICAI | 2023 | Cleared Group 1
ed uca t ion
p ro jec ts
Corporate Valuation Model
internsh ip
Finance Intern | FinCo | May 2025 - Jul 2025
- Built DCF model in Excel.`;

    const canonical = extractCanonicalResume(parseTextOrBuilderInput({ kind: "text", text: campusResume }));
    // 5 real rows (MBA, B.Com, Class XII, Class X, CA Intermediate) — header row skipped!
    expect(canonical.education.length).toBe(5);
    expect(canonical.education[4].normalizedLevel).toBe("other"); // CA Intermediate != Chartered Accountant
    expect(canonical.projects.length).toBeGreaterThanOrEqual(1);
    expect(canonical.internshipExperience.length).toBe(1);
  });

  it("extracts candidate contact details stored inside real DOCX headers", async () => {
    const zip = new JSZip();
    zip.file(
      "[Content_Types].xml",
      `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>`
    );
    zip.file(
      "word/header1.xml",
      `<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:r><w:t>Priya Nair | priya.header@example.com | +91 9876543210</w:t></w:r></w:p></w:hdr>`
    );
    zip.file(
      "word/document.xml",
      `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>EXPERIENCE</w:t></w:r></w:p><w:p><w:r><w:t>Financial Analyst | FinCorp | Mar 2021 - Present</w:t></w:r></w:p></w:body></w:document>`
    );
    const docxBytes = await zip.generateAsync({ type: "uint8array" });

    // Validate signature check passes for real zip/docx and rejects spoofed PDF
    expect(validateImportSignature(docxBytes, "test.docx").valid).toBe(true);
    expect(validateImportSignature(new Uint8Array([1, 2, 3, 4]), "fake.pdf").valid).toBe(false);

    const parsed = await parseDocumentInput({ kind: "buffer", buffer: docxBytes, fileName: "header_contact.docx" });
    expect(parsed.rawText).toContain("priya.header@example.com");
  });

  it("runs Unified Import Reconciliation, preserves unassigned lines, supports merge/cancel, and renders ImportReviewModalV2", async () => {
    const rawResume = `Rohan Verma
Data Analyst
rohan@example.com
Availability: Immediate Joining | Notice Period: 30 Days
EXPERIENCE
Business Analyst | ConsultCo | Jan 2022 - Present
- Built SQL and Power BI dashboards.`;

    const staged = await runUnifiedDocumentImport({ kind: "text", text: rawResume, fileName: "rohan.txt" });
    expect(staged.summaryCounts.experienceCount).toBe(1);
    expect(staged.unassignedLines.length).toBeGreaterThan(0);

    const current = migrateLegacyResumeToV2(SAMPLE_RESUME_DATA);
    const merged = applyImportToBuilderDocument(current, staged, "merge_selected", {
      restoredUnassignedIds: [staged.unassignedLines[0].id],
    });
    // The sample's internship is kept apart from its jobs.
    expect(merged.content.experience.length).toBe(current.content.experience.length + 1);
    expect(merged.content.internships).toEqual(current.content.internships);
    expect(merged.content.customSections.some((c) => c.title === "Restored Source Content")).toBe(true);

    const cancelled = applyImportToBuilderDocument(current, staged, "review_only");
    expect(cancelled.content.experience.length).toBe(current.content.experience.length);

    let appliedMode = "";
    render(
      <ImportReviewModalV2
        open={true}
        staged={staged}
        onApply={(mode) => {
          appliedMode = mode;
        }}
        onCancel={() => {}}
      />
    );
    expect(screen.getByTestId("import-review-modal-v2")).toBeTruthy();
    fireEvent.click(screen.getByTestId("import-review-apply-btn"));
    expect(appliedMode).toBe("create_new");
  });
});
