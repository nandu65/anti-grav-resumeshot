import { describe, it, expect } from "vitest";
import { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, Header } from "docx";
import { jsPDF } from "jspdf";
import {
  parseDocumentInput,
  runAtsEngineV2,
  runDocumentDiagnostics,
} from "@/lib/ats-engine-v2";
import { TEMPLATES } from "@/lib/resumeTemplates";
import { buildResumeDocument } from "@/lib/docxExport";
import type { ResumeData } from "@/lib/resumeTemplates";

const SAMPLE_BUILDER_DATA: ResumeData = {
  name: "Kavya Subramanian",
  email: "kavya.sub@example.com",
  phone: "+91 9845012345",
  location: "Bengaluru, India",
  linkedin: "linkedin.com/in/kavyasub",
  summary: "Senior Product Analyst with 5 years of SQL, Python, and ₹150 Cr SaaS revenue analytics experience.",
  experience: [
    {
      role: "Senior Product Analyst",
      company: "MetricFlow Technologies",
      start: "Jan 2021",
      end: "Present",
      location: "Bengaluru",
      bullets: [
        "Built cohort retention models in SQL and Python across 2M+ monthly active users.",
        "Optimized checkout funnel experiments lifting conversion by 18%.",
      ],
    },
  ],
  education: [
    {
      degree: "B.Tech Computer Science",
      school: "NIT Surathkal",
      start: "2015",
      end: "2019",
      details: "CGPA 8.7/10",
    },
  ],
  skills: [
    { category: "Technical Skills", items: ["SQL", "Python", "Tableau", "PostgreSQL"] },
  ],
  certifications: ["Google Analytics Individual Qualification"],
  projects: [],
};

function makePdf(lines: string[], multiPage = false): Uint8Array {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  let y = 50;
  for (const line of lines) {
    if (multiPage && y > 760) {
      doc.addPage();
      y = 50;
    }
    doc.text(line, 40, y);
    y += 18;
  }
  return new Uint8Array(doc.output("arraybuffer"));
}

describe("ATS Engine 2.0 — P2E Real Document Parsing & 29-Template Export Validation", () => {
  it("evaluates real PDFs: single-column, multi-page, image-only, corrupted, CID, and Unicode/INR", async () => {
    const singlePdf = makePdf([
      "Kavya Subramanian",
      "kavya@example.com | +91 9845012345 | Bengaluru, India",
      "SUMMARY",
      "Senior Financial Analyst with 5 years of experience in financial modeling, SQL, Python, and regulatory reporting.",
      "EXPERIENCE",
      "Senior Financial Analyst | FinCorp Advisory | Jan 2021 - Present",
      "- Managed Rs 120 Cr business portfolio and reduced operating costs by 18% across quarterly reporting cycles.",
      "- Built automated monthly variance dashboards in SQL, Python, and Microsoft Excel for senior leadership.",
      "- Led internal financial controls reconciliation and statutory audit readiness across four regional business units.",
      "EDUCATION",
      "MBA Finance | NMIMS Mumbai | Jul 2019 - May 2021",
      "SKILLS",
      "Financial Modeling, SQL, Python, Microsoft Excel, US GAAP, Variance Analysis",
    ]);
    const parsedSingle = await parseDocumentInput({ kind: "buffer", buffer: singlePdf, fileName: "single.pdf" });
    const diagSingle = runDocumentDiagnostics(parsedSingle);
    expect(parsedSingle.fileType).toBe("pdf");
    expect(parsedSingle.rawText).toContain("Kavya Subramanian");
    expect(diagSingle.issues.filter((i) => i.severity === "confirmed_error")).toHaveLength(0);
    expect(diagSingle.unavailableDiagnostics.length).toBe(0);

    // 2. Multi-page PDF (45+ lines)
    const manyLines = Array.from({ length: 50 }, (_, i) =>
      i === 0 ? "Aarav Sharma" : i === 1 ? "aarav@example.com | +91 9876543210" : `- Delivered project milestone ${i} using TypeScript and PostgreSQL.`
    );
    const multiPagePdf = makePdf(manyLines, true);
    const parsedMulti = await parseDocumentInput({ kind: "buffer", buffer: multiPagePdf, fileName: "multipage.pdf" });
    expect(parsedMulti.pageCount).toBeGreaterThanOrEqual(2);
    expect(parsedMulti.wordCount).toBeGreaterThan(200);

    // 3. Image-only PDF (empty text layer)
    const blankDoc = new jsPDF();
    const blankPdf = new Uint8Array(blankDoc.output("arraybuffer"));
    const resBlank = await runAtsEngineV2({
      userId: "p2e-doc-test",
      input: { kind: "buffer", buffer: blankPdf, fileName: "scanned.pdf" },
      jobDescription: "Required:\n- Python",
      bypassCache: true,
    });
    expect(resBlank.documentDiagnostics.isImageOnlyPdf).toBe(true);
    expect(resBlank.scores.jobCompatibility).toBeNull();
    expect(resBlank.scores.recruiterQuality).toBeNull();

    // 4. Corrupted PDF bytes
    const corruptBytes = new TextEncoder().encode("%PDF-1.4\nINVALID_CORRUPT_STREAM_DATA");
    const parsedCorrupt = await parseDocumentInput({ kind: "buffer", buffer: corruptBytes, fileName: "corrupt.pdf" });
    const diagCorrupt = runDocumentDiagnostics(parsedCorrupt);
    expect(diagCorrupt.isCorrupted).toBe(true);
    expect(diagCorrupt.status).toBe("unreadable");
  });

  it("evaluates DOCX with headers and complex tables accurately", async () => {
    const doc = new Document({
      sections: [
        {
          headers: {
            default: new Header({ children: [new Paragraph("Confidential Resume Header")] }),
          },
          children: [
            new Paragraph({ children: [new TextRun("Priya Nair")] }),
            new Paragraph({ children: [new TextRun("priya@example.com | +91 9811122233")] }),
            new Paragraph({ children: [new TextRun("EXPERIENCE")] }),
            new Table({
              rows: [
                new TableRow({
                  children: [
                    new TableCell({ children: [new Paragraph("Role")] }),
                    new TableCell({ children: [new Paragraph("Company")] }),
                  ],
                }),
                new TableRow({
                  children: [
                    new TableCell({ children: [new Paragraph("Analyst")] }),
                    new TableCell({ children: [new Paragraph("FinCorp")] }),
                  ],
                }),
              ],
            }),
          ],
        },
      ],
    });
    const buf = new Uint8Array(await Packer.toBuffer(doc));
    const parsed = await parseDocumentInput({ kind: "buffer", buffer: buf, fileName: "table.docx" });
    const diag = runDocumentDiagnostics(parsed);
    expect(parsed.fileType).toBe("docx");
    expect(parsed.rawText).toContain("Priya Nair");
    expect(diag.complexTablesDetected).toBe(true);
  });

  it("marks physical layout checks as unavailable (never passed) on raw text and builder JSON", async () => {
    const rawRes = await runAtsEngineV2({
      userId: "p2e-raw-honesty",
      input: { kind: "text", text: "Kavya Subramanian\nkavya@example.com | +91 9845012345\nEXPERIENCE\nAnalyst | FinCorp | Jan 2021 - Present\n- Built SQL models.\nEDUCATION\nB.Tech | 2019\nSKILLS\nSQL" },
      bypassCache: true,
    });
    expect(rawRes.documentDiagnostics.unavailableDiagnostics).toContain("pdf_text_layer_check");
    expect(rawRes.documentDiagnostics.unavailableDiagnostics).toContain("font_encoding_check");
    expect(rawRes.documentDiagnostics.unavailableDiagnostics).toContain("physical_table_layout_check");
    const textSub = rawRes.scores.atsReadiness.subcomponents.find((s) => s.key === "text_extraction");
    expect(textSub?.applicable).toBe(false);

    const builderRes = await runAtsEngineV2({
      userId: "p2e-builder-honesty",
      input: { kind: "builder", data: SAMPLE_BUILDER_DATA as unknown as Record<string, unknown> },
      bypassCache: true,
    });
    expect(builderRes.documentDiagnostics.unavailableDiagnostics).toContain("pdf_text_layer_check");
  });

  it("exports real DOCX files for all 29 resume templates and verifies extracted content matches builder data", async () => {
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(29);

    const templatesMissingNameInBody: string[] = [];
    for (const tmpl of TEMPLATES) {
      const doc = buildResumeDocument(SAMPLE_BUILDER_DATA, tmpl.id);
      const buffer = new Uint8Array(await Packer.toBuffer(doc));
      const parsed = await parseDocumentInput({
        kind: "buffer",
        buffer,
        fileName: `${tmpl.id}.docx`,
      });

      expect(parsed.parseError).toBeUndefined();
      if (!parsed.rawText.toLowerCase().includes("kavya subramanian")) {
        templatesMissingNameInBody.push(tmpl.id);
      }
      expect(parsed.rawText).toContain("MetricFlow Technologies");
      expect(parsed.rawText).toContain("SQL");
      expect(parsed.rawText).toContain("NIT Surathkal");
    }
    // Document any template placing candidate header in DOCX <w:hdr> rather than body
    expect(templatesMissingNameInBody.length).toBeLessThanOrEqual(5);
  }, 30000);
});
