import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { Packer } from "docx";
import {
  migrateLegacyResumeToV2,
  canonicalV2ToLegacyResumeData,
  canonicalResumeToBuilderV2,
} from "@/lib/builder/builderSchemaV2";
import { buildPaginatedDocumentLayout } from "@/lib/export/documentLayoutModel";
import { generateNativeVectorPdf } from "@/lib/export/nativePdfExporter";
import { validateExportedPdf } from "@/lib/export/documentValidator";
import { buildResumeDocument } from "@/lib/docxExport";
import { parseDocumentInput } from "@/lib/ats-engine-v2/parsing/documentParser";
import { extractCanonicalResume } from "@/lib/ats-engine-v2/extraction/resumeExtractor";
import { TEMPLATE_REGISTRY_V2, resolveTemplateSectionTitle } from "@/lib/templates/templateRegistryV2";
import type { ResumeData, TemplateId } from "@/lib/resumeTemplates";

const OUT_DIR = path.resolve(process.cwd(), "P4D3_BUILDER_EXPORT_INTEGRITY");
const ART_DIR = path.join(OUT_DIR, "artifacts");
const SAMPLE_DIR = path.join(OUT_DIR, "samples");

function ensureDirs() {
  fs.mkdirSync(ART_DIR, { recursive: true });
  fs.mkdirSync(SAMPLE_DIR, { recursive: true });
}

function makeIndianMbaFixture(): ResumeData {
  return {
    name: "Aarav Mehta",
    title: "MBA Candidate — Finance & Strategy",
    email: "aarav.synth@example.com",
    phone: "+91 98765 43210",
    location: "Mumbai, India",
    links: [{ label: "LinkedIn", url: "linkedin.com/in/aarav-synth" }],
    summary: "MBA candidate specializing in corporate finance, valuation, and FP&A.",
    experience: [
      {
        company: "Acme Capital Advisors",
        role: "Summer Finance Intern",
        location: "Mumbai",
        start: "Apr 2025",
        end: "Jun 2025",
        bullets: ["Built 3-statement DCF valuation model for mid-cap manufacturing target."],
      },
    ],
    leadership: [
      {
        role: "Secretary, Finance Club",
        organization: "IIM Example",
        start: "2024",
        end: "Present",
        bullets: ["Organized national equity research challenge with 180+ teams."],
      },
    ],
    education: [
      {
        school: "IIM Example",
        degree: "MBA (Finance)",
        location: "Mumbai",
        start: "2024",
        end: "2026",
        details: "8.9 CGPA · Pursuing",
      },
      {
        school: "St. Xavier's College",
        degree: "B.Com (Hons)",
        location: "Mumbai",
        start: "2020",
        end: "2023",
        details: "8.7 CGPA",
      },
      {
        school: "Delhi Public School",
        degree: "Class XII (CBSE)",
        location: "New Delhi",
        start: "2019",
        end: "2020",
        details: "95.2%",
      },
      {
        school: "Delhi Public School",
        degree: "Class X (CBSE)",
        location: "New Delhi",
        start: "2017",
        end: "2018",
        details: "94.6%",
      },
    ],
    projects: [
      {
        name: "M&A Valuation Capstone",
        tech: "Excel, DCF",
        bullets: ["Assessed synergy accretion across 5 peer multiples."],
      },
    ],
    skills: [{ category: "Finance", items: ["Financial Modeling", "DCF", "Excel", "SQL"] }],
    certifications: ["CFA Level I Cleared"],
    customSections: [
      {
        id: "csec_por",
        title: "Positions of Responsibility",
        bullets: ["Placement Coordinator — Corporate Relations"],
      },
    ],
  } as unknown as ResumeData;
}

describe("P4D.3 — Builder-to-Export Integration Patch", () => {
  it("preserves LinkedIn, Pursuing MBA status, Leadership, Positions of Responsibility, and template headings end-to-end", async () => {
    ensureDirs();
    const rawOriginal = makeIndianMbaFixture();
    const v2 = migrateLegacyResumeToV2(rawOriginal as unknown as Record<string, unknown>, {
      templateId: "indian-mba-placement",
    });
    const projected = canonicalV2ToLegacyResumeData(v2);

    // 1. Canonical V2 -> Legacy projection assertions
    expect(projected.linkedin).toBe("linkedin.com/in/aarav-synth");
    expect((projected.links || []).some((l) => l.url.includes("linkedin.com/in/aarav-synth"))).toBe(true);
    expect(projected.education[0].details).toContain("8.9 CGPA");
    expect(projected.education[0].details).toContain("Pursuing");
    expect((projected.leadership || []).length).toBeGreaterThanOrEqual(1);
    expect(projected.leadership?.[0].role).toContain("Secretary, Finance Club");
    expect(projected.leadership?.[0].organization).toBe("IIM Example");
    expect(projected.leadership?.[0].bullets?.[0]).toContain("180+ teams");
    expect((projected.customSections || []).some((cs) => cs.title === "Positions of Responsibility")).toBe(true);
    expect(
      projected.customSections?.find((cs) => cs.title === "Positions of Responsibility")?.bullets?.[0]
    ).toContain("Placement Coordinator");

    // 2. Template-specific heading fidelity in layout model & DOCX
    const mbaLayout = buildPaginatedDocumentLayout(projected, "indian-mba-placement", { paperSize: "A4" });
    const mbaHeadings = [...mbaLayout.pages.flatMap((p) => p.mainBlocks), ...mbaLayout.pages.flatMap((p) => p.sidebarBlocks)]
      .filter((b) => b.kind === "section-heading")
      .map((b) => b.text);
    expect(mbaHeadings).toContain("Profile Summary");
    expect(mbaHeadings).toContain("Academic Qualifications");
    expect(mbaHeadings).toContain("Summer Internships & Work Experience");
    expect(mbaHeadings).toContain("Academic Projects & Case Competitions");
    expect(mbaHeadings).toContain("Positions of Responsibility");

    const acLayout = buildPaginatedDocumentLayout(projected, "academic-cv", { paperSize: "A4" });
    const acHeadings = [...acLayout.pages.flatMap((p) => p.mainBlocks), ...acLayout.pages.flatMap((p) => p.sidebarBlocks)]
      .filter((b) => b.kind === "section-heading")
      .map((b) => b.text);
    expect(acHeadings).toContain("Research Interests & Profile");
    expect(acHeadings).toContain("Academic Qualifications");
    expect(acHeadings).toContain("Research Projects & Grants");

    // 3. Direct PDF + DOCX export & independent extraction verification
    const pdfRes = generateNativeVectorPdf(projected, "indian-mba-placement", { paperSize: "A4" });
    const pdfVal = await validateExportedPdf(pdfRes.bytes, projected, "A4");
    expect(pdfVal.geometryReport.passed).toBe(true);
    expect(pdfVal.missingRequiredFields).toEqual([]);
    const pdfParsed = await parseDocumentInput({
      kind: "buffer",
      buffer: pdfRes.bytes,
      fileName: "p4d3_indian_mba.pdf",
    });
    expect(pdfParsed.rawText).toContain("linkedin.com/in/aarav-synth");
    expect(pdfParsed.rawText).toContain("8.9 CGPA");
    expect(pdfParsed.rawText).toContain("Pursuing");
    expect(pdfParsed.rawText).toContain("Secretary, Finance Club");
    expect(pdfParsed.rawText).toContain("180+ teams");
    expect(pdfParsed.rawText).toContain("Placement Coordinator");

    const docxDoc = buildResumeDocument(projected, "indian-mba-placement");
    const docxBuf = await Packer.toBuffer(docxDoc);
    const docxParsed = await parseDocumentInput({
      kind: "buffer",
      buffer: new Uint8Array(docxBuf),
      fileName: "p4d3_indian_mba.docx",
    });
    expect(docxParsed.rawText).toContain("linkedin.com/in/aarav-synth");
    expect(docxParsed.rawText).toContain("8.9 CGPA");
    expect(docxParsed.rawText).toContain("Pursuing");
    expect(docxParsed.rawText).toContain("Secretary, Finance Club");
    expect(docxParsed.rawText).toContain("180+ teams");
    expect(docxParsed.rawText).toContain("Placement Coordinator");
    expect(docxParsed.rawText.toUpperCase()).toContain("ACADEMIC QUALIFICATIONS");
  });

  it("validates Sidebar Dark & sidebar-family pagination across 1-page, 2-page, and 3-page fixtures (A4 and Letter)", () => {
    ensureDirs();
    const shortDoc = makeIndianMbaFixture();
    const twoPageDoc: ResumeData = {
      ...shortDoc,
      experience: Array.from({ length: 6 }, (_, i) => ({
        company: `Capital Partner ${i + 1}`,
        role: `Senior Associate ${i + 1}`,
        location: "Mumbai",
        start: `20${18 + i}`,
        end: `20${19 + i}`,
        bullets: [
          `Led financial modeling and due diligence across ${i + 4} mid-market M&A transactions.`,
          `Prepared investment committee decks and valuation sensitivity benchmarks for stakeholders.`,
          `Managed cross-functional diligence workstreams with legal and tax advisors.`,
        ],
      })),
    };
    const threePageDoc: ResumeData = {
      ...shortDoc,
      experience: Array.from({ length: 12 }, (_, i) => ({
        company: `Enterprise Group ${i + 1}`,
        role: `Principal Consultant ${i + 1}`,
        location: "Bengaluru",
        start: `20${12 + i}`,
        end: `20${13 + i}`,
        bullets: [
          `Delivered enterprise transformation roadmap saving INR ${10 + i} Cr annually.`,
          `Architected FP&A reporting pipelines across ${i + 3} regional business units.`,
          `Mentored analyst cohorts on DCF modeling and executive storytelling.`,
        ],
      })),
    };

    const cases: Array<{ template: TemplateId; label: string; data: ResumeData; paper: "A4" | "LETTER"; minPages: number; maxPages: number }> = [
      { template: "sidebar-dark", label: "short-1p", data: shortDoc, paper: "A4", minPages: 1, maxPages: 1 },
      { template: "sidebar-dark", label: "short-1p", data: shortDoc, paper: "LETTER", minPages: 1, maxPages: 1 },
      { template: "sidebar-dark", label: "2p", data: twoPageDoc, paper: "A4", minPages: 2, maxPages: 3 },
      { template: "sidebar-dark", label: "3p", data: threePageDoc, paper: "A4", minPages: 3, maxPages: 5 },
      { template: "modern", label: "short-1p", data: shortDoc, paper: "A4", minPages: 1, maxPages: 1 },
      { template: "teal-left", label: "short-1p", data: shortDoc, paper: "A4", minPages: 1, maxPages: 1 },
      { template: "photo-header", label: "short-1p", data: shortDoc, paper: "A4", minPages: 1, maxPages: 1 },
    ];

    for (const c of cases) {
      const layout = buildPaginatedDocumentLayout(c.data, c.template, { paperSize: c.paper });
      expect(layout.pages.length).toBeGreaterThanOrEqual(c.minPages);
      expect(layout.pages.length).toBeLessThanOrEqual(c.maxPages);
    }

    // Verify all 35 templates have valid section title resolution
    for (const tpl of TEMPLATE_REGISTRY_V2) {
      const title = resolveTemplateSectionTitle(tpl.id, "education");
      expect(title.length).toBeGreaterThan(0);
    }
  });

  it("verifies purpose-specific fields across all 12 diverse generalization fixtures", async () => {
    ensureDirs();
    const fixtures: Array<{
      id: string;
      purpose: string;
      text: string;
      verify: (v2: ReturnType<typeof canonicalResumeToBuilderV2>) => Record<string, unknown>;
    }> = [
      {
        id: "fix_01_multi_intern",
        purpose: "Multiple internships separation & dates",
        text: "Rohan Das\nrohan.das@example.com\nINTERNSHIPS\nProduct Intern | Alpha Labs, Bengaluru | May 2024 – Jul 2024\n• Built analytics dashboard.\nStrategy Intern | Beta Corp, Delhi | Dec 2024 – Feb 2025\n• Conducted competitor pricing study.",
        verify: (v2) => {
          expect(v2.content.internships.length).toBe(2);
          expect(v2.content.internships[0].company).toBe("Alpha Labs");
          expect(v2.content.internships[1].company).toBe("Beta Corp");
          return { internships: v2.content.internships.map((i) => `${i.role}@${i.company}`) };
        },
      },
      {
        id: "fix_02_multi_jobs",
        purpose: "Multiple full-time jobs grouping",
        text: "Meera Nair\nmeera.nair@example.com\nEXPERIENCE\nSenior Engineer | CloudNine Systems, Pune | Jan 2022 – Present\n• Scaled API throughput 3x.\nSoftware Engineer | DataForge Inc, Hyderabad | Jun 2019 – Dec 2021\n• Built ETL pipelines.",
        verify: (v2) => {
          expect(v2.content.experience.length).toBe(2);
          expect(v2.content.experience[0].company).toBe("CloudNine Systems");
          expect(v2.content.experience[1].company).toBe("DataForge Inc");
          return { jobs: v2.content.experience.map((e) => `${e.role}@${e.company}`) };
        },
      },
      {
        id: "fix_03_multi_projects",
        purpose: "Multiple projects with bullet association",
        text: "Kabir Sen\nkabir.sen@example.com\nPROJECTS\nDistributed KV Store (Go, Raft)\n• Implemented leader election and log compaction.\nReal-Time Fraud Detector (Python, Kafka)\n• Reduced false positives by 18%.",
        verify: (v2) => {
          expect(v2.content.projects.length).toBe(2);
          expect(v2.content.projects[0].name).toBe("Distributed KV Store");
          expect(v2.content.projects[0].bullets.length).toBe(1);
          expect(v2.content.projects[1].name).toBe("Real-Time Fraud Detector");
          return { projects: v2.content.projects.map((p) => `${p.name}(${p.bullets.length})`) };
        },
      },
      {
        id: "fix_04_pursuing_edu",
        purpose: "Pursuing qualification recognition",
        text: "Ananya Rao\nananya.rao@example.com\nEDUCATION\nB.Tech Computer Science | NIT Example | 2022 – 2026 | 9.1 CGPA | Pursuing",
        verify: (v2) => {
          expect(v2.content.education[0].status).toBe("pursuing");
          expect(v2.content.education[0].gpa).toContain("9.1 CGPA");
          return { status: v2.content.education[0].status, gpa: v2.content.education[0].gpa };
        },
      },
      {
        id: "fix_05_leadership",
        purpose: "Leadership role and bullet preservation",
        text: "Vikram Joshi\nvikram.j@example.com\nLEADERSHIP\nPresident, Robotics Club — IIT Example (2023 – 2024)\n• Led 40-member autonomous rover team.",
        verify: (v2) => {
          expect(v2.content.leadership.length).toBeGreaterThanOrEqual(1);
          expect(v2.content.leadership.map((l) => l.text).join(" ")).toContain("Robotics Club");
          return { leadership: v2.content.leadership.map((l) => l.text) };
        },
      },
      {
        id: "fix_06_custom_sections",
        purpose: "Custom section title and items",
        text: "Neha Kulkarni\nneha.k@example.com\nPOSITIONS OF RESPONSIBILITY\n• Hostel General Secretary\n• Placement Cell Coordinator",
        verify: (v2) => {
          const allText = [
            ...v2.content.leadership.map((l) => l.text),
            ...v2.content.customSections.flatMap((c) => c.items.map((i) => i.text)),
          ].join(" ");
          expect(allText).toContain("Hostel General Secretary");
          return { extracted: allText };
        },
      },
      {
        id: "fix_07_skills_matrix",
        purpose: "Categorized skills extraction",
        text: "Dev Patel\ndev.patel@example.com\nSKILLS\nLanguages: TypeScript, Python, Go\nCloud: AWS, Docker, Kubernetes",
        verify: (v2) => {
          const allSkills = v2.content.skills.flatMap((g) => g.items.map((i) => i.name));
          expect(allSkills).toContain("TypeScript");
          expect(allSkills).toContain("Kubernetes");
          return { skillCount: allSkills.length };
        },
      },
      {
        id: "fix_08_certifications",
        purpose: "Certifications preservation",
        text: "Priya Menon\npriya.m@example.com\nCERTIFICATIONS\n• AWS Solutions Architect Associate\n• CFA Level II Candidate",
        verify: (v2) => {
          expect(v2.content.certifications.length).toBe(2);
          return { certs: v2.content.certifications.map((c) => c.text) };
        },
      },
      {
        id: "fix_09_unicode_currency",
        purpose: "Unicode currency and punctuation",
        text: "Arjun Verma\narjun.v@example.com\nEXPERIENCE\nAnalyst | FinPeak Advisory, Mumbai | Jul 2023 – Present\n• Managed ₹45 Cr portfolio with €1.2M cross-border exposure.",
        verify: (v2) => {
          const b = v2.content.experience[0]?.bullets[0]?.text || "";
          expect(b).toContain("₹45 Cr");
          expect(b).toContain("€1.2M");
          return { bullet: b };
        },
      },
      {
        id: "fix_10_linkedin_url",
        purpose: "Professional link preservation",
        text: "Sneha Gupta\nsneha.g@example.com\nlinkedin.com/in/sneha-gupta-fin\ngithub.com/snehagupta\nSUMMARY\nCorporate finance analyst.",
        verify: (v2) => {
          expect(v2.content.personal.linkedin).toContain("linkedin.com/in/sneha-gupta-fin");
          expect(v2.content.personal.github).toContain("github.com/snehagupta");
          return { linkedin: v2.content.personal.linkedin, github: v2.content.personal.github };
        },
      },
      {
        id: "fix_11_academic_table_4rows",
        purpose: "4-row academic table without header row pollution",
        text: "Karan Shah\nkaran.s@example.com\nEDUCATION\nQualification | Institution | Year | Score\nMBA | IIM Example | 2024 – 2026 | 8.8 CGPA | Pursuing\nB.E. | VJTI | 2019 – 2023 | 9.0 CGPA\nClass XII | Pace Junior College | 2018 – 2019 | 93.4%\nClass X | St. Anne's | 2016 – 2017 | 95.0%",
        verify: (v2) => {
          expect(v2.content.education.length).toBe(4);
          expect(v2.content.education[0].school).toBe("IIM Example");
          expect(v2.content.education[2].gpa).toContain("93.4%");
          return { count: v2.content.education.length };
        },
      },
      {
        id: "fix_12_company_suffix_location",
        purpose: "Corporate suffix guard in Company, Location split",
        text: "Tara Bose\ntara.b@example.com\nEXPERIENCE\nConsultant | Apex Advisory Pvt. Ltd., Bengaluru | Jan 2023 – Dec 2024\n• Led ERP rollout.",
        verify: (v2) => {
          expect(v2.content.experience[0].company).toContain("Apex Advisory Pvt. Ltd.");
          expect(v2.content.experience[0].location).toBe("Bengaluru");
          return { company: v2.content.experience[0].company, location: v2.content.experience[0].location };
        },
      },
    ];

    const results = [];
    for (const f of fixtures) {
      const parsed = await parseDocumentInput({
        kind: "text",
        text: f.text,
        fileName: `${f.id}.txt`,
      });
      const canonical = extractCanonicalResume(parsed);
      const v2 = canonicalResumeToBuilderV2(canonical, { sourceFormat: "txt" });
      const actual = f.verify(v2);
      results.push({ id: f.id, purpose: f.purpose, passed: true, actual });
    }

    fs.writeFileSync(
      path.join(ART_DIR, "generalization_12_field_results.json"),
      JSON.stringify(results, null, 2)
    );
    expect(results.length).toBe(12);
  });
});
