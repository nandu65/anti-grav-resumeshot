import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { Packer } from "docx";
import { TEMPLATES, type ResumeData, type TemplateId } from "@/lib/resumeTemplates";
import { buildResumeDocument } from "@/lib/docxExport";
import { generateNativeVectorPdf } from "@/lib/export/nativePdfExporter";
import { validateExportedPdf, validateExportedDocx } from "@/lib/export/documentValidator";
import { runUnifiedDocumentImport } from "@/lib/ats-engine-v2/import/importReconciliation";
import { extractCanonicalResume } from "@/lib/ats-engine-v2/extraction/resumeExtractor";
import { parseDocumentInput } from "@/lib/ats-engine-v2/parsing/documentParser";

const OUT_DIR = path.resolve(process.cwd(), "P4D1_EXPORT_CORRECTIONS_VALIDATION");
const ART_DIR = path.join(OUT_DIR, "artifacts");
const SAMPLES_DIR = path.join(OUT_DIR, "samples");
const PROFILES_PATH = path.resolve(process.cwd(), "P4C_PROFESSIONAL_TEMPLATE_SYSTEM/artifacts/synthetic_profiles_8.json");

function ensureDirs() {
  fs.mkdirSync(ART_DIR, { recursive: true });
  fs.mkdirSync(SAMPLES_DIR, { recursive: true });
}

function loadProfiles(): Record<string, ResumeData> {
  return JSON.parse(fs.readFileSync(PROFILES_PATH, "utf-8"));
}

function stats(arr: number[]) {
  const s = [...arr].sort((a, b) => a - b);
  const p = (q: number) => Number(s[Math.min(s.length - 1, Math.floor((q / 100) * s.length))].toFixed(2));
  return {
    sampleCount: s.length,
    min: Number(s[0].toFixed(2)),
    median: p(50),
    p95: p(95),
    max: Number(s[s.length - 1].toFixed(2)),
  };
}

function makeScaledProfile(base: ResumeData, targetLength: "1p" | "2p" | "3to4p"): ResumeData {
  if (targetLength === "1p") return base;
  const expCount = targetLength === "2p" ? 7 : 18;
  const skillCount = targetLength === "2p" ? 20 : 60;
  return {
    ...base,
    experience: Array.from({ length: expCount }, (_, i) => ({
      company: `Global Tech Enterprise ${i + 1}`,
      role: `Senior Principal Engineer Level ${i + 1}`,
      location: "Bengaluru, India",
      start: `${2012 + (i % 10)}`,
      end: `${2013 + (i % 10)}`,
      bullets: [
        `Designed distributed microservice pipeline #${i + 1} handling 15M daily events with 99.99% uptime.`,
        `Mentored 12 engineers and reduced p95 API latency by ${18 + i}% across core payment services.`,
        `Implemented automated compliance and observability checks across cloud clusters.`,
      ],
    })),
    skills: [
      {
        category: "Core Stack",
        items: Array.from({ length: skillCount }, (_, i) => `TechCapability_${i + 1}`),
      },
    ],
    customSections: [
      {
        id: "csec_pubs",
        title: "Publications & Patents",
        bullets: Array.from({ length: targetLength === "2p" ? 2 : 6 }, (_, i) => `Patent US-1099${i}-B2: Distributed Ledger Verification`),
      },
    ],
  };
}

describe("P4D.1 — Mandatory Export Corrections & Final Verification", () => {
  it("fixes education table header exclusion (exact 4 rows) and combined internship/experience headings in PDF & DOCX round-trip", async () => {
    ensureDirs();
    const profiles = loadProfiles();
    const mba = profiles.indian_mba_intern;

    const pdfRes = generateNativeVectorPdf(mba, "indian-mba-placement", { paperSize: "A4" });
    const docxBuf = new Uint8Array(await Packer.toBuffer(buildResumeDocument(mba, "indian-mba-placement")));

    fs.writeFileSync(path.join(SAMPLES_DIR, "corrected_indian_mba_placement.pdf"), pdfRes.bytes);
    fs.writeFileSync(path.join(SAMPLES_DIR, "corrected_indian_mba_placement.docx"), docxBuf);

    const pdfReimport = await runUnifiedDocumentImport({
      kind: "buffer",
      buffer: pdfRes.bytes,
      fileName: "corrected_indian_mba_placement.pdf",
    });
    const docxReimport = await runUnifiedDocumentImport({
      kind: "buffer",
      buffer: docxBuf,
      fileName: "corrected_indian_mba_placement.docx",
    });

    // Exactly 4 education rows in both PDF and DOCX (table header excluded)
    expect(pdfReimport.stagedDocument.content.education.length).toBe(4);
    expect(docxReimport.stagedDocument.content.education.length).toBe(4);

    // Combined heading "Summer Internships & Work Experience" preserved 1 internship entry
    const pdfExpTotal =
      pdfReimport.stagedDocument.content.experience.length +
      pdfReimport.stagedDocument.content.internships.length;
    const docxExpTotal =
      docxReimport.stagedDocument.content.experience.length +
      docxReimport.stagedDocument.content.internships.length;
    expect(pdfExpTotal).toBe(1);
    expect(docxExpTotal).toBe(1);
    expect(pdfReimport.stagedDocument.content.internships.length).toBe(1);
    expect(docxReimport.stagedDocument.content.internships.length).toBe(1);

    // Test all additional combined / training headings
    const headingVariants = [
      "Professional Experience & Internships",
      "Work Experience and Projects",
      "Internship Experience",
      "Industrial Training",
      "Articleship",
      "Practical Training",
    ];
    const headingResults: Array<{ heading: string; totalExtracted: number }> = [];
    for (const h of headingVariants) {
      const txt = `Aarav Mehta\naarav@example.com\n${h}\nFinance Intern | Acme Corp | May 2025 - Jul 2025\n- Built DCF model.`;
      const parsed = await parseDocumentInput({ kind: "text", text: txt, fileName: "variant.txt" });
      const can = extractCanonicalResume(parsed);
      const count = can.workExperience.length + can.internshipExperience.length;
      expect(count).toBe(1);
      headingResults.push({ heading: h, totalExtracted: count });
    }

    fs.writeFileSync(path.join(SAMPLES_DIR, "reimport_pdf_canonical.json"), JSON.stringify(pdfReimport.stagedDocument, null, 2));
    fs.writeFileSync(path.join(SAMPLES_DIR, "reimport_docx_canonical.json"), JSON.stringify(docxReimport.stagedDocument, null, 2));
    fs.writeFileSync(
      path.join(ART_DIR, "round_trip_p4d1_comparison.json"),
      JSON.stringify(
        {
          original: {
            name: mba.name,
            email: mba.email,
            educationCount: mba.education.length,
            experiencePlusInternships: mba.experience.length,
          },
          pdfReimport: {
            name: pdfReimport.stagedDocument.content.personal.name,
            email: pdfReimport.stagedDocument.content.personal.email,
            educationCount: pdfReimport.stagedDocument.content.education.length,
            experienceCount: pdfReimport.stagedDocument.content.experience.length,
            internshipCount: pdfReimport.stagedDocument.content.internships.length,
          },
          docxReimport: {
            name: docxReimport.stagedDocument.content.personal.name,
            email: docxReimport.stagedDocument.content.personal.email,
            educationCount: docxReimport.stagedDocument.content.education.length,
            experienceCount: docxReimport.stagedDocument.content.experience.length,
            internshipCount: docxReimport.stagedDocument.content.internships.length,
          },
          headingVariantsTested: headingResults,
        },
        null,
        2
      )
    );
  }, 30_000);

  it("eliminates Sidebar Dark PDF overlap and validates geometry bounding boxes on long names, emails, URLs, and dates", async () => {
    ensureDirs();
    const profiles = loadProfiles();
    const longSidebarProfile: ResumeData = {
      ...profiles.experienced_exec,
      name: "Vikramaditya Chandrasekhar Venkataramanan",
      title: "Senior Vice President of Distributed Cloud Infrastructure & Platform Reliability",
      email: "vikramaditya.chandrasekhar.longemail@enterprise-fintech-platform.example.com",
      location: "Bengaluru, Karnataka, India",
      links: [
        { label: "GitHub", url: "https://github.com/vikramaditya-chandrasekhar/distributed-ledger-architecture-portfolio" },
      ],
      experience: Array.from({ length: 6 }, (_, i) => ({
        company: `Enterprise Financial Clearing Corporation Division ${i + 1}`,
        role: `Senior Principal Systems & Reliability Architect Tier ${i + 1}`,
        location: "Bengaluru, Karnataka",
        start: `Jan ${2015 + i}`,
        end: `Dec ${2016 + i}`,
        bullets: [
          `Architected high-throughput multi-region clearing system #${i + 1} processing 22M daily transactions with 99.995% SLA.`,
          `Led 45 engineers across SRE and platform security teams.`,
        ],
      })),
      skills: [
        { category: "Cloud & Infra", items: Array.from({ length: 30 }, (_, i) => `DistributedSkill_${i + 1}`) },
      ],
    };

    const pdfRes = generateNativeVectorPdf(longSidebarProfile, "sidebar-dark", { paperSize: "A4" });
    const report = await validateExportedPdf(pdfRes.bytes, longSidebarProfile, "A4");

    expect(report.pageCount).toBeGreaterThanOrEqual(2);
    expect(report.geometryReport.passed).toBe(true);
    expect(report.geometryReport.outOfPageBoundsCount).toBe(0);
    expect(report.geometryReport.overlapCount).toBe(0);
    expect(report.geometryReport.blankPageCount).toBe(0);

    fs.writeFileSync(path.join(SAMPLES_DIR, "corrected_sidebar_dark_multipage.pdf"), pdfRes.bytes);
    fs.writeFileSync(path.join(ART_DIR, "sidebar_dark_geometry_report.json"), JSON.stringify(report.geometryReport, null, 2));
  }, 30_000);

  it("embeds SIL OFL NotoSans TTF font programs and preserves exact Unicode currency & punctuation in PDF & DOCX", async () => {
    ensureDirs();
    const profiles = loadProfiles();
    const unicodeProfile: ResumeData = {
      ...profiles.finance_accounting,
      name: "José Müller — Aarav Mehta",
      experience: [
        {
          ...profiles.finance_accounting.experience[0],
          bullets: [
            "Managed a ₹420 Cr portfolio and reduced operating expenses by ₹1.25 lakh.",
            "Generated €50,000 in revenue, managed a £25,000 budget, and delivered $100,000 in savings.",
            "Achieved 98.5% accuracy — “zero” CID errors – verified across • bullet lines.",
          ],
        },
      ],
    };

    const pdfRes = generateNativeVectorPdf(unicodeProfile, "harvard-classic", { paperSize: "A4" });
    expect(pdfRes.fontProgramEmbedded).toBe(true);
    expect(pdfRes.pdfFontFamily).toBe("NotoSans");

    // Inspect raw PDF bytes for embedded /FontFile2 stream & NotoSans descriptor
    const rawLatin1 = Buffer.from(pdfRes.bytes).toString("latin1");
    const hasFontFile2 = rawLatin1.includes("/FontFile2");
    const hasNotoSansRef = rawLatin1.includes("NotoSans");
    expect(hasFontFile2).toBe(true);
    expect(hasNotoSansRef).toBe(true);

    const pdfReport = await validateExportedPdf(pdfRes.bytes, unicodeProfile, "A4");
    expect(pdfReport.hasReplacementGlyphs).toBe(false);
    expect(pdfReport.extractedText).toContain("₹420 Cr");
    expect(pdfReport.extractedText).toContain("₹1.25 lakh");
    expect(pdfReport.extractedText).toContain("€50,000");
    expect(pdfReport.extractedText).toContain("£25,000");
    expect(pdfReport.extractedText).toContain("$100,000");
    expect(pdfReport.extractedText).toContain("98.5%");
    expect(pdfReport.extractedText).toContain("José Müller");

    const docxBuf = new Uint8Array(await Packer.toBuffer(buildResumeDocument(unicodeProfile, "harvard-classic")));
    const docxReport = await validateExportedDocx(docxBuf, unicodeProfile, "A4");
    expect(docxReport.extractedText).toContain("₹420 Cr");
    expect(docxReport.extractedText).toContain("€50,000");
    expect(docxReport.extractedText).toContain("£25,000");

    fs.writeFileSync(path.join(SAMPLES_DIR, "unicode_financial_resume.pdf"), pdfRes.bytes);
    fs.writeFileSync(path.join(SAMPLES_DIR, "unicode_financial_resume.docx"), docxBuf);
    fs.writeFileSync(path.join(SAMPLES_DIR, "a4_export.pdf"), pdfRes.bytes);
    const letterPdf = generateNativeVectorPdf(unicodeProfile, "harvard-classic", { paperSize: "LETTER" });
    fs.writeFileSync(path.join(SAMPLES_DIR, "us_letter_export.pdf"), letterPdf.bytes);

    fs.writeFileSync(
      path.join(ART_DIR, "unicode_font_embedding_report.json"),
      JSON.stringify(
        {
          fontProgramEmbedded: pdfRes.fontProgramEmbedded,
          pdfFontFamily: pdfRes.pdfFontFamily,
          hasFontFile2,
          hasNotoSansRef,
          pdfExtractedText: pdfReport.extractedText,
          docxExtractedText: docxReport.extractedText,
          geometryPassed: pdfReport.geometryReport.passed,
        },
        null,
        2
      )
    );
  }, 30_000);

  it("executes 420-document (35 templates x 3 lengths x 2 paper sizes x 2 formats) multi-page benchmark & failure tests", async () => {
    ensureDirs();
    const profiles = loadProfiles();
    const base = profiles.software_engineer;
    const lengths: Array<"1p" | "2p" | "3to4p"> = ["1p", "2p", "3to4p"];
    const papers: Array<"A4" | "LETTER"> = ["A4", "LETTER"];

    const rows: Array<{
      templateId: TemplateId;
      lengthKind: "1p" | "2p" | "3to4p";
      paperSize: "A4" | "LETTER";
      pdfPages: number;
      pdfBytes: number;
      docxBytes: number;
      pdfMs: number;
      docxMs: number;
      ok: boolean;
    }> = [];
    const pdf1pTimes: number[] = [];
    const pdfMultiTimes: number[] = [];
    const docxTimes: number[] = [];

    for (const tpl of TEMPLATES) {
      for (const len of lengths) {
        const prof = makeScaledProfile(base, len);
        for (const paper of papers) {
          const t0 = performance.now();
          const pdfRes = generateNativeVectorPdf(prof, tpl.id, { paperSize: paper });
          const pdfMs = performance.now() - t0;
          if (len === "1p") pdf1pTimes.push(pdfMs);
          else pdfMultiTimes.push(pdfMs);

          const t1 = performance.now();
          const docxBuf = new Uint8Array(
            await Packer.toBuffer(buildResumeDocument({ ...prof, settings: { paperSize: paper } }, tpl.id))
          );
          const docxMs = performance.now() - t1;
          docxTimes.push(docxMs);

          if (len === "1p") expect(pdfRes.layout.totalPages).toBe(1);
          if (len === "2p") expect(pdfRes.layout.totalPages).toBeGreaterThanOrEqual(2);
          if (len === "3to4p") expect(pdfRes.layout.totalPages).toBeGreaterThanOrEqual(3);

          rows.push({
            templateId: tpl.id,
            lengthKind: len,
            paperSize: paper,
            pdfPages: pdfRes.layout.totalPages,
            pdfBytes: pdfRes.bytes.length,
            docxBytes: docxBuf.length,
            pdfMs: Number(pdfMs.toFixed(2)),
            docxMs: Number(docxMs.toFixed(2)),
            ok: pdfRes.bytes.length > 500 && docxBuf.length > 1000,
          });
        }
      }
    }

    // Save 3+ page academic CV and multi-page tech specialist samples
    const academic3p = generateNativeVectorPdf(makeScaledProfile(profiles.academic_researcher, "3to4p"), "academic-cv", {
      paperSize: "A4",
    });
    fs.writeFileSync(path.join(SAMPLES_DIR, "three_page_academic_cv.pdf"), academic3p.bytes);
    const techMulti = generateNativeVectorPdf(makeScaledProfile(profiles.software_engineer, "2p"), "tech-specialist", {
      paperSize: "A4",
    });
    fs.writeFileSync(path.join(SAMPLES_DIR, "multipage_tech_specialist.pdf"), techMulti.bytes);

    // Verify failure handling on corrupted PDF & DOCX bytes
    await expect(
      validateExportedPdf(new Uint8Array([0, 1, 2, 3]), base, "A4")
    ).rejects.toThrow();
    await expect(
      validateExportedDocx(new Uint8Array([0, 1, 2, 3]), base, "A4")
    ).rejects.toThrow();

    const perfArtifact = {
      benchmarkRunId: `p4d1_${Date.now()}`,
      timestamp: new Date().toISOString(),
      environment: {
        node: process.version,
        platform: process.platform,
        cpus: os.cpus().length,
      },
      totalMatrixPairs: rows.length,
      totalDocumentsGenerated: rows.length * 2,
      failures: rows.filter((r) => !r.ok).length,
      pdf1PageMs: stats(pdf1pTimes),
      pdfMultiPageMs: stats(pdfMultiTimes),
      docxAllMs: stats(docxTimes),
    };

    expect(rows.length).toBe(210); // 35 * 3 * 2 = 210 pairs => 420 generated documents (PDF + DOCX)
    expect(perfArtifact.failures).toBe(0);

    fs.writeFileSync(path.join(ART_DIR, "multipage_matrix_420.json"), JSON.stringify({ totalPairs: rows.length, totalDocuments: rows.length * 2, rows }, null, 2));
    fs.writeFileSync(path.join(ART_DIR, "performance_p4d1_run.json"), JSON.stringify(perfArtifact, null, 2));
  }, 90_000);
});
