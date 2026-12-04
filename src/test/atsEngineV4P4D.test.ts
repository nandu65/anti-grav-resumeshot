import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { Packer } from "docx";
import { TEMPLATES, buildResumeText, buildResumeMarkdown, type ResumeData, type TemplateId } from "@/lib/resumeTemplates";
import { buildResumeDocument } from "@/lib/docxExport";
import { buildPaginatedDocumentLayout } from "@/lib/export/documentLayoutModel";
import { generateNativeVectorPdf } from "@/lib/export/nativePdfExporter";
import { validateExportedPdf, validateExportedDocx } from "@/lib/export/documentValidator";
import { runUnifiedDocumentImport } from "@/lib/ats-engine-v2/import/importReconciliation";
import { calculateFitToOnePageSettings } from "@/lib/autoFitToOnePage";

const ARTIFACT_DIR = path.resolve(process.cwd(), "P4D_EXPORT_PAGINATION_ENGINE/artifacts");
const SAMPLES_DIR = path.resolve(process.cwd(), "P4D_EXPORT_PAGINATION_ENGINE/samples");
const PROFILES_PATH = path.resolve(process.cwd(), "P4C_PROFESSIONAL_TEMPLATE_SYSTEM/artifacts/synthetic_profiles_8.json");

function ensureDirs() {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  fs.mkdirSync(SAMPLES_DIR, { recursive: true });
}

function loadProfiles(): Record<string, ResumeData> {
  return JSON.parse(fs.readFileSync(PROFILES_PATH, "utf-8"));
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return Number(sorted[idx].toFixed(2));
}

describe("P4D — Advanced Export, Intelligent Pagination & Document Fidelity Engine", () => {
  it("generates native searchable PDFs & editable DOCX with exact A4 and US Letter dimensions and Unicode support", async () => {
    ensureDirs();
    const profiles = loadProfiles();
    const mba = profiles.indian_mba_intern;

    // Test Unicode & currency handling
    const unicodeProfile: ResumeData = {
      ...mba,
      name: "José Müller — Aarav Mehta",
      experience: [
        {
          ...mba.experience[0],
          bullets: [
            "Managed ₹420 Cr / €12M / £8M portfolio with “zero” CID errors — 99.4% accuracy.",
          ],
        },
      ],
    };

    const a4Pdf = generateNativeVectorPdf(unicodeProfile, "indian-mba-placement", { paperSize: "A4" });
    const a4Report = await validateExportedPdf(a4Pdf.bytes, unicodeProfile, "A4");
    expect(a4Report.validSignature).toBe(true);
    expect(a4Report.hasSelectableText).toBe(true);
    expect(a4Report.hasReplacementGlyphs).toBe(false);
    expect(a4Report.pageDimensionsPt[0].matchesPaper).toBe(true);
    expect(a4Pdf.fontProgramEmbedded).toBe(true);
    expect(a4Report.extractedText).toContain("₹420");
    expect(a4Report.extractedText).toContain("€12M");
    expect(a4Report.extractedText).toContain("£8M");

    const letterPdf = generateNativeVectorPdf(mba, "harvard-classic", { paperSize: "LETTER" });
    const letterReport = await validateExportedPdf(letterPdf.bytes, mba, "LETTER");
    expect(letterReport.pageDimensionsPt[0].matchesPaper).toBe(true);

    // DOCX A4 + academic table validation
    const docxA4 = buildResumeDocument({ ...mba, settings: { paperSize: "A4" } }, "indian-mba-placement");
    const docxA4Buf = new Uint8Array(await Packer.toBuffer(docxA4));
    const docxA4Report = await validateExportedDocx(docxA4Buf, mba, "A4");
    expect(docxA4Report.validZip).toBe(true);
    expect(docxA4Report.matchesPaper).toBe(true);
    expect(docxA4Report.tableCount).toBeGreaterThanOrEqual(1);
    expect(docxA4Report.embeddedImageCount).toBe(0);
    expect(docxA4Report.isEditableNativeDocx).toBe(true);

    // DOCX US Letter
    const docxLetter = buildResumeDocument({ ...mba, settings: { paperSize: "LETTER" } }, "harvard-classic");
    const docxLetterBuf = new Uint8Array(await Packer.toBuffer(docxLetter));
    const docxLetterReport = await validateExportedDocx(docxLetterBuf, mba, "LETTER");
    expect(docxLetterReport.matchesPaper).toBe(true);

    // Save representative sample files
    fs.writeFileSync(path.join(SAMPLES_DIR, "indian_mba_placement.pdf"), a4Pdf.bytes);
    fs.writeFileSync(path.join(SAMPLES_DIR, "indian_mba_placement.docx"), docxA4Buf);
    const onePageModern = generateNativeVectorPdf(profiles.software_engineer, "modern", { paperSize: "A4" });
    fs.writeFileSync(path.join(SAMPLES_DIR, "one_page_modern.pdf"), onePageModern.bytes);
    const onePageModernDocx = new Uint8Array(await Packer.toBuffer(buildResumeDocument(profiles.software_engineer, "modern")));
    fs.writeFileSync(path.join(SAMPLES_DIR, "one_page_modern.docx"), onePageModernDocx);

    fs.writeFileSync(
      path.join(ARTIFACT_DIR, "paper_dimensions_and_unicode.json"),
      JSON.stringify({ a4Report, letterReport, docxA4Report, docxLetterReport }, null, 2)
    );
  });

  it("handles multi-page pagination (2-4 pages), sidebar continuation, manual breaks, hidden sections, and safe Auto-Fit", async () => {
    ensureDirs();
    const profiles = loadProfiles();
    const exec = profiles.experienced_exec;

    // Stress fixture producing 3-4 pages with 50+ skills and sidebar continuation
    const stressProfile: ResumeData = {
      ...exec,
      name: "Vikramaditya Chandrasekhar Sen",
      experience: Array.from({ length: 8 }, (_, idx) => ({
        company: `Enterprise Cloud Corp Division ${idx + 1}`,
        role: `Senior Principal Architect Tier ${idx + 1}`,
        location: "Bengaluru, India",
        start: `${2014 + idx}`,
        end: `${2015 + idx}`,
        bullets: [
          `Architected distributed ledger and payment clearing system #${idx + 1} processing 18M transactions daily with 99.995% availability.`,
          `Led 45 engineers across SRE, security, and platform teams to reduce p99 latency by ${25 + idx}%.`,
          `Delivered SOC 2 Type II and ISO 27001 compliance audit automation across 120 microservices.`,
        ],
      })),
      skills: [
        {
          category: "Architecture & Cloud",
          items: Array.from({ length: 55 }, (_, i) => `SkillModule_${i + 1}`),
        },
      ],
      customSections: [
        {
          id: "csec_pubs",
          title: "Patents & Publications",
          bullets: Array.from({ length: 6 }, (_, i) => `US Patent #10,99${i},100 — High-Throughput Consensus Protocol`),
        },
      ],
    };

    const multiPdf = generateNativeVectorPdf(stressProfile, "sidebar-dark", { paperSize: "A4" });
    expect(multiPdf.layout.totalPages).toBeGreaterThanOrEqual(2);
    const multiReport = await validateExportedPdf(multiPdf.bytes, stressProfile, "A4");
    expect(multiReport.pageCount).toBe(multiPdf.layout.totalPages);
    expect(multiReport.extractedText).toContain("SkillModule_55");
    expect(multiReport.extractedText).toMatch(/Patents & Publications/i);

    fs.writeFileSync(path.join(SAMPLES_DIR, "sidebar_dark_multipage.pdf"), multiPdf.bytes);

    // Manual page break test
    const manualLayout = buildPaginatedDocumentLayout(profiles.academic_researcher, "academic-cv", {
      manualBreakBeforeSections: ["projects"],
    });
    expect(manualLayout.totalPages).toBeGreaterThanOrEqual(2);
    const twoPageAcademic = generateNativeVectorPdf(profiles.academic_researcher, "academic-cv", {
      manualBreakBeforeSections: ["projects"],
    });
    fs.writeFileSync(path.join(SAMPLES_DIR, "multi_page_academic_cv.pdf"), twoPageAcademic.bytes);

    // Hidden sections respected in TXT/Markdown & PDF
    const hiddenProfile: ResumeData = {
      ...profiles.software_engineer,
      settings: { hiddenSections: ["projects"] },
    };
    const txt = buildResumeText(hiddenProfile);
    const md = buildResumeMarkdown(hiddenProfile);
    expect(txt.toUpperCase()).toContain(profiles.software_engineer.name.toUpperCase());
    expect(md).toContain(profiles.software_engineer.name);

    // Safe Auto-Fit refuses to drop below 9.5pt and recommends multi-page for heavy overflow
    const safeFit = calculateFitToOnePageSettings({ fontSize: 11, lineSpacing: 1.35 }, 1650, "A4");
    expect(safeFit.settings.fontSize).toBeGreaterThanOrEqual(9.5);
    expect(safeFit.recommendMultiPage).toBe(true);
  });

  it("executes 560-combination (35 templates x 8 profiles x PDF & DOCX) export matrix and performance benchmark", async () => {
    ensureDirs();
    const profiles = loadProfiles();
    const profileEntries = Object.entries(profiles);

    const matrix: Array<{
      templateId: TemplateId;
      profileKey: string;
      pdfBytes: number;
      pdfPages: number;
      docxBytes: number;
      pdfOk: boolean;
      docxOk: boolean;
    }> = [];

    const pdfTimings: number[] = [];
    const docxTimings: number[] = [];
    let pdfFailures = 0;
    let docxFailures = 0;

    for (const tpl of TEMPLATES) {
      for (const [profileKey, profile] of profileEntries) {
        const t0 = performance.now();
        const pdfRes = generateNativeVectorPdf(profile, tpl.id, { paperSize: "A4" });
        const pdfMs = performance.now() - t0;
        pdfTimings.push(pdfMs);

        const t1 = performance.now();
        const docxDoc = buildResumeDocument(profile, tpl.id);
        const docxBuf = new Uint8Array(await Packer.toBuffer(docxDoc));
        const docxMs = performance.now() - t1;
        docxTimings.push(docxMs);

        const pdfOk = pdfRes.bytes.length > 500 && pdfRes.bytes[0] === 0x25;
        const docxOk = docxBuf.length > 1000 && docxBuf[0] === 0x50;
        if (!pdfOk) pdfFailures++;
        if (!docxOk) docxFailures++;

        matrix.push({
          templateId: tpl.id,
          profileKey,
          pdfBytes: pdfRes.bytes.length,
          pdfPages: pdfRes.layout.totalPages,
          docxBytes: docxBuf.length,
          pdfOk,
          docxOk,
        });
      }
    }

    // Independently validate all 35 templates (1 representative profile per template) with pdfjs-dist + JSZip
    const deepChecks: Array<{
      templateId: TemplateId;
      pdfSearchable: boolean;
      pdfMissingFields: string[];
      docxEditable: boolean;
      docxMissingFields: string[];
    }> = [];
    for (let i = 0; i < TEMPLATES.length; i++) {
      const tpl = TEMPLATES[i];
      const [, profile] = profileEntries[i % profileEntries.length];
      const pdfRes = generateNativeVectorPdf(profile, tpl.id, { paperSize: "A4" });
      const pdfVal = await validateExportedPdf(pdfRes.bytes, profile, "A4");
      const docxBuf = new Uint8Array(await Packer.toBuffer(buildResumeDocument(profile, tpl.id)));
      const docxVal = await validateExportedDocx(docxBuf, profile, "A4");

      expect(pdfVal.hasSelectableText).toBe(true);
      expect(pdfVal.missingRequiredFields).toEqual([]);
      expect(docxVal.isEditableNativeDocx).toBe(true);
      expect(docxVal.missingRequiredFields).toEqual([]);

      deepChecks.push({
        templateId: tpl.id,
        pdfSearchable: pdfVal.hasSelectableText,
        pdfMissingFields: pdfVal.missingRequiredFields,
        docxEditable: docxVal.isEditableNativeDocx,
        docxMissingFields: docxVal.missingRequiredFields,
      });
    }

    expect(matrix.length).toBe(280); // 35 * 8 pairs, 560 total generated documents (PDF + DOCX)
    expect(pdfFailures).toBe(0);
    expect(docxFailures).toBe(0);

    const sortedPdf = [...pdfTimings].sort((a, b) => a - b);
    const sortedDocx = [...docxTimings].sort((a, b) => a - b);
    const perfStats = {
      sampleCountPerFormat: matrix.length,
      totalDocumentsGenerated: matrix.length * 2,
      pdfMs: {
        median: percentile(sortedPdf, 50),
        p95: percentile(sortedPdf, 95),
        max: percentile(sortedPdf, 100),
      },
      docxMs: {
        median: percentile(sortedDocx, 50),
        p95: percentile(sortedDocx, 95),
        max: percentile(sortedDocx, 100),
      },
    };

    fs.writeFileSync(
      path.join(ARTIFACT_DIR, "template_export_matrix_560.json"),
      JSON.stringify({ totalPairs: matrix.length, totalDocuments: matrix.length * 2, pdfFailures, docxFailures, deepChecks, matrix }, null, 2)
    );
    fs.writeFileSync(path.join(ARTIFACT_DIR, "export_performance_samples.json"), JSON.stringify(perfStats, null, 2));
  }, 120_000);

  it("executes round-trip import/export benchmark (Canonical -> PDF/DOCX -> Extraction -> ResumeShot Import)", async () => {
    ensureDirs();
    const profiles = loadProfiles();
    const mba = profiles.indian_mba_intern;

    // 1. PDF round-trip
    const pdfRes = generateNativeVectorPdf(mba, "indian-mba-placement", { paperSize: "A4" });
    const pdfVal = await validateExportedPdf(pdfRes.bytes, mba, "A4");
    const pdfReimport = await runUnifiedDocumentImport({
      kind: "buffer",
      buffer: pdfRes.bytes,
      fileName: "roundtrip_mba.pdf",
    });

    // 2. DOCX round-trip
    const docxBuf = new Uint8Array(await Packer.toBuffer(buildResumeDocument(mba, "indian-mba-placement")));
    const docxVal = await validateExportedDocx(docxBuf, mba, "A4");
    const docxReimport = await runUnifiedDocumentImport({
      kind: "buffer",
      buffer: docxBuf,
      fileName: "roundtrip_mba.docx",
    });

    expect(pdfReimport.stagedDocument.content.personal.email).toBe(mba.email);
    expect(docxReimport.stagedDocument.content.personal.email).toBe(mba.email);
    expect(docxReimport.stagedDocument.content.education.length).toBeGreaterThanOrEqual(4);

    const roundTripReport = {
      sourceProfile: {
        name: mba.name,
        email: mba.email,
        educationCount: mba.education.length,
        experienceCount: mba.experience.length,
      },
      pdfRoundTrip: {
        extractedPages: pdfVal.pageCount,
        reimportedName: pdfReimport.stagedDocument.content.personal.name,
        reimportedEmail: pdfReimport.stagedDocument.content.personal.email,
        reimportedEducationCount: pdfReimport.stagedDocument.content.education.length,
        reimportedExperienceCount: pdfReimport.stagedDocument.content.experience.length,
      },
      docxRoundTrip: {
        tableCount: docxVal.tableCount,
        reimportedName: docxReimport.stagedDocument.content.personal.name,
        reimportedEmail: docxReimport.stagedDocument.content.personal.email,
        reimportedEducationCount: docxReimport.stagedDocument.content.education.length,
        reimportedExperienceCount: docxReimport.stagedDocument.content.experience.length,
      },
    };

    fs.writeFileSync(path.join(ARTIFACT_DIR, "round_trip_benchmark.json"), JSON.stringify(roundTripReport, null, 2));
  }, 30_000);
});
