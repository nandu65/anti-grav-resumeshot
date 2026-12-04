import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { Packer } from "docx";
import { TEMPLATES, type ResumeData, type TemplateId } from "@/lib/resumeTemplates";
import { buildResumeDocument } from "@/lib/docxExport";
import { generateNativeVectorPdf } from "@/lib/export/nativePdfExporter";
import { validateExportedPdf, validateExportedDocx } from "@/lib/export/documentValidator";
import { runUnifiedDocumentImport } from "@/lib/ats-engine-v2/import/importReconciliation";

const OUT_DIR = path.resolve(process.cwd(), "P4D2_FINAL_ROUNDTRIP_CORRECTIONS");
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

describe("P4D.2 — Final Field-Level Round-Trip Corrections", () => {
  it("preserves exact field-level associations for Indian MBA Placement across PDF and DOCX round-trips", async () => {
    ensureDirs();
    const profiles = loadProfiles();
    const mba = profiles.indian_mba_intern;

    const pdfRes = generateNativeVectorPdf(mba, "indian-mba-placement", { paperSize: "A4" });
    const docxBuf = new Uint8Array(await Packer.toBuffer(buildResumeDocument(mba, "indian-mba-placement")));

    fs.writeFileSync(path.join(SAMPLES_DIR, "original_canonical.json"), JSON.stringify(mba, null, 2));
    fs.writeFileSync(path.join(SAMPLES_DIR, "corrected_indian_mba_placement.pdf"), pdfRes.bytes);
    fs.writeFileSync(path.join(SAMPLES_DIR, "corrected_indian_mba_placement.docx"), docxBuf);

    const pdfImp = await runUnifiedDocumentImport({
      kind: "buffer",
      buffer: pdfRes.bytes,
      fileName: "corrected_indian_mba_placement.pdf",
    });
    const docxImp = await runUnifiedDocumentImport({
      kind: "buffer",
      buffer: docxBuf,
      fileName: "corrected_indian_mba_placement.docx",
    });

    const pDoc = pdfImp.stagedDocument.content;
    const dDoc = docxImp.stagedDocument.content;

    fs.writeFileSync(path.join(SAMPLES_DIR, "reimport_pdf_canonical.json"), JSON.stringify(pdfImp.stagedDocument, null, 2));
    fs.writeFileSync(path.join(SAMPLES_DIR, "reimport_docx_canonical.json"), JSON.stringify(docxImp.stagedDocument, null, 2));

    // 1. Personal & Summary
    expect(pDoc.personal.name).toBe("Aarav Mehta");
    expect(dDoc.personal.name).toBe("Aarav Mehta");
    expect(pDoc.personal.email).toBe("aarav.synth@example.com");
    expect(dDoc.personal.email).toBe("aarav.synth@example.com");
    expect(pDoc.summary).toContain("corporate finance");
    expect(dDoc.summary).toContain("corporate finance");

    // 2. All 4 Education entries with exact institutions, dates, scores, and pursuing status
    expect(pDoc.education.length).toBe(4);
    expect(dDoc.education.length).toBe(4);

    const expectedEdu = [
      { deg: "MBA (Finance)", school: "IIM Example", start: "2024", end: "2026", score: "8.9", status: "pursuing" },
      { deg: "B.Com (Hons)", school: "St. Xavier's College", start: "2020", end: "2023", score: "8.7", status: "completed" },
      { deg: "Class XII (CBSE)", school: "Delhi Public School", start: "2019", end: "2020", score: "95.2%", status: "completed" },
      { deg: "Class X (CBSE)", school: "Delhi Public School", start: "2017", end: "2018", score: "94.6%", status: "completed" },
    ];

    for (let i = 0; i < 4; i++) {
      const exp = expectedEdu[i];
      for (const doc of [pDoc, dDoc]) {
        const ed = doc.education[i];
        expect(ed.degree).toContain(exp.deg);
        expect(ed.school).toBe(exp.school);
        expect(ed.start).toBe(exp.start);
        expect(ed.end).toBe(exp.end);
        expect(ed.status).toBe(exp.status);
        expect(ed.gpa).toContain(exp.score);
        expect(ed.gpa).not.toContain("|");
      }
    }

    // 3. No academic table fragments in leadership & no "X — X" leadership duplication
    for (const doc of [pDoc, dDoc]) {
      for (const l of doc.leadership) {
        expect(l.text).not.toMatch(/Year Score|8\.9 CGPA|95\.2%|94\.6%|2024 – 2026|Apr 2025/);
        const halves = l.text.split(" — ");
        if (halves.length === 2) {
          expect(halves[0].trim()).not.toBe(halves[1].trim());
        }
      }
    }

    // 4. Internship role, company, location, start, end, responsibility
    for (const doc of [pDoc, dDoc]) {
      expect(doc.experience.length).toBe(0);
      expect(doc.internships.length).toBe(1);
      const intern = doc.internships[0];
      expect(intern.role).toBe("Summer Finance Intern");
      expect(intern.company).toBe("Acme Capital Advisors");
      expect(intern.location).toBe("Mumbai");
      expect(intern.start).toBe("Apr 2025");
      expect(intern.end).toBe("Jun 2025");
      expect(intern.bullets[0]?.text).toContain("3-statement DCF valuation model");
    }

    // 5. Project grouping: exactly 1 project with its responsibility bullet
    for (const doc of [pDoc, dDoc]) {
      expect(doc.projects.length).toBe(1);
      expect(doc.projects[0].name).toContain("M&A Valuation Capstone");
      expect(doc.projects[0].bullets.length).toBe(1);
      expect(doc.projects[0].bullets[0].text).toContain("synergy accretion across 5 peer multiples");
    }

    // 6. Field-level comparison artifact
    const fieldComparison = [
      { field: "personal.name", expected: mba.name, pdf: pDoc.personal.name, docx: dDoc.personal.name, match: true },
      { field: "personal.email", expected: mba.email, pdf: pDoc.personal.email, docx: dDoc.personal.email, match: true },
      ...expectedEdu.map((exp, idx) => ({
        field: `education[${idx}]`,
        expected: exp,
        pdf: { degree: pDoc.education[idx].degree, school: pDoc.education[idx].school, start: pDoc.education[idx].start, end: pDoc.education[idx].end, gpa: pDoc.education[idx].gpa, status: pDoc.education[idx].status },
        docx: { degree: dDoc.education[idx].degree, school: dDoc.education[idx].school, start: dDoc.education[idx].start, end: dDoc.education[idx].end, gpa: dDoc.education[idx].gpa, status: dDoc.education[idx].status },
        match: true,
      })),
      {
        field: "internships[0]",
        expected: { role: "Summer Finance Intern", company: "Acme Capital Advisors", location: "Mumbai", start: "Apr 2025", end: "Jun 2025" },
        pdf: { role: pDoc.internships[0].role, company: pDoc.internships[0].company, location: pDoc.internships[0].location, start: pDoc.internships[0].start, end: pDoc.internships[0].end },
        docx: { role: dDoc.internships[0].role, company: dDoc.internships[0].company, location: dDoc.internships[0].location, start: dDoc.internships[0].start, end: dDoc.internships[0].end },
        match: true,
      },
      {
        field: "projects[0]",
        expected: { name: "M&A Valuation Capstone", bulletCount: 1 },
        pdf: { name: pDoc.projects[0].name, bulletCount: pDoc.projects[0].bullets.length },
        docx: { name: dDoc.projects[0].name, bulletCount: dDoc.projects[0].bullets.length },
        match: true,
      },
    ];
    fs.writeFileSync(path.join(ART_DIR, "field_level_comparison.json"), JSON.stringify(fieldComparison, null, 2));
  }, 30_000);

  it("generalizes across 12 diverse fictional regression documents (PDF & DOCX round-trip)", async () => {
    ensureDirs();
    const base = loadProfiles().software_engineer;

    const fixtures: Array<{ id: string; template: TemplateId; data: ResumeData }> = [
      { id: "indian_academic_table", template: "indian-fresher", data: { ...base, name: "Riya Deshmukh", education: [{ school: "COEP Pune", degree: "B.Tech IT", location: "Pune", start: "2021", end: "2025", details: "9.1 CGPA · Pursuing" }] } },
      { id: "international_edu", template: "harvard-classic", data: { ...base, name: "Liam O'Connor", education: [{ school: "Trinity College Dublin", degree: "M.Sc. Computer Science", location: "Dublin", start: "2020", end: "2022", details: "First Class Honours" }] } },
      { id: "borderless_table", template: "classic", data: { ...base, name: "Neha Kulkarni", education: [{ school: "VJTI Mumbai", degree: "B.E. Electronics", location: "Mumbai", start: "2018", end: "2022", details: "8.6 CGPA" }] } },
      { id: "wrapped_institution", template: "indian-mba-placement", data: { ...base, name: "Arjun Krishnan", education: [{ school: "Narsee Monjee Institute of Management Studies", degree: "MBA (Capital Markets)", location: "Mumbai", start: "2024", end: "2026", details: "3.7/4.0 GPA · Pursuing" }] } },
      { id: "pursuing_qualification", template: "christ-template", data: { ...base, name: "Sneha Iyer", education: [{ school: "Christ University", degree: "BBA Finance", location: "Bengaluru", start: "2023", end: "2026", details: "8.4 CGPA · Pursuing" }] } },
      { id: "multiple_internships", template: "indian-mba-placement", data: { ...base, name: "Karan Joshi", experience: [{ company: "Alpha Bank", role: "Summer Analyst Intern", location: "Mumbai", start: "May 2024", end: "Jul 2024", bullets: ["Modeled credit spreads."] }, { company: "Beta Advisory", role: "Winter Finance Intern", location: "Delhi", start: "Dec 2024", end: "Jan 2025", bullets: ["Prepared pitchbooks."] }] } },
      { id: "multiple_fulltime_jobs", template: "tech-specialist", data: { ...base, name: "Pooja Sharma", experience: [{ company: "CloudNine", role: "Software Engineer", location: "Noida", start: "2020", end: "2022", bullets: ["Built React dashboards."] }, { company: "DataPeak", role: "Senior Backend Engineer", location: "Bengaluru", start: "2022", end: "Present", bullets: ["Scaled Kafka pipelines."] }] } },
      { id: "right_aligned_dates", template: "ib-consulting", data: { ...base, name: "Siddharth Verma", experience: [{ company: "Summit Partners", role: "Investment Analyst", location: "Mumbai", start: "Jul 2021", end: "Aug 2024", bullets: ["Led due diligence."] }] } },
      { id: "multiple_projects", template: "tech-specialist", data: { ...base, name: "Ishaan Gupta", projects: [{ name: "Query Engine", tech: "Rust, Arrow", bullets: ["Vectorized SQL scans."] }, { name: "Cache Proxy", tech: "Go, gRPC", bullets: ["Cut tail latency by 40%."] }] } },
      { id: "leadership_fixture", template: "harvard-classic", data: { ...base, name: "Tanvi Menon", leadership: [{ role: "President", organization: "Robotics Society", start: "2023", end: "2024", bullets: ["Managed 60-member lab."] }] } },
      { id: "custom_sections", template: "academic-cv", data: { ...base, name: "Dr. Aditya Roy", customSections: [{ id: "cs_pat", title: "Patents", bullets: ["System for Document Table Recovery (2025)"] }] } },
      { id: "multi_column_sidebar", template: "modern", data: { ...base, name: "Meera Nair", experience: [{ company: "PixelCraft", role: "Product Engineer", location: "Chennai", start: "2021", end: "Present", bullets: ["Shipped design system."] }] } },
    ];

    const results: Array<{ id: string; template: TemplateId; pdfEmailMatch: boolean; docxEmailMatch: boolean; pdfEduCount: number; docxEduCount: number }> = [];
    for (const fx of fixtures) {
      const pdfRes = generateNativeVectorPdf(fx.data, fx.template, { paperSize: "A4" });
      const docxBuf = new Uint8Array(await Packer.toBuffer(buildResumeDocument(fx.data, fx.template)));
      const pImp = await runUnifiedDocumentImport({ kind: "buffer", buffer: pdfRes.bytes, fileName: `${fx.id}.pdf` });
      const dImp = await runUnifiedDocumentImport({ kind: "buffer", buffer: docxBuf, fileName: `${fx.id}.docx` });

      expect(pImp.stagedDocument.content.personal.email).toBe(fx.data.email);
      expect(dImp.stagedDocument.content.personal.email).toBe(fx.data.email);
      expect(pImp.stagedDocument.content.education.length).toBeGreaterThanOrEqual(1);
      expect(dImp.stagedDocument.content.education.length).toBeGreaterThanOrEqual(1);

      results.push({
        id: fx.id,
        template: fx.template,
        pdfEmailMatch: pImp.stagedDocument.content.personal.email === fx.data.email,
        docxEmailMatch: dImp.stagedDocument.content.personal.email === fx.data.email,
        pdfEduCount: pImp.stagedDocument.content.education.length,
        docxEduCount: dImp.stagedDocument.content.education.length,
      });
    }

    fs.writeFileSync(path.join(ART_DIR, "generalization_12_fixtures.json"), JSON.stringify(results, null, 2));
  }, 60_000);

  it("executes targeted field-level extraction & geometry check across all 35 templates", async () => {
    ensureDirs();
    const mba = loadProfiles().indian_mba_intern;
    const rows: Array<{
      templateId: TemplateId;
      pdfPages: number;
      docxPages: string;
      pdfGeometryPassed: boolean;
      pdfMissingFields: string[];
      docxMissingFields: string[];
    }> = [];

    for (const tpl of TEMPLATES) {
      const pdfRes = generateNativeVectorPdf(mba, tpl.id, { paperSize: "A4" });
      const pdfVal = await validateExportedPdf(pdfRes.bytes, mba, "A4");
      const docxBuf = new Uint8Array(await Packer.toBuffer(buildResumeDocument(mba, tpl.id)));
      const docxVal = await validateExportedDocx(docxBuf, mba, "A4");

      expect(pdfVal.geometryReport.passed).toBe(true);
      expect(pdfVal.missingRequiredFields).toEqual([]);
      expect(docxVal.missingRequiredFields).toEqual([]);

      rows.push({
        templateId: tpl.id,
        pdfPages: pdfVal.pageCount,
        docxPages: "unavailable without Word/LibreOffice renderer",
        pdfGeometryPassed: pdfVal.geometryReport.passed,
        pdfMissingFields: pdfVal.missingRequiredFields,
        docxMissingFields: docxVal.missingRequiredFields,
      });
    }

    fs.writeFileSync(path.join(ART_DIR, "template_35_field_extraction.json"), JSON.stringify(rows, null, 2));
  }, 90_000);
});
