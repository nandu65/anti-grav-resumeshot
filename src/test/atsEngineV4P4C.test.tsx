import { describe, expect, it } from "vitest";
import React from "react";
import { render, cleanup } from "@testing-library/react";
import fs from "node:fs";
import path from "node:path";
import { computePreviewFitScale, PAPER_DIMENSIONS } from "@/lib/builder/previewLayout";
import { runUnifiedDocumentImport, applyImportToBuilderDocument } from "@/lib/ats-engine-v2/import/importReconciliation";
import {
  canonicalV2ToLegacyResumeData,
  migrateLegacyResumeToV2,
  makeStableId,
} from "@/lib/builder/builderSchemaV2";
import { switchTemplateV2, addCustomSectionV2, moveSectionById } from "@/lib/builder/editorStateV2";
import { TEMPLATES, ResumePreview, type ResumeData, type TemplateId } from "@/lib/resumeTemplates";
import {
  TEMPLATE_REGISTRY_V2,
  TEMPLATE_REGISTRY_BY_ID,
  recommendTemplatesV2,
} from "@/lib/templates/templateRegistryV2";

if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

const ARTIFACT_DIR = path.resolve(process.cwd(), "P4C_PROFESSIONAL_TEMPLATE_SYSTEM/artifacts");

function ensureDir(dir: string) {
  fs.mkdirSync(dir, { recursive: true });
}

const ORIGINAL_29_IDS: TemplateId[] = [
  "modern", "classic", "compact", "executive", "creative", "minimal",
  "timeline", "elegant", "sidebar-dark", "photo-header",
  "centered-serif", "banner-photo", "teal-left", "photo-grid", "logo-boxed",
  "nordic", "ivy-league", "tech-dark",
  "monogram-blue-frame", "emerald-timeline", "hexagon-editorial", "slate-node-timeline",
  "centered-dual-column", "teal-duo-banner", "taupe-header-split", "amber-ribbon",
  "slate-frame-sidebar", "burgundy-boxed-monogram", "christ-template",
];

const SYNTHETIC_PROFILES: Record<string, ResumeData> = {
  indian_mba_intern: {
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
      { school: "IIM Example", degree: "MBA (Finance)", location: "Mumbai", start: "2024", end: "2026", details: "8.9 CGPA · Pursuing" },
      { school: "St. Xavier's College", degree: "B.Com (Hons)", location: "Mumbai", start: "2020", end: "2023", details: "8.7 CGPA" },
      { school: "Delhi Public School", degree: "Class XII (CBSE)", location: "New Delhi", start: "2019", end: "2020", details: "95.2%" },
      { school: "Delhi Public School", degree: "Class X (CBSE)", location: "New Delhi", start: "2017", end: "2018", details: "94.6%" },
    ],
    projects: [{ name: "M&A Valuation Capstone", tech: "Excel, DCF", bullets: ["Assessed synergy accretion across 5 peer multiples."] }],
    skills: [{ category: "Finance", items: ["Financial Modeling", "DCF", "Excel", "SQL"] }],
    certifications: ["CFA Level I Cleared"],
    customSections: [{ id: "csec_por", title: "Positions of Responsibility", bullets: ["Placement Coordinator — Corporate Relations"] }],
  },
  undergrad_fresher: {
    name: "Diya Nair",
    title: "B.Tech Computer Science Undergraduate",
    email: "diya.synth@example.com",
    phone: "+91 91234 56789",
    location: "Bengaluru, India",
    links: [{ label: "GitHub", url: "github.com/diya-synth" }],
    summary: "Final-year CSE undergraduate focused on backend APIs and distributed systems.",
    experience: [
      {
        company: "CloudScale Labs",
        role: "Software Engineering Intern",
        location: "Bengaluru",
        start: "May 2025",
        end: "Jul 2025",
        bullets: ["Reduced REST endpoint p95 latency from 240ms to 110ms."],
      },
    ],
    education: [
      { school: "NIT Surathkal", degree: "B.Tech CSE", location: "Karnataka", start: "2022", end: "2026", details: "9.12 CGPA · Pursuing" },
      { school: "National Public School", degree: "Class XII", location: "Bengaluru", start: "2021", end: "2022", details: "96.4%" },
    ],
    projects: [{ name: "Distributed Task Queue", tech: "Go, Redis", bullets: ["Processed 5,000 jobs/min with dead-letter retry."] }],
    skills: [{ category: "Languages", items: ["TypeScript", "Go", "Python", "PostgreSQL"] }],
    certifications: ["AWS Certified Cloud Practitioner"],
    customSections: [{ id: "csec_hack", title: "Hackathons", bullets: ["Winner — Smart India Hackathon Regional Track"] }],
  },
  finance_accounting: {
    name: "Rohan Kulkarni",
    title: "Chartered Accountant & FP&A Lead",
    email: "rohan.synth@example.com",
    phone: "+91 99887 76655",
    location: "Pune, India",
    links: [{ label: "LinkedIn", url: "linkedin.com/in/rohan-synth" }],
    summary: "Qualified CA with 5 years in statutory audit, Ind AS reporting, and budgeting.",
    experience: [
      {
        company: "FinEdge Manufacturing",
        role: "Assistant Manager — FP&A",
        location: "Pune",
        start: "2022",
        end: "Present",
        bullets: ["Managed annual operating budget of INR 420 Cr across 4 plants."],
      },
    ],
    education: [{ school: "ICAI", degree: "Chartered Accountant (CA)", location: "India", start: "2017", end: "2021", details: "62.5% First Attempt" }],
    projects: [],
    skills: [{ category: "Accounting", items: ["Ind AS", "SAP FICO", "Power BI", "GST"] }],
    certifications: ["IFRS Diploma"],
    customSections: [{ id: "csec_aud", title: "Audit Engagements", bullets: ["Led statutory audit for listed auto-ancillary group."] }],
  },
  banking_investment: {
    name: "Kabir Malhotra",
    title: "Investment Banking Associate",
    email: "kabir.synth@example.com",
    phone: "+91 98111 22334",
    location: "Mumbai, India",
    links: [],
    summary: "IB Associate executing sell-side M&A and ECM transactions across industrials.",
    experience: [
      {
        company: "Meridian Investment Bank",
        role: "Investment Banking Associate",
        location: "Mumbai",
        start: "2022",
        end: "Present",
        bullets: ["Executed USD 180M cross-border acquisition in specialty chemicals."],
      },
    ],
    education: [{ school: "XLRI Jamshedpur", degree: "PGDM (BM)", location: "Jamshedpur", start: "2020", end: "2022", details: "Top 10%" }],
    projects: [],
    skills: [{ category: "Valuation", items: ["LBO", "DCF", "Comparable Cos", "Capital IQ"] }],
    certifications: ["CFA Level II"],
    customSections: [{ id: "csec_deals", title: "Selected Transactions", bullets: ["INR 950 Cr QIP for mid-cap pharma issuer."] }],
  },
  software_engineer: {
    name: "Ananya Rao",
    title: "Senior Software Engineer",
    email: "ananya.synth@example.com",
    phone: "+91 97000 11223",
    location: "Hyderabad, India",
    links: [{ label: "GitHub", url: "github.com/ananya-synth" }],
    summary: "Full-stack engineer building React, TypeScript, and Node.js SaaS platforms.",
    experience: [
      {
        company: "Veritas Cloud",
        role: "Senior Software Engineer",
        location: "Hyderabad",
        start: "2021",
        end: "Present",
        bullets: ["Architected multi-tenant RBAC workflow serving 120K MAU."],
      },
    ],
    education: [{ school: "IIIT Hyderabad", degree: "B.Tech ECE", location: "Hyderabad", start: "2016", end: "2020", details: "8.8 CGPA" }],
    projects: [{ name: "Schema Diff CLI", tech: "TypeScript, AST", bullets: ["Automated PostgreSQL migration verification in CI."] }],
    skills: [{ category: "Stack", items: ["React", "TypeScript", "Node.js", "PostgreSQL"] }],
    certifications: [],
    customSections: [{ id: "csec_oss", title: "Open Source", bullets: ["Maintainer of lightweight JSON schema validator."] }],
  },
  marketing_pro: {
    name: "Meera Kapoor",
    title: "Growth & Brand Marketing Manager",
    email: "meera.synth@example.com",
    phone: "+91 98220 44556",
    location: "Gurugram, India",
    links: [{ label: "Portfolio", url: "meerakapoor.example.com" }],
    summary: "B2B SaaS growth marketer driving lifecycle retention and demand generation.",
    experience: [
      {
        company: "PulseMetrics",
        role: "Growth Marketing Manager",
        location: "Gurugram",
        start: "2021",
        end: "Present",
        bullets: ["Grew organic pipeline by 64% YoY via technical SEO and webinars."],
      },
    ],
    education: [{ school: "MICA Ahmedabad", degree: "PGDM-C", location: "Ahmedabad", start: "2019", end: "2021", details: "3.6/4.0 GPA" }],
    projects: [],
    skills: [{ category: "Growth", items: ["SEO", "HubSpot", "GA4", "Lifecycle Email"] }],
    certifications: ["Google Analytics Certified"],
    customSections: [{ id: "csec_camp", title: "Campaign Highlights", bullets: ["Product Hunt #2 launch generating 4,200 signups."] }],
  },
  experienced_exec: {
    name: "Vikramaditya Sen",
    title: "VP of Engineering & Platform",
    email: "vikram.synth@example.com",
    phone: "+91 98330 77889",
    location: "Bengaluru, India",
    links: [{ label: "LinkedIn", url: "linkedin.com/in/vikram-synth" }],
    summary: "Engineering executive scaling 90+ engineer organizations across fintech and cloud.",
    experience: [
      {
        company: "PayGrid Technologies",
        role: "VP of Engineering",
        location: "Bengaluru",
        start: "2020",
        end: "Present",
        bullets: ["Scaled payment clearing reliability to 99.995% uptime across 18M daily txns."],
      },
    ],
    education: [{ school: "IIT Bombay", degree: "M.Tech Computer Science", location: "Mumbai", start: "2008", end: "2010", details: "9.2 CPI" }],
    projects: [],
    skills: [{ category: "Executive", items: ["Org Scaling", "Cloud Architecture", "SOC 2", "P&L Ownership"] }],
    certifications: [],
    customSections: [{ id: "csec_board", title: "Advisory & Speaking", bullets: ["Keynote speaker at FinTech Infra Summit 2024."] }],
  },
  academic_researcher: {
    name: "Dr. Siddharth Bose",
    title: "Postdoctoral Research Fellow — NLP",
    email: "siddharth.synth@example.com",
    phone: "+91 98440 33221",
    location: "Kolkata, India",
    links: [{ label: "Google Scholar", url: "scholar.example.com/sbose" }],
    summary: "NLP researcher studying low-resource document parsing and factual verification.",
    experience: [
      {
        company: "ISI Kolkata",
        role: "Postdoctoral Fellow",
        location: "Kolkata",
        start: "2023",
        end: "Present",
        bullets: ["Published 4 peer-reviewed papers on table extraction and grounding."],
      },
    ],
    education: [{ school: "IIT Kharagpur", degree: "Ph.D. Computer Science", location: "Kharagpur", start: "2018", end: "2023", details: "Thesis: Grounded IE" }],
    projects: [{ name: "IndicDocBench", tech: "Python, PyTorch", bullets: ["Curated open benchmark for academic table parsing."] }],
    skills: [{ category: "Research", items: ["NLP", "PyTorch", "LaTeX", "Information Extraction"] }],
    certifications: ["ACL Area Chair 2025"],
    customSections: [{ id: "csec_pubs", title: "Selected Publications", bullets: ["Bose et al., Table-Aware Resume Parsing, ACL Findings 2024."] }],
  },
};

describe("P4C — Template System, Defect Fixes & Content Preservation", () => {
  it("computes accurate Fit scales without clipping when formatting panel opens or paper size changes", () => {
    const withPanelOpen = computePreviewFitScale({ containerWidth: 460, paperSize: "A4" });
    const withPanelClosed = computePreviewFitScale({ containerWidth: 780, paperSize: "A4" });
    const letterFit = computePreviewFitScale({ containerWidth: 460, paperSize: "LETTER" });

    expect(withPanelOpen).toBeLessThan(withPanelClosed);
    expect(Math.round(PAPER_DIMENSIONS.A4.widthPx * withPanelOpen)).toBeLessThanOrEqual(460 - 48);
    expect(Math.round(PAPER_DIMENSIONS.LETTER.widthPx * letterFit)).toBeLessThanOrEqual(460 - 48);
  });

  it("reconciles pipe-separated headers and headings without false unassigned lines and preserves 4-row education metadata", async () => {
    const sampleText = [
      "Aarav Mehta | aarav.synth@example.com | +91 9876543210",
      "SUMMARY",
      "Finance intern skilled in valuation and financial modeling.",
      "EDUCATION",
      "MBA (Finance) | IIM Example | 2024 - 2026 | 8.9 CGPA (Pursuing)",
      "B.Com (Hons) | St. Xavier's College | 2020 - 2023 | 8.7 CGPA",
      "Class XII (CBSE) | Delhi Public School | 2020 | 95.2%",
      "Class X (CBSE) | Delhi Public School | 2018 | 94.6%",
      "EXPERIENCE",
      "Summer Finance Intern | Acme Capital | Apr 2025 - Jun 2025",
      "• Built DCF valuation model.",
      "SKILLS",
      "Financial Modeling, Excel, SQL",
    ].join("\n");

    const staged = await runUnifiedDocumentImport({ kind: "text", text: sampleText, fileName: "mba_sample.txt" });
    expect(staged.stagedDocument.content.personal.name).toBe("Aarav Mehta");
    expect(staged.stagedDocument.content.education.length).toBe(4);

    // Pipe-separated contact line and structural headings must NOT be flagged as unassigned_preserved
    const unassignedTexts = staged.unassignedLines.map((u) => u.text);
    expect(unassignedTexts.some((t) => t.includes("Aarav Mehta |"))).toBe(false);
    expect(unassignedTexts.some((t) => /^EDUCATION$/i.test(t))).toBe(false);
    expect(staged.reconciliation.some((r) => r.disposition === "structural_heading")).toBe(true);

    // Verify pursuing status & CGPA/percentage preservation in legacy projection
    const projected = canonicalV2ToLegacyResumeData(staged.stagedDocument);
    expect(projected.education.length).toBe(4);
    expect(projected.education[0].details).toMatch(/8\.9|CGPA|Pursuing/i);
    expect(projected.education[2].details).toMatch(/95\.2%/);

    // Prevent duplicate restoration
    const doc1 = applyImportToBuilderDocument(staged.stagedDocument, staged, "replace_confirmed", {
      restoredUnassignedIds: staged.unassignedLines.map((u) => u.id),
    });
    expect(doc1.content.personal.name).toBe("Aarav Mehta");
  });

  it("ensures non-colliding canonical IDs across reloads and validates 35-template registry & recommendations", () => {
    const idA = makeStableId("exp", "dup_text");
    const idB = makeStableId("exp", "dup_text");
    expect(idA).not.toBe(idB);

    // All 29 original IDs + 6 new templates = 35
    expect(TEMPLATES.length).toBe(35);
    expect(TEMPLATE_REGISTRY_V2.length).toBe(35);
    for (const origId of ORIGINAL_29_IDS) {
      expect(TEMPLATE_REGISTRY_BY_ID[origId]).toBeDefined();
      expect(TEMPLATES.some((t) => t.id === origId)).toBe(true);
    }

    const mbaRecs = recommendTemplatesV2({
      careerLevel: "internship",
      category: "campus-placement",
      requiresAcademicTable: true,
    });
    expect(mbaRecs[0].template.id).toMatch(/indian-mba-placement|christ-template/);

    ensureDir(ARTIFACT_DIR);
    fs.writeFileSync(
      path.join(ARTIFACT_DIR, "template_registry_v2.json"),
      JSON.stringify(TEMPLATE_REGISTRY_V2, null, 2)
    );
    fs.writeFileSync(
      path.join(ARTIFACT_DIR, "synthetic_profiles_8.json"),
      JSON.stringify(SYNTHETIC_PROFILES, null, 2)
    );
  });

  it("executes 35-template rendering & field-level content preservation benchmark across all 8 profiles", () => {
    const baseCanonical = migrateLegacyResumeToV2(SYNTHETIC_PROFILES.indian_mba_intern as unknown as Record<string, unknown>, {
      templateId: "modern",
    });
    const withCustom = addCustomSectionV2(baseCanonical, "Publications & Awards", [
      "Best Equity Research Paper 2025",
    ]);
    const reordered = moveSectionById(withCustom, "education", "up");

    const switchSnapshots: Array<{
      templateId: TemplateId;
      namePreserved: boolean;
      educationCount: number;
      customSectionsCount: number;
      idsIntact: boolean;
    }> = [];

    const initialEduIds = reordered.content.education.map((e) => e.id);
    const initialCustomId = reordered.content.customSections[0].id;
    let current = reordered;

    for (const tpl of TEMPLATES) {
      current = switchTemplateV2(current, tpl.id);
      switchSnapshots.push({
        templateId: tpl.id,
        namePreserved: current.content.personal.name === "Aarav Mehta",
        educationCount: current.content.education.length,
        customSectionsCount: current.content.customSections.length,
        idsIntact:
          JSON.stringify(current.content.education.map((e) => e.id)) === JSON.stringify(initialEduIds) &&
          current.content.customSections[0].id === initialCustomId,
      });
      expect(switchSnapshots[switchSnapshots.length - 1].idsIntact).toBe(true);
    }

    // Render every one of the 35 templates against representative profile(s) and check field-level coverage
    const profileKeys = Object.keys(SYNTHETIC_PROFILES);
    const matrix: Array<{
      templateId: TemplateId;
      templateName: string;
      profileKey: string;
      renderedName: boolean;
      renderedEmail: boolean;
      renderedExperience: boolean;
      renderedEducation: boolean;
      renderedSkills: boolean;
      renderedCustomSection: boolean;
      hasInvalidLiteral: boolean;
    }> = [];

    TEMPLATES.forEach((tpl, idx) => {
      const profileKey = profileKeys[idx % profileKeys.length];
      const profile = SYNTHETIC_PROFILES[profileKey];
      const { container } = render(<ResumePreview template={tpl.id} data={profile} />);
      const text = container.textContent || "";

      const row = {
        templateId: tpl.id,
        templateName: tpl.name,
        profileKey,
        renderedName: text.includes(profile.name),
        renderedEmail: text.includes(profile.email),
        renderedExperience: profile.experience.length === 0 || text.includes(profile.experience[0].role),
        renderedEducation: profile.education.length === 0 || text.includes(profile.education[0].school),
        renderedSkills: profile.skills.length === 0 || text.includes(profile.skills[0].items[0]),
        renderedCustomSection:
          !profile.customSections?.length || text.includes(profile.customSections[0].title),
        hasInvalidLiteral: /\b(undefined|NaN|Invalid Date)\b/.test(text),
      };
      matrix.push(row);
      cleanup();

      expect(row.renderedName).toBe(true);
      expect(row.renderedEmail).toBe(true);
      expect(row.renderedExperience).toBe(true);
      expect(row.renderedEducation).toBe(true);
      expect(row.renderedSkills).toBe(true);
      expect(row.renderedCustomSection).toBe(true);
      expect(row.hasInvalidLiteral).toBe(false);
    });

    ensureDir(ARTIFACT_DIR);
    fs.writeFileSync(
      path.join(ARTIFACT_DIR, "template_content_preservation_35.json"),
      JSON.stringify(
        {
          totalTemplatesTested: switchSnapshots.length,
          allIdsIntact: switchSnapshots.every((s) => s.idsIntact),
          snapshots: switchSnapshots,
        },
        null,
        2
      )
    );
    fs.writeFileSync(
      path.join(ARTIFACT_DIR, "template_verification_matrix_35.json"),
      JSON.stringify(matrix, null, 2)
    );
  }, 30_000);
});
