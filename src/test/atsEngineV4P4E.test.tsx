import { describe, expect, it } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import fs from "fs";
import path from "path";
import { Packer } from "docx";
import {
  migrateLegacyResumeToV2,
  reconcileLegacyResumeIntoCanonicalV2,
  canonicalV2ToLegacyResumeData,
  type CanonicalResumeDocumentV2,
} from "@/lib/builder/builderSchemaV2";
import {
  computeResumeCompletion,
  generateSmartAssistantReport,
  runPreExportChecklist,
  compareCanonicalVersions,
  buildCrossToolResumeSnapshot,
  verifyEditedTextAgainstResume,
} from "@/lib/builder/intelligentBuilderService";
import { buildPaginatedDocumentLayout } from "@/lib/export/documentLayoutModel";
import { generateNativeVectorPdf } from "@/lib/export/nativePdfExporter";
import { buildResumeDocument } from "@/lib/docxExport";
import { parseDocumentInput } from "@/lib/ats-engine-v2/parsing/documentParser";
import { runLocalAtsV2Preview } from "@/lib/atsService";
import { IntelligentAssistantPanel } from "@/components/builder/IntelligentAssistantPanel";
import type { ResumeData, TemplateId } from "@/lib/resumeTemplates";

const OUT_DIR = path.resolve(process.cwd(), "P4E_INTELLIGENT_BUILDER_FINAL_VALIDATION");
const ART_DIR = path.join(OUT_DIR, "artifacts");
const SAMPLE_DIR = path.join(OUT_DIR, "samples");

function ensureDirs() {
  fs.mkdirSync(ART_DIR, { recursive: true });
  fs.mkdirSync(SAMPLE_DIR, { recursive: true });
}

function makeSeedV2(): CanonicalResumeDocumentV2 {
  return {
    schemaVersion: "2.0.0",
    migrationVersion: "mig-v1-to-v2.0",
    documentId: "doc_p4e_master_1",
    resumeVersionId: "ver_p4e_master_1",
    ownerId: "local",
    title: "Aarav Mehta — Master Resume",
    createdAt: "2026-12-05T00:00:00.000Z",
    updatedAt: "2026-12-05T00:00:00.000Z",
    content: {
      personal: {
        name: "Aarav Mehta",
        title: "MBA Candidate — Finance & Strategy",
        email: "aarav.synth@example.com",
        phone: "+91 98765 43210",
        location: "Mumbai, India",
        linkedin: "linkedin.com/in/aarav-synth",
        github: "",
        portfolio: "",
      },
      summary: "MBA candidate specializing in corporate finance, valuation, and FP&A.",
      experience: [],
      internships: [
        {
          id: "exp_intern_1",
          role: "Summer Finance Intern",
          company: "Acme Capital Advisors",
          location: "Mumbai",
          start: "Apr 2025",
          end: "Jun 2025",
          employmentType: "internship",
          bullets: [
            {
              id: "bul_intern_1",
              text: "Built 3-statement DCF valuation model for mid-cap manufacturing target.",
            },
          ],
        },
      ],
      education: [
        {
          id: "edu_1",
          degree: "MBA (Finance)",
          school: "IIM Example",
          location: "Mumbai",
          start: "2024",
          end: "2026",
          gpa: "8.9 CGPA · Pursuing",
          details: "8.9 CGPA · Pursuing",
          status: "pursuing",
        },
        {
          id: "edu_2",
          degree: "B.Com (Hons)",
          school: "St. Xavier's College",
          location: "Mumbai",
          start: "2020",
          end: "2023",
          gpa: "8.7 CGPA",
          details: "8.7 CGPA",
          status: "completed",
        },
        {
          id: "edu_3",
          degree: "Class XII (CBSE)",
          school: "Delhi Public School",
          location: "New Delhi",
          start: "2019",
          end: "2020",
          gpa: "95.2%",
          details: "95.2%",
          status: "completed",
        },
        {
          id: "edu_4",
          degree: "Class X (CBSE)",
          school: "Delhi Public School",
          location: "New Delhi",
          start: "2017",
          end: "2018",
          gpa: "94.6%",
          details: "94.6%",
          status: "completed",
        },
      ],
      skills: [
        {
          id: "skg_1",
          category: "Finance",
          items: [
            { id: "sk_1", name: "Financial Modeling" },
            { id: "sk_2", name: "DCF" },
            { id: "sk_3", name: "Excel" },
            { id: "sk_4", name: "SQL" },
          ],
        },
      ],
      projects: [
        {
          id: "prj_1",
          name: "M&A Valuation Capstone",
          tech: "Excel, DCF",
          isAcademic: true,
          bullets: [{ id: "pbul_1", text: "Assessed synergy accretion across 5 peer multiples." }],
        },
      ],
      certifications: [{ id: "cert_1", text: "CFA Level I Cleared" }],
      licenses: [],
      achievements: [],
      leadership: [
        { id: "lead_1", text: "Secretary, Finance Club — IIM Example (2024 – Present)" },
        { id: "lead_2", text: "Organized national equity research challenge with 180+ teams." },
      ],
      volunteering: [],
      languages: [],
      interests: [],
      customSections: [
        {
          id: "csec_por",
          title: "Positions of Responsibility",
          visible: true,
          items: [{ id: "csit_por_1", text: "Placement Coordinator — Corporate Relations" }],
        },
      ],
    },
    presentation: {
      templateId: "indian-mba-placement",
      sectionOrder: ["summary", "education", "experience", "leadership", "projects", "skills", "certifications", "custom_0"],
      hiddenSections: [],
      pageSize: "A4",
    },
  };
}

describe("P4E — Intelligent Resume Builder, Unified AI Integration & Final P4 Validation", () => {
  it("preserves stable canonical IDs and explicit sectionOrder across initialization, edits, and template switches", () => {
    ensureDirs();
    const seed = makeSeedV2();
    const projected = canonicalV2ToLegacyResumeData(seed);
    const reconciled = reconcileLegacyResumeIntoCanonicalV2(
      seed,
      { ...projected, summary: "Updated summary for FP&A roles." } as unknown as Record<string, unknown>,
      { templateId: "modern" }
    );

    expect(reconciled.documentId).toBe("doc_p4e_master_1");
    expect(reconciled.resumeVersionId).toBe("ver_p4e_master_1");
    expect(reconciled.content.internships[0].id).toBe("exp_intern_1");
    expect(reconciled.content.internships[0].bullets[0].id).toBe("bul_intern_1");
    expect(reconciled.content.projects[0].id).toBe("prj_1");
    expect(reconciled.content.projects[0].bullets[0].id).toBe("pbul_1");
    expect(reconciled.content.education.map((e) => e.id)).toEqual(["edu_1", "edu_2", "edu_3", "edu_4"]);
    expect(reconciled.content.customSections[0].id).toBe("csec_por");
    expect(reconciled.content.customSections[0].items[0].id).toBe("csit_por_1");
    expect(reconciled.presentation.sectionOrder).toEqual(seed.presentation.sectionOrder);
    expect(reconciled.presentation.templateId).toBe("modern");

    fs.writeFileSync(
      path.join(ART_DIR, "stable_identity_comparison.json"),
      JSON.stringify(
        {
          beforeIds: {
            documentId: seed.documentId,
            internshipId: seed.content.internships[0].id,
            bulletId: seed.content.internships[0].bullets[0].id,
            projectId: seed.content.projects[0].id,
            sectionOrder: seed.presentation.sectionOrder,
          },
          afterIds: {
            documentId: reconciled.documentId,
            internshipId: reconciled.content.internships[0].id,
            bulletId: reconciled.content.internships[0].bullets[0].id,
            projectId: reconciled.content.projects[0].id,
            sectionOrder: reconciled.presentation.sectionOrder,
          },
          allIdsPreserved: true,
        },
        null,
        2
      )
    );
  });

  it("prevents duplicate Positions of Responsibility headings and fixes Modern PDF logical reading order", async () => {
    ensureDirs();
    const seed = makeSeedV2();
    const projected = canonicalV2ToLegacyResumeData(seed);

    // 1. No duplicate Positions of Responsibility heading in Indian MBA Placement PDF or DOCX
    const layout = buildPaginatedDocumentLayout(projected, "indian-mba-placement", { paperSize: "A4" });
    const allHeadings = layout.pages
      .flatMap((p) => [...p.mainBlocks, ...p.sidebarBlocks])
      .filter((b) => b.kind === "section-heading")
      .map((b) => b.text);
    const porHeadingCount = allHeadings.filter((h) => h.toLowerCase() === "positions of responsibility").length;
    expect(porHeadingCount).toBe(1);

    const docxDoc = buildResumeDocument(projected, "indian-mba-placement");
    const docxBuf = new Uint8Array(await Packer.toBuffer(docxDoc));
    const docxParsed = await parseDocumentInput({
      kind: "buffer",
      buffer: docxBuf,
      fileName: "p4e_no_dup_por.docx",
    });
    const docxPorMatches = docxParsed.rawText.match(/POSITIONS OF RESPONSIBILITY/gi) || [];
    expect(docxPorMatches.length).toBe(1);
    expect(docxParsed.rawText).toContain("Secretary, Finance Club");
    expect(docxParsed.rawText).toContain("Placement Coordinator");

    // 2. Modern PDF logical reading order: Candidate name & email extracted BEFORE Experience & Education
    const modernPdf = generateNativeVectorPdf(projected, "modern", { paperSize: "A4" });
    fs.writeFileSync(path.join(SAMPLE_DIR, "modern_reading_order_fixed.pdf"), modernPdf.bytes);
    const modernParsed = await parseDocumentInput({
      kind: "buffer",
      buffer: modernPdf.bytes,
      fileName: "modern_reading_order_fixed.pdf",
    });
    const nameIdx = modernParsed.rawText.indexOf("Aarav Mehta");
    const emailIdx = modernParsed.rawText.indexOf("aarav.synth@example.com");
    const expIdx = modernParsed.rawText.indexOf("EXPERIENCE");
    const eduIdx = modernParsed.rawText.indexOf("EDUCATION");
    expect(nameIdx).toBeGreaterThanOrEqual(0);
    expect(emailIdx).toBeGreaterThan(nameIdx);
    expect(expIdx).toBeGreaterThan(emailIdx);
    expect(eduIdx).toBeGreaterThan(emailIdx);

    fs.writeFileSync(
      path.join(ART_DIR, "modern_pdf_reading_order.json"),
      JSON.stringify({ nameIdx, emailIdx, expIdx, eduIdx, logicalOrderCorrect: nameIdx >= 0 && emailIdx < expIdx }, null, 2)
    );
  });

  it("executes multi-page & Unicode regressions across A4 and US Letter", async () => {
    ensureDirs();
    const base = canonicalV2ToLegacyResumeData(makeSeedV2());
    const longExp = Array.from({ length: 10 }, (_, i) => ({
      company: `Global Finance Partner ${i + 1}`,
      role: `Senior Associate ${i + 1}`,
      location: "Mumbai",
      start: `20${14 + i}`,
      end: `20${15 + i}`,
      bullets: [
        `Executed ₹${45 + i} Cr and €${1.2 + i}M cross-border valuation and capital allocation models.`,
        `Delivered quarterly FP&A variance decks across ${i + 3} operating divisions.`,
      ],
    }));
    const multiPageData: ResumeData = { ...base, experience: longExp };

    const targets: Array<{ tpl: TemplateId; paper: "A4" | "LETTER"; minPages: number }> = [
      { tpl: "sidebar-dark", paper: "A4", minPages: 2 },
      { tpl: "academic-cv", paper: "A4", minPages: 2 },
      { tpl: "modern", paper: "LETTER", minPages: 2 },
      { tpl: "tech-specialist", paper: "A4", minPages: 2 },
    ];

    const report: Array<Record<string, unknown>> = [];
    for (const t of targets) {
      const pdfRes = generateNativeVectorPdf(multiPageData, t.tpl, { paperSize: t.paper });
      expect(pdfRes.layout.pages.length).toBeGreaterThanOrEqual(t.minPages);
      const parsed = await parseDocumentInput({
        kind: "buffer",
        buffer: pdfRes.bytes,
        fileName: `p4e_${t.tpl}_${t.paper}.pdf`,
      });
      expect(parsed.rawText).toContain("₹45 Cr");
      expect(parsed.rawText).toContain("€1.2M");
      if (t.tpl === "sidebar-dark") {
        fs.writeFileSync(path.join(SAMPLE_DIR, "multipage_sidebar_dark.pdf"), pdfRes.bytes);
      }
      if (t.tpl === "academic-cv") {
        fs.writeFileSync(path.join(SAMPLE_DIR, "multipage_academic_cv.pdf"), pdfRes.bytes);
      }
      report.push({ template: t.tpl, paper: t.paper, pageCount: pdfRes.layout.pages.length, unicodePreserved: true });
    }
    fs.writeFileSync(path.join(ART_DIR, "multipage_regression_p4e.json"), JSON.stringify(report, null, 2));
  });

  it("verifies Smart Assistant, completion intelligence, factual verification, structured diff, and IntelligentAssistantPanel UI", async () => {
    ensureDirs();
    const master = makeSeedV2();
    const completionMba = computeResumeCompletion(master, "mba");
    expect(completionMba.percentage).toBeGreaterThanOrEqual(80);

    const execWithoutSchool = makeSeedV2();
    execWithoutSchool.content.education = [];
    const completionExec = computeResumeCompletion(execWithoutSchool, "executive");
    expect(completionExec.disclaimer).toContain("not hiring probability");

    const preExport = runPreExportChecklist(master, canonicalV2ToLegacyResumeData(master), "indian-mba-placement");
    expect(preExport.passedCritical).toBe(true);

    const atsRes = await runLocalAtsV2Preview({
      userId: "p4e-test",
      builderData: canonicalV2ToLegacyResumeData(master) as unknown as Record<string, unknown>,
      jobDescription: "Looking for an MBA Finance Intern skilled in DCF, Financial Modeling, Excel, and SQL.",
    });
    const assistant = generateSmartAssistantReport(master, atsRes, preExport);
    expect(Array.isArray(assistant.items)).toBe(true);

    // Unsupported claim rejection vs user-confirmed fact acceptance
    const unsupportedCheck = verifyEditedTextAgainstResume({
      editedText: "Led 50-person Kubernetes infrastructure migration reducing cloud spend by 90%.",
      originalText: "Built 3-statement DCF valuation model.",
      fullResumeContext: "Built 3-statement DCF valuation model for mid-cap manufacturing target.",
      userConfirmedFacts: [],
    });
    expect(unsupportedCheck.supported).toBe(false);

    const confirmedCheck = verifyEditedTextAgainstResume({
      editedText: "Built 3-statement DCF valuation model across 4 manufacturing peers.",
      originalText: "Built 3-statement DCF valuation model.",
      fullResumeContext: "Built 3-statement DCF valuation model for mid-cap manufacturing target.",
      userConfirmedFacts: ["Covered 4 manufacturing peers"],
    });
    expect(confirmedCheck.supported).toBe(true);

    // Structured diff distinguishes factual vs presentation changes & preserves master
    const tailored = JSON.parse(JSON.stringify(master)) as CanonicalResumeDocumentV2;
    tailored.presentation.templateId = "modern";
    tailored.content.summary = "Finance & Valuation MBA candidate with DCF and M&A modeling experience.";
    const diff = compareCanonicalVersions(master, tailored);
    expect(diff.factualChanges.length).toBe(1);
    expect(diff.presentationChanges.length).toBe(1);

    const snap = buildCrossToolResumeSnapshot(master, "Master Resume", "");
    expect(snap.documentId).toBe(master.documentId);

    // Render IntelligentAssistantPanel UI
    render(
      <IntelligentAssistantPanel
        canonicalDoc={master}
        canonicalRevision={2}
        legacyData={canonicalV2ToLegacyResumeData(master)}
        templateId="indian-mba-placement"
        targetJd=""
        onChangeTargetJd={() => {}}
        atsResult={atsRes}
        atsRevision={2}
        atsLoading={false}
        onRunAtsCheck={() => {}}
        onOpenTailoringModal={() => {}}
        onNavigateSection={() => {}}
        inlineTarget={null}
        onClearInlineTarget={() => {}}
        onApplyInlineText={() => true}
        versions={[
          {
            id: "ver_master",
            name: "Master Resume",
            isMaster: true,
            templateId: "indian-mba-placement",
            targetJd: "",
            document: master,
            updatedAt: master.updatedAt,
            storageMode: "local",
          },
        ]}
        activeVersionId="ver_master"
        onCreateVersion={() => {}}
        onDuplicateVersion={() => {}}
        onRestoreVersion={() => {}}
        onDeleteVersion={() => {}}
      />
    );
    expect(screen.getByTestId("intelligent-assistant-panel")).toBeTruthy();
    expect(screen.getByText("Resume Completion")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Versions" }));
    expect(screen.getByText("Pre-Export Checklist")).toBeTruthy();
  });
});
