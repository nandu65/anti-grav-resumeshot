/**
 * Shared Document Layout Representation & Intelligent Pagination Engine (P4D)
 *
 * Derived directly from CanonicalResumeDocumentV2 / projected ResumeData.
 * Computes physical page dimensions (A4 / US Letter), section-aware page breaks,
 * keep-with-next heading protection, widow/orphan handling, table pagination,
 * manual page breaks, and multi-column/sidebar continuation.
 */
import type { ResumeData, TemplateId } from "@/lib/resumeTemplates";
import { TEMPLATE_REGISTRY_BY_ID, resolveTemplateSectionTitle } from "@/lib/templates/templateRegistryV2";
import { safeStr, formatDateRange, joinNonEmpty, isSectionHidden } from "@/lib/templates/templatePrimitives";
import type { PaperSizeId } from "@/lib/builder/previewLayout";

export const LAYOUT_ENGINE_VERSION = "2.0.0";

export interface PhysicalPaperSpec {
  id: PaperSizeId;
  label: string;
  mmWidth: number;
  mmHeight: number;
  ptWidth: number;
  ptHeight: number;
  dxaWidth: number;
  dxaHeight: number;
  pxWidth: number;
  pxHeight: number;
}

export const PHYSICAL_PAPER_SPECS: Record<PaperSizeId, PhysicalPaperSpec> = {
  A4: {
    id: "A4",
    label: "A4 (210 × 297 mm)",
    mmWidth: 210,
    mmHeight: 297,
    ptWidth: 595.28,
    ptHeight: 841.89,
    dxaWidth: 11906,
    dxaHeight: 16838,
    pxWidth: 794,
    pxHeight: 1123,
  },
  LETTER: {
    id: "LETTER",
    label: "US Letter (8.5 × 11 in)",
    mmWidth: 215.9,
    mmHeight: 279.4,
    ptWidth: 612,
    ptHeight: 792,
    dxaWidth: 12240,
    dxaHeight: 15840,
    pxWidth: 816,
    pxHeight: 1056,
  },
};

export interface LayoutMarginsPt {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export type LayoutBlockKind =
  | "header"
  | "section-heading"
  | "paragraph"
  | "entry-header"
  | "bullet"
  | "academic-table-header"
  | "academic-table-row"
  | "skills-line"
  | "manual-break";

export interface LayoutBlock {
  id: string;
  kind: LayoutBlockKind;
  sectionKey: string;
  column: "full" | "main" | "sidebar";
  text: string;
  secondaryText?: string;
  rightText?: string;
  cells?: string[];
  linkUrl?: string;
  estimatedHeightPt: number;
  keepWithNext: boolean;
  pageBreakBefore?: boolean;
}

export interface PaginatedPage {
  pageNumber: number;
  mainBlocks: LayoutBlock[];
  sidebarBlocks: LayoutBlock[];
  hasContinuationHeader: boolean;
}

export interface PaginatedDocumentLayout {
  layoutEngineVersion: string;
  templateId: TemplateId;
  templateVersion: string;
  layoutFamily: string;
  paper: PhysicalPaperSpec;
  marginsPt: LayoutMarginsPt;
  fontSizePt: number;
  headingSizePt: number;
  lineHeight: number;
  fontFamily: string;
  accentColor: string;
  pages: PaginatedPage[];
  totalPages: number;
}

export interface PaginationOptions {
  paperSize?: PaperSizeId;
  manualBreakBeforeSections?: string[];
  manualBreakBeforeEntries?: string[];
  showPageNumbers?: boolean;
}

function estimateWrappedLines(text: string, usableWidthPt: number, fontSizePt: number): number {
  if (!text) return 1;
  const avgCharWidthPt = fontSizePt * 0.52;
  const charsPerLine = Math.max(18, Math.floor(usableWidthPt / avgCharWidthPt));
  return Math.max(1, Math.ceil(text.length / charsPerLine));
}

export function buildPaginatedDocumentLayout(
  data: ResumeData,
  templateId: TemplateId,
  options: PaginationOptions = {}
): PaginatedDocumentLayout {
  const meta = TEMPLATE_REGISTRY_BY_ID[templateId] || TEMPLATE_REGISTRY_BY_ID.modern;
  const paperId: PaperSizeId = options.paperSize || data.settings?.paperSize || "A4";
  const paper = PHYSICAL_PAPER_SPECS[paperId] || PHYSICAL_PAPER_SPECS.A4;

  const sideOffsetPt = (data.settings?.marginSide ?? 0) * 0.75;
  const tbOffsetPt = (data.settings?.marginTopBottom ?? 0) * 0.75;
  const marginsPt: LayoutMarginsPt = {
    top: Math.max(24, 36 + tbOffsetPt),
    bottom: Math.max(28, 38 + tbOffsetPt),
    left: Math.max(24, 38 + sideOffsetPt),
    right: Math.max(24, 38 + sideOffsetPt),
  };

  const fontSizePt = Math.max(8.5, Math.min(14, data.settings?.fontSize || meta.typographyDefaults.bodyFontSizePt || 10.5));
  const headingSizePt = Math.max(10, Math.min(18, data.settings?.headingSize || meta.typographyDefaults.headingFontSizePt || 12.5));
  const lineHeight = Math.max(1.15, Math.min(1.8, data.settings?.lineSpacing || meta.typographyDefaults.lineHeight || 1.35));
  const sectionSpacingPt = Math.max(6, (data.settings?.sectionSpacing ?? 12) * 0.75);
  const paraSpacingPt = Math.max(2, (data.settings?.paragraphSpacing ?? 4) * 0.75);
  const fontFamily = data.settings?.fontFamily || meta.typographyDefaults.fontFamily || "Inter";
  const accentColor = data.settings?.primaryColor || meta.colorDefaults.primaryColor || "#1E293B";

  const isSidebarLayout = meta.layoutFamily === "sidebar-left" || meta.layoutFamily === "sidebar-right";
  const usableWidthTotalPt = paper.ptWidth - marginsPt.left - marginsPt.right;
  const sidebarWidthPt = isSidebarLayout ? usableWidthTotalPt * 0.33 : 0;
  const mainWidthPt = isSidebarLayout ? usableWidthTotalPt * 0.63 : usableWidthTotalPt;

  const manualSecBreaks = new Set(options.manualBreakBeforeSections || []);
  const manualEntryBreaks = new Set(options.manualBreakBeforeEntries || []);

  const mainBlocks: LayoutBlock[] = [];
  const sidebarBlocks: LayoutBlock[] = [];

  const anyData = data as unknown as Record<string, unknown>;
  const seenLinkUrls = new Set<string>();
  const linkStrings: string[] = [];
  const pushHeaderLink = (val: unknown) => {
    const s = safeStr(val);
    if (!s) return;
    const norm = s.toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/+$/, "");
    if (seenLinkUrls.has(norm)) return;
    seenLinkUrls.add(norm);
    linkStrings.push(s);
  };
  (data.links || []).forEach((l) => pushHeaderLink(safeStr(l?.url) || safeStr(l?.label)));
  pushHeaderLink(anyData.linkedin);
  pushHeaderLink(anyData.github);
  pushHeaderLink(anyData.portfolio);

  const contactParts = [
    safeStr(data.email),
    safeStr(data.phone),
    safeStr(data.location),
    ...linkStrings,
  ].filter(Boolean);

  // Candidate header: sidebar-left (modern/teal-left) goes in sidebar; sidebar-right (sidebar-dark) stays in main column so it never crosses into the right sidebar
  const headerTarget: "full" | "main" | "sidebar" =
    meta.layoutFamily === "sidebar-left" && (templateId === "modern" || templateId === "teal-left")
      ? "sidebar"
      : meta.layoutFamily === "sidebar-right"
      ? "main"
      : "full";
  const headerWidth =
    headerTarget === "sidebar" ? sidebarWidthPt : headerTarget === "main" ? mainWidthPt : usableWidthTotalPt;
  const contactStr = contactParts.join(" · ");
  const headerBlock: LayoutBlock = {
    id: "blk_header",
    kind: "header",
    sectionKey: "header",
    column: headerTarget,
    text: safeStr(data.name) || "Candidate",
    secondaryText: safeStr(data.title),
    rightText: contactStr,
    estimatedHeightPt:
      26 +
      (safeStr(data.title) ? 16 : 0) +
      estimateWrappedLines(contactStr, headerWidth, fontSizePt * 0.9) * (fontSizePt * 1.2) +
      14,
    keepWithNext: false,
  };
  if (headerTarget === "sidebar") {
    sidebarBlocks.push(headerBlock);
  } else {
    mainBlocks.push(headerBlock);
  }

  const pushSection = (sectionKey: string, column: "main" | "sidebar", blocks: LayoutBlock[]) => {
    if (blocks.length === 0) return;
    const target = column === "sidebar" && isSidebarLayout ? sidebarBlocks : mainBlocks;
    if (manualSecBreaks.has(sectionKey) && target.length > 0) {
      target.push({
        id: `brk_${sectionKey}`,
        kind: "manual-break",
        sectionKey,
        column: column === "sidebar" && isSidebarLayout ? "sidebar" : "main",
        text: "",
        estimatedHeightPt: 0,
        keepWithNext: false,
        pageBreakBefore: true,
      });
    }
    target.push(...blocks);
  };

  const sectionOrder = data.settings?.sectionOrder?.length
    ? data.settings.sectionOrder
    : ["summary", "education", "experience", "leadership", "projects", "skills", "certifications", "customSections"];

  const visited = new Set<string>();
  const orderedKeys = [
    ...sectionOrder,
    ...["summary", "education", "experience", "leadership", "projects", "skills", "certifications", "customSections"].filter(
      (k) => !sectionOrder.includes(k)
    ),
  ];

  for (const key of orderedKeys) {
    if (visited.has(key)) continue;
    visited.add(key);
    if (isSectionHidden(data, key)) continue;

    if (key === "summary" && safeStr(data.summary)) {
      const txt = safeStr(data.summary);
      const lines = estimateWrappedLines(txt, mainWidthPt, fontSizePt);
      pushSection("summary", "main", [
        {
          id: "sec_summary",
          kind: "section-heading",
          sectionKey: "summary",
          column: "main",
          text: resolveTemplateSectionTitle(templateId, "summary", data.settings?.customSectionTitles, "Summary"),
          estimatedHeightPt: headingSizePt * 1.4 + sectionSpacingPt,
          keepWithNext: true,
        },
        {
          id: "blk_summary_p",
          kind: "paragraph",
          sectionKey: "summary",
          column: "main",
          text: txt,
          estimatedHeightPt: lines * fontSizePt * lineHeight + paraSpacingPt,
          keepWithNext: false,
        },
      ]);
    } else if (key === "experience" && (data.experience?.length || 0) > 0) {
      const blocks: LayoutBlock[] = [
        {
          id: "sec_experience",
          kind: "section-heading",
          sectionKey: "experience",
          column: "main",
          text: resolveTemplateSectionTitle(templateId, "experience", data.settings?.customSectionTitles, "Experience"),
          estimatedHeightPt: headingSizePt * 1.4 + sectionSpacingPt,
          keepWithNext: true,
        },
      ];
      data.experience.forEach((exp, ei) => {
        const title = joinNonEmpty([exp.role, exp.company], " — ");
        const right = joinNonEmpty([exp.location, formatDateRange(exp.start, exp.end)], " · ");
        blocks.push({
          id: `exp_${ei}`,
          kind: "entry-header",
          sectionKey: "experience",
          column: "main",
          text: title,
          rightText: right,
          estimatedHeightPt: estimateWrappedLines(title, mainWidthPt * 0.7, fontSizePt) * fontSizePt * lineHeight + 4,
          keepWithNext: (exp.bullets?.length || 0) > 0,
          pageBreakBefore: manualEntryBreaks.has(`exp_${ei}`),
        });
        (exp.bullets || []).map(safeStr).filter(Boolean).forEach((b, bi) => {
          blocks.push({
            id: `exp_${ei}_b_${bi}`,
            kind: "bullet",
            sectionKey: "experience",
            column: "main",
            text: b,
            estimatedHeightPt: estimateWrappedLines(b, mainWidthPt - 14, fontSizePt) * fontSizePt * lineHeight + paraSpacingPt * 0.6,
            keepWithNext: false,
          });
        });
      });
      pushSection("experience", "main", blocks);
    } else if (key === "leadership" && (data.leadership?.length || 0) > 0) {
      const leadHeading = resolveTemplateSectionTitle(templateId, "leadership", data.settings?.customSectionTitles, "Leadership");
      const blocks: LayoutBlock[] = [
        {
          id: "sec_leadership",
          kind: "section-heading",
          sectionKey: "leadership",
          column: "main",
          text: leadHeading,
          estimatedHeightPt: headingSizePt * 1.4 + sectionSpacingPt,
          keepWithNext: true,
        },
      ];
      (data.leadership || []).forEach((lead, li) => {
        const title = joinNonEmpty([lead.role, lead.organization], " — ");
        const right = formatDateRange(lead.start, lead.end);
        blocks.push({
          id: `lead_${li}`,
          kind: "entry-header",
          sectionKey: "leadership",
          column: "main",
          text: title,
          rightText: right,
          estimatedHeightPt: fontSizePt * lineHeight + 4,
          keepWithNext: (lead.bullets?.length || 0) > 0,
        });
        (lead.bullets || []).map(safeStr).filter(Boolean).forEach((b, bi) => {
          blocks.push({
            id: `lead_${li}_b_${bi}`,
            kind: "bullet",
            sectionKey: "leadership",
            column: "main",
            text: b,
            estimatedHeightPt: estimateWrappedLines(b, mainWidthPt - 14, fontSizePt) * fontSizePt * lineHeight + paraSpacingPt * 0.6,
            keepWithNext: false,
          });
        });
      });
      // Presentation-level grouping: include custom sections whose title matches the resolved leadership heading
      const normLeadHeading = leadHeading.trim().toLowerCase();
      (data.customSections || []).forEach((cs, ci) => {
        if (safeStr(cs.title).trim().toLowerCase() !== normLeadHeading) return;
        const secKey = cs.id || `custom_${ci}`;
        if (isSectionHidden(data, secKey)) return;
        const items = (cs.bullets?.length ? cs.bullets : (cs as unknown as { items?: unknown[] }).items?.length ? (cs as unknown as { items: unknown[] }).items : cs.content ? [cs.content] : []).map(safeStr).filter(Boolean);
        items.forEach((it, ii) => {
          blocks.push({
            id: `${secKey}_grp_${ii}`,
            kind: "bullet",
            sectionKey: "leadership",
            column: "main",
            text: it,
            estimatedHeightPt: estimateWrappedLines(it, mainWidthPt - 14, fontSizePt) * fontSizePt * lineHeight + paraSpacingPt * 0.5,
            keepWithNext: false,
          });
        });
      });
      pushSection("leadership", "main", blocks);
    } else if (key === "education" && (data.education?.length || 0) > 0) {
      const blocks: LayoutBlock[] = [
        {
          id: "sec_education",
          kind: "section-heading",
          sectionKey: "education",
          column: "main",
          text: resolveTemplateSectionTitle(templateId, "education", data.settings?.customSectionTitles, "Education"),
          estimatedHeightPt: headingSizePt * 1.4 + sectionSpacingPt,
          keepWithNext: true,
        },
      ];
      if (meta.supportsAcademicTable) {
        blocks.push({
          id: "edu_tbl_hdr",
          kind: "academic-table-header",
          sectionKey: "education",
          column: "main",
          text: "Qualification | Institution / University / Board | Year | Score / Status",
          cells: ["Qualification / Degree", "Institution / University / Board", "Year", "Score / Status"],
          estimatedHeightPt: 18,
          keepWithNext: true,
        });
        data.education.forEach((ed, idx) => {
          const anyEd = ed as unknown as Record<string, unknown>;
          const deg = safeStr(ed.degree);
          const spec = safeStr(anyEd.specialization);
          const degCell = spec && !deg.toLowerCase().includes(spec.toLowerCase()) ? `${deg} (${spec})` : deg;
          const sch = safeStr(ed.school);
          const univ = safeStr(anyEd.university || anyEd.board);
          const schCell = univ && !sch.toLowerCase().includes(univ.toLowerCase()) ? `${sch}, ${univ}` : sch;
          const yrCell = formatDateRange(ed.start, ed.end || anyEd.academicYear || anyEd.expectedCompletion);
          const rawDet = safeStr(ed.details) || safeStr(anyEd.gpa) || (anyEd.cgpa ? `${safeStr(anyEd.cgpa)} CGPA` : "") || safeStr(anyEd.percentage) || safeStr(anyEd.grade);
          const cleanScore = rawDet.includes("|") ? (rawDet.split("|").pop() || "").trim() : rawDet;
          const pursuingSuffix = anyEd.status === "pursuing" && !/\b(pursuing|expected|ongoing)\b/i.test(cleanScore) ? "Pursuing" : "";
          const scoreCell = joinNonEmpty([cleanScore, pursuingSuffix]);
          const maxLines = Math.max(
            estimateWrappedLines(degCell, mainWidthPt * 0.28, fontSizePt * 0.9),
            estimateWrappedLines(schCell, mainWidthPt * 0.36, fontSizePt * 0.9)
          );
          blocks.push({
            id: `edu_row_${idx}`,
            kind: "academic-table-row",
            sectionKey: "education",
            column: "main",
            text: `${degCell} | ${schCell} | ${yrCell} | ${scoreCell}`,
            cells: [degCell, schCell, yrCell, scoreCell],
            estimatedHeightPt: maxLines * (fontSizePt * 1.2) + 8,
            keepWithNext: false,
          });
        });
      } else {
        data.education.forEach((ed, idx) => {
          const anyEd = ed as unknown as Record<string, unknown>;
          const deg = safeStr(ed.degree);
          const sch = joinNonEmpty([ed.school, anyEd.university || anyEd.board, ed.location], ", ");
          const yr = formatDateRange(ed.start, ed.end || anyEd.academicYear || anyEd.expectedCompletion);
          const rawSc = safeStr(ed.details) || safeStr(anyEd.gpa) || (anyEd.cgpa ? `${safeStr(anyEd.cgpa)} CGPA` : "") || safeStr(anyEd.percentage) || safeStr(anyEd.grade);
          const pursuingSuffix = anyEd.status === "pursuing" && !/\b(pursuing|expected|ongoing)\b/i.test(rawSc) ? "Pursuing" : "";
          const sc = joinNonEmpty([rawSc, pursuingSuffix]);
          blocks.push({
            id: `edu_${idx}`,
            kind: "entry-header",
            sectionKey: "education",
            column: "main",
            text: joinNonEmpty([deg, sch], " — "),
            secondaryText: sc,
            rightText: yr,
            estimatedHeightPt: (sc ? 2 : 1) * fontSizePt * lineHeight + 6,
            keepWithNext: false,
          });
        });
      }
      pushSection("education", "main", blocks);
    } else if (key === "projects" && (data.projects?.length || 0) > 0) {
      const blocks: LayoutBlock[] = [
        {
          id: "sec_projects",
          kind: "section-heading",
          sectionKey: "projects",
          column: "main",
          text: resolveTemplateSectionTitle(templateId, "projects", data.settings?.customSectionTitles, "Projects"),
          estimatedHeightPt: headingSizePt * 1.4 + sectionSpacingPt,
          keepWithNext: true,
        },
      ];
      data.projects.forEach((p, pi) => {
        blocks.push({
          id: `prj_${pi}`,
          kind: "entry-header",
          sectionKey: "projects",
          column: "main",
          text: joinNonEmpty([p.name, p.tech ? `(${safeStr(p.tech)})` : ""], " "),
          estimatedHeightPt: fontSizePt * lineHeight + 4,
          keepWithNext: (p.bullets?.length || 0) > 0,
        });
        (p.bullets || []).map(safeStr).filter(Boolean).forEach((b, bi) => {
          blocks.push({
            id: `prj_${pi}_b_${bi}`,
            kind: "bullet",
            sectionKey: "projects",
            column: "main",
            text: b,
            estimatedHeightPt: estimateWrappedLines(b, mainWidthPt - 14, fontSizePt) * fontSizePt * lineHeight + paraSpacingPt * 0.6,
            keepWithNext: false,
          });
        });
      });
      pushSection("projects", "main", blocks);
    } else if (key === "skills" && (data.skills?.length || 0) > 0) {
      const col: "main" | "sidebar" = isSidebarLayout ? "sidebar" : "main";
      const w = col === "sidebar" ? sidebarWidthPt : mainWidthPt;
      const blocks: LayoutBlock[] = [
        {
          id: "sec_skills",
          kind: "section-heading",
          sectionKey: "skills",
          column: col,
          text: resolveTemplateSectionTitle(templateId, "skills", data.settings?.customSectionTitles, "Skills"),
          estimatedHeightPt: headingSizePt * 1.4 + sectionSpacingPt,
          keepWithNext: true,
        },
      ];
      data.skills.forEach((sg, si) => {
        const items = (sg.items || []).map(safeStr).filter(Boolean);
        if (items.length === 0) return;
        const line = `${safeStr(sg.category) || "Skills"}: ${items.join(", ")}`;
        blocks.push({
          id: `sk_${si}`,
          kind: "skills-line",
          sectionKey: "skills",
          column: col,
          text: line,
          estimatedHeightPt: estimateWrappedLines(line, w, fontSizePt) * fontSizePt * lineHeight + paraSpacingPt,
          keepWithNext: false,
        });
      });
      pushSection("skills", col, blocks);
    } else if (key === "certifications" && (data.certifications?.length || 0) > 0) {
      const col: "main" | "sidebar" = isSidebarLayout ? "sidebar" : "main";
      const w = col === "sidebar" ? sidebarWidthPt : mainWidthPt;
      const blocks: LayoutBlock[] = [
        {
          id: "sec_certifications",
          kind: "section-heading",
          sectionKey: "certifications",
          column: col,
          text: resolveTemplateSectionTitle(templateId, "certifications", data.settings?.customSectionTitles, "Certifications"),
          estimatedHeightPt: headingSizePt * 1.4 + sectionSpacingPt,
          keepWithNext: true,
        },
      ];
      data.certifications.map(safeStr).filter(Boolean).forEach((c, ci) => {
        blocks.push({
          id: `cert_${ci}`,
          kind: "bullet",
          sectionKey: "certifications",
          column: col,
          text: c,
          estimatedHeightPt: estimateWrappedLines(c, w - 12, fontSizePt) * fontSizePt * lineHeight + paraSpacingPt * 0.5,
          keepWithNext: false,
        });
      });
      pushSection("certifications", col, blocks);
    }
  }

  // Custom sections (always preserved if not hidden; skip ones already grouped under matching leadership heading)
  const resolvedLeadHeadingLower =
    !isSectionHidden(data, "leadership") && (data.leadership?.length || 0) > 0
      ? resolveTemplateSectionTitle(templateId, "leadership", data.settings?.customSectionTitles, "Leadership")
          .trim()
          .toLowerCase()
      : "";
  if (!isSectionHidden(data, "customSections") && (data.customSections?.length || 0) > 0) {
    (data.customSections || []).forEach((cs, ci) => {
      if (resolvedLeadHeadingLower && safeStr(cs.title).trim().toLowerCase() === resolvedLeadHeadingLower) {
        return;
      }
      const items = (cs.bullets?.length ? cs.bullets : (cs as unknown as { items?: unknown[] }).items?.length ? (cs as unknown as { items: unknown[] }).items : cs.content ? [cs.content] : []).map(safeStr).filter(Boolean);
      if (items.length === 0) return;
      const secKey = cs.id || `custom_${ci}`;
      if (isSectionHidden(data, secKey)) return;
      const blocks: LayoutBlock[] = [
        {
          id: `sec_${secKey}`,
          kind: "section-heading",
          sectionKey: secKey,
          column: "main",
          text: safeStr(cs.title) || "Additional Information",
          estimatedHeightPt: headingSizePt * 1.4 + sectionSpacingPt,
          keepWithNext: items.length > 0,
        },
      ];
      items.forEach((it, ii) => {
        blocks.push({
          id: `${secKey}_it_${ii}`,
          kind: "bullet",
          sectionKey: secKey,
          column: "main",
          text: it,
          estimatedHeightPt: estimateWrappedLines(it, mainWidthPt - 14, fontSizePt) * fontSizePt * lineHeight + paraSpacingPt * 0.5,
          keepWithNext: false,
        });
      });
      pushSection(secKey, "main", blocks);
    });
  }

  // Paginate main column and sidebar independently while aligning shared page numbers
  const maxPageHeightPt = paper.ptHeight - marginsPt.top - marginsPt.bottom - 14;

  const paginateColumn = (blocks: LayoutBlock[]): LayoutBlock[][] => {
    if (blocks.length === 0) return [[]];
    const pages: LayoutBlock[][] = [[]];
    let usedY = 0;

    for (let i = 0; i < blocks.length; i++) {
      const blk = blocks[i];
      if (blk.kind === "manual-break") {
        if (pages[pages.length - 1].length > 0) {
          pages.push([]);
          usedY = 0;
        }
        continue;
      }

      const nextBlk = blocks[i + 1];
      const keepTogetherHeight =
        blk.keepWithNext && nextBlk && nextBlk.kind !== "manual-break"
          ? blk.estimatedHeightPt + nextBlk.estimatedHeightPt
          : blk.estimatedHeightPt;

      if (
        (blk.pageBreakBefore || usedY + keepTogetherHeight > maxPageHeightPt) &&
        pages[pages.length - 1].length > 0
      ) {
        pages.push([]);
        usedY = 0;
        // Repeat academic table header on continuation pages
        if (blk.kind === "academic-table-row") {
          const hdr = blocks.find((b) => b.kind === "academic-table-header" && b.sectionKey === blk.sectionKey);
          if (hdr) {
            pages[pages.length - 1].push({ ...hdr, id: `${hdr.id}_cont_${pages.length}` });
            usedY += hdr.estimatedHeightPt;
          }
        }
      }

      pages[pages.length - 1].push(blk);
      usedY += blk.estimatedHeightPt;
    }

    return pages;
  };

  const mainPages = paginateColumn(mainBlocks);
  const sidebarPages = isSidebarLayout ? paginateColumn(sidebarBlocks) : [];
  const totalPages = Math.max(1, mainPages.length, sidebarPages.length);

  const pages: PaginatedPage[] = [];
  for (let p = 0; p < totalPages; p++) {
    pages.push({
      pageNumber: p + 1,
      mainBlocks: mainPages[p] || [],
      sidebarBlocks: sidebarPages[p] || [],
      hasContinuationHeader: p > 0,
    });
  }

  return {
    layoutEngineVersion: LAYOUT_ENGINE_VERSION,
    templateId,
    templateVersion: meta.version,
    layoutFamily: meta.layoutFamily,
    paper,
    marginsPt,
    fontSizePt,
    headingSizePt,
    lineHeight,
    fontFamily,
    accentColor,
    pages,
    totalPages,
  };
}
