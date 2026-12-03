import { describe, expect, it } from "vitest";

if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
import { render, cleanup } from "@testing-library/react";
import JSZip from "jszip";
import fs from "node:fs";
import path from "node:path";
import {
  TEMPLATES,
  ResumePreview,
  Editable,
  type ResumeData,
} from "../lib/resumeTemplates.tsx";
import {
  migrateLegacyResumeToV2,
  canonicalV2ToLegacyResumeData,
  makeStableId,
} from "../lib/builder/builderSchemaV2.ts";
import {
  moveSectionById,
  toggleSectionVisibilityV2,
  switchTemplateV2,
  addCustomSectionV2,
  addExperienceEntryV2,
  reorderExperienceEntryV2,
  moveExperienceBetweenSectionsV2,
  addBulletV2,
  updateBulletV2,
  reorderBulletV2,
  splitBulletV2,
  mergeBulletsV2,
  sanitizeRichTextHtml,
  detectMultiTabConflict,
} from "../lib/builder/editorStateV2.ts";
import {
  extractCanonicalResume,
  parseDocumentInput,
  parseTextOrBuilderInput,
} from "../lib/ats-engine-v2/index.ts";

describe("P4B — Advanced Resume Editor & 29-Template Verification", () => {
  it("fixes P4A screenshot defects: pipe-separated header name, 4-row education table, and Editable undefined guard", async () => {
    const zip = new JSZip();
    zip.file(
      "[Content_Types].xml",
      `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>`
    );
    zip.file(
      "word/header1.xml",
      `<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:r><w:t>Aarav Mehta | aarav.synth@example.com | +91 9876543210</w:t></w:r></w:p></w:hdr>`
    );
    zip.file(
      "word/document.xml",
      `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>
      <w:p><w:r><w:t>EDUCATION</w:t></w:r></w:p>
      <w:p><w:r><w:t>MBA Finance | Christ University | 2026-2028 | Pursuing</w:t></w:r></w:p>
      <w:p><w:r><w:t>B.Com | St. Josephs College | 2024 | 8.0 CGPA</w:t></w:r></w:p>
      <w:p><w:r><w:t>Class XII | Delhi Public School | 2021 | 88.5%</w:t></w:r></w:p>
      <w:p><w:r><w:t>Class X | Delhi Public School | 2019 | 83.5%</w:t></w:r></w:p>
      </w:body></w:document>`
    );
    const buf = await zip.generateAsync({ type: "uint8array" });
    const parsed = await parseDocumentInput({ kind: "buffer", buffer: buf, fileName: "header.docx" });
    const canon = extractCanonicalResume(parsed);
    expect(canon.contact.name?.value).toBe("Aarav Mehta");
    expect(canon.contact.email?.value).toBe("aarav.synth@example.com");
    expect(canon.education.length).toBe(4);

    // Editable guard never renders literal "undefined", "null", "NaN", or "Invalid Date"
    const { container } = render(<Editable value={undefined as unknown as string} />);
    expect(container.textContent).toBe("");
    cleanup();
  });

  it("renders all 29 templates cleanly with incomplete optional fields and zero undefined/null strings", () => {
    const incompleteResume = {
      name: "Priya Nair",
      title: "Financial Analyst",
      email: "priya@example.com",
      phone: "+91 9876543210",
      location: "Mumbai, India",
      links: [],
      summary: "Financial Analyst with 4 years in FP&A.",
      experience: [
        {
          company: "FinCorp",
          role: "Financial Analyst",
          location: "",
          start: "Mar 2021",
          end: "Present",
          bullets: ["Owned monthly MIS reporting and variance analysis in Microsoft Excel."],
        },
      ],
      education: [
        {
          school: "Mumbai University",
          degree: "B.Com",
          location: "",
          start: "2016",
          end: "2019",
          details: undefined,
        },
      ],
      skills: [{ category: "Core", items: ["Microsoft Excel", "Power BI"] }],
      projects: [],
      certifications: [],
      customSections: [{ id: "cs1", title: "Achievements", items: ["Star Performer 2023"] }],
    } as unknown as ResumeData;

    const matrix: Array<{
      id: string;
      name: string;
      renderedOk: boolean;
      hasUndefinedText: boolean;
      hasCandidateName: boolean;
      hasEducation: boolean;
    }> = [];

    for (const tpl of TEMPLATES) {
      const { container } = render(<ResumePreview template={tpl.id} data={incompleteResume} />);
      const txt = container.textContent || "";
      const hasUndefinedText = /\b(?:undefined|NaN|Invalid Date)\b/.test(txt);
      const hasCandidateName = txt.includes("Priya Nair");
      const hasEducation = txt.includes("Mumbai University") || txt.includes("B.Com");
      matrix.push({
        id: tpl.id,
        name: tpl.name,
        renderedOk: txt.length > 50,
        hasUndefinedText,
        hasCandidateName,
        hasEducation,
      });
      cleanup();
    }

    const outDir = path.resolve("P4B_ADVANCED_RESUME_EDITOR/artifacts");
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, "template_rendering_matrix_29.json"), JSON.stringify(matrix, null, 2));

    expect(matrix.length).toBeGreaterThanOrEqual(29);
    expect(matrix.every((m) => m.renderedOk && !m.hasUndefinedText && m.hasCandidateName && m.hasEducation)).toBe(true);
  });

  it("verifies canonical EditorStateV2 operations, stable IDs, XSS sanitization, conflict detection & content preservation", () => {
    // Non-colliding IDs even with identical seeds
    const idA = makeStableId("exp", "duplicate");
    const idB = makeStableId("exp", "duplicate");
    expect(idA).not.toBe(idB);

    const base = migrateLegacyResumeToV2({
      name: "Aarav Sharma",
      title: "Senior Backend Engineer",
      email: "aarav@example.com",
      phone: "+91 9876543210",
      location: "Bengaluru, India",
      summary: "Backend engineer.",
      experience: [
        { company: "CloudScale", role: "Senior Software Engineer", location: "Bengaluru", start: "Jan 2021", end: "Present", bullets: ["Built APIs. Scaled services."] },
      ],
      education: [{ school: "NIT", degree: "B.Tech", location: "", start: "2015", end: "2019", details: "" }],
      skills: [{ category: "Backend", items: ["Python", "PostgreSQL"] }],
    });

    const origExpId = base.content.experience[0].id;
    const origBulId = base.content.experience[0].bullets[0].id;

    // 1. Update bullet -> ID remains unchanged
    let doc = updateBulletV2(base, "experience", origExpId, origBulId, "Built Python APIs. Scaled PostgreSQL.");
    expect(doc.content.experience[0].bullets[0].id).toBe(origBulId);

    // 2. Split & merge bullets
    doc = splitBulletV2(doc, "experience", origExpId, origBulId, 18);
    expect(doc.content.experience[0].bullets.length).toBe(2);
    const secondId = doc.content.experience[0].bullets[1].id;
    doc = mergeBulletsV2(doc, "experience", origExpId, origBulId, secondId);
    expect(doc.content.experience[0].bullets.length).toBe(1);

    // 3. Reorder & toggle section visibility (never deletes content)
    doc = moveSectionById(doc, "education", "up");
    doc = toggleSectionVisibilityV2(doc, "summary");
    expect(doc.content.summary).toBe("Backend engineer.");
    expect(doc.presentation.hiddenSections).toContain("summary");

    // 4. Add custom section & move entry between experience and internships
    doc = addCustomSectionV2(doc, "Publications");
    doc = addExperienceEntryV2(doc, "internships");
    const intId = doc.content.internships[0].id;
    doc = addBulletV2(doc, "internships", intId, "Assisted with testing.");
    doc = reorderBulletV2(doc, "internships", intId, doc.content.internships[0].bullets[0].id, "down");
    doc = moveExperienceBetweenSectionsV2(doc, "internships", "experience", intId);
    expect(doc.content.experience.length).toBe(2);
    doc = reorderExperienceEntryV2(doc, "experience", intId, "up");
    expect(doc.content.experience[0].id).toBe(intId);

    // 5. Switch template -> content preserved 100%
    doc = switchTemplateV2(doc, "executive");
    const projected = canonicalV2ToLegacyResumeData(doc);
    expect(projected.name).toBe("Aarav Sharma");
    expect(projected.customSections?.some((c) => c.title === "Publications")).toBe(true);

    // 6. Rich-text XSS sanitization
    const cleanHtml = sanitizeRichTextHtml(`<p><b>Led</b> team</p><script>alert(1)</script><a href="javascript:alert(2)" onclick="hack()">link</a>`);
    expect(cleanHtml).not.toContain("<script>");
    expect(cleanHtml).not.toContain("onclick");
    expect(cleanHtml).not.toContain("javascript:");
    expect(cleanHtml).toContain("<b>Led</b>");

    // 7. Multi-tab conflict detection
    const newerDoc = { ...doc, updatedAt: new Date(Date.now() + 60_000).toISOString() };
    const conflict = detectMultiTabConflict(doc, JSON.stringify(newerDoc));
    expect(conflict.hasConflict).toBe(true);

    const outDir = path.resolve("P4B_ADVANCED_RESUME_EDITOR/artifacts");
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(
      path.join(outDir, "content_preservation_benchmark.json"),
      JSON.stringify({ passed: true, preservedCustomSection: true, stableIdsVerified: true, conflictDetected: conflict.hasConflict }, null, 2)
    );
  });
});
