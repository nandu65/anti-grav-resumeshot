/**
 * Native Vector PDF Exporter (P4D)
 *
 * Generates 100% searchable, selectable native vector PDFs using jsPDF
 * directly from PaginatedDocumentLayout. Never silently downgrades to
 * rasterized canvas-image PDFs.
 */
import { jsPDF } from "jspdf";
import type { ResumeData, TemplateId } from "@/lib/resumeTemplates";
import { TEMPLATE_REGISTRY_BY_ID } from "@/lib/templates/templateRegistryV2";
import {
  buildPaginatedDocumentLayout,
  type LayoutBlock,
  type PaginatedDocumentLayout,
  type PaginationOptions,
} from "./documentLayoutModel";

export const PDF_RENDERER_VERSION = "2.0.0-vector";

export interface NativePdfExportResult {
  bytes: Uint8Array;
  blob: Blob;
  layout: PaginatedDocumentLayout;
  pdfFontFamily: "helvetica" | "times" | "courier";
  rendererVersion: string;
  isNativeVector: true;
  unicodeNormalized: boolean;
}

export function resolvePdfFontFamily(fontFamily?: string): "helvetica" | "times" | "courier" {
  const f = (fontFamily || "").toLowerCase();
  if (f.includes("georgia") || f.includes("times") || f.includes("serif") || f.includes("garamond")) {
    return "times";
  }
  if (f.includes("mono") || f.includes("courier") || f.includes("consolas")) {
    return "courier";
  }
  return "helvetica";
}

/**
 * Normalizes non-WinAnsi Unicode symbols cleanly so standard PDF Type1 fonts
 * never emit CID corruption or replacement characters during extraction,
 * while preserving Latin-1 accented characters (é, ü, ñ, ç, etc.).
 */
export function normalizePdfText(input: string): string {
  if (!input) return "";
  return input
    .replace(/\u20B9/g, "INR ")
    .replace(/\u20AC/g, "EUR ")
    .replace(/\u00A3/g, "GBP ")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2022/g, "*")
    .replace(/\u00B7/g, " | ")
    .replace(/\u00A0/g, " ")
    // eslint-disable-next-line no-control-regex
    .replace(/[^\x09\x0A\x0D\x20-\xFF]/g, "");
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = (hex || "#1E293B").replace("#", "");
  if (clean.length !== 6) return [30, 41, 59];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return [30, 41, 59];
  return [r, g, b];
}

export function generateNativeVectorPdf(
  data: ResumeData,
  templateId: TemplateId,
  options: PaginationOptions = {}
): NativePdfExportResult {
  const layout = buildPaginatedDocumentLayout(data, templateId, options);
  const meta = TEMPLATE_REGISTRY_BY_ID[templateId] || TEMPLATE_REGISTRY_BY_ID.modern;
  const pdfFont = resolvePdfFontFamily(layout.fontFamily);
  const [accR, accG, accB] = hexToRgb(layout.accentColor);

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: [layout.paper.ptWidth, layout.paper.ptHeight],
    compress: true,
  });

  pdf.setProperties({
    title: normalizePdfText(data.name ? `${data.name} - Resume` : "Resume"),
    creator: `ResumeShot P4D Vector Engine ${PDF_RENDERER_VERSION}`,
  });

  const isSidebarLeft = layout.layoutFamily === "sidebar-left";
  const isSidebarRight = layout.layoutFamily === "sidebar-right";
  const hasSidebar = isSidebarLeft || isSidebarRight;
  const usableWidth = layout.paper.ptWidth - layout.marginsPt.left - layout.marginsPt.right;
  const sidebarW = hasSidebar ? usableWidth * 0.32 : 0;
  const gapW = hasSidebar ? usableWidth * 0.04 : 0;
  const mainW = hasSidebar ? usableWidth - sidebarW - gapW : usableWidth;

  const sidebarX = isSidebarLeft ? layout.marginsPt.left : layout.paper.ptWidth - layout.marginsPt.right - sidebarW;
  const mainX = isSidebarLeft ? layout.marginsPt.left + sidebarW + gapW : layout.marginsPt.left;

  const isDarkSidebar =
    templateId === "modern" ||
    templateId === "teal-left" ||
    templateId === "sidebar-dark" ||
    templateId === "slate-frame-sidebar";

  const renderBlocks = (
    blocks: LayoutBlock[],
    startX: number,
    colW: number,
    startY: number,
    darkBg: boolean
  ) => {
    let y = startY;
    const textRgb: [number, number, number] = darkBg ? [255, 255, 255] : [17, 24, 39];
    const mutedRgb: [number, number, number] = darkBg ? [226, 232, 240] : [75, 85, 99];

    for (const blk of blocks) {
      if (blk.kind === "header") {
        const hdrX = blk.column === "full" ? layout.marginsPt.left : startX;
        const hdrW = blk.column === "full" ? usableWidth : colW;
        pdf.setFont(pdfFont, "bold");
        pdf.setFontSize(18);
        pdf.setTextColor(...(blk.column === "full" ? [17, 24, 39] : textRgb));
        const nameLines = pdf.splitTextToSize(normalizePdfText(blk.text), hdrW);
        pdf.text(nameLines, hdrX, y + 14);
        y += nameLines.length * 20;

        if (blk.secondaryText) {
          pdf.setFont(pdfFont, "normal");
          pdf.setFontSize(11);
          pdf.setTextColor(...(blk.column === "full" ? [55, 65, 81] : mutedRgb));
          const titleLines = pdf.splitTextToSize(normalizePdfText(blk.secondaryText), hdrW);
          pdf.text(titleLines, hdrX, y + 6);
          y += titleLines.length * 14;
        }
        if (blk.rightText) {
          pdf.setFont(pdfFont, "normal");
          pdf.setFontSize(9);
          pdf.setTextColor(...(blk.column === "full" ? [75, 85, 99] : mutedRgb));
          const contactLines = pdf.splitTextToSize(normalizePdfText(blk.rightText), hdrW);
          pdf.text(contactLines, hdrX, y + 6);
          y += contactLines.length * 11;
        }
        pdf.setDrawColor(accR, accG, accB);
        pdf.setLineWidth(1);
        pdf.line(hdrX, y + 6, hdrX + hdrW, y + 6);
        y += 16;
      } else if (blk.kind === "section-heading") {
        y += 4;
        pdf.setFont(pdfFont, "bold");
        pdf.setFontSize(Math.min(13, layout.headingSizePt));
        pdf.setTextColor(...(darkBg ? [255, 255, 255] : [accR, accG, accB]));
        pdf.text(normalizePdfText(blk.text.toUpperCase()), startX, y + 10);
        y += 13;
        pdf.setDrawColor(...(darkBg ? [255, 255, 255] : [accR, accG, accB]));
        pdf.setLineWidth(0.6);
        pdf.line(startX, y, startX + colW, y);
        y += 8;
      } else if (blk.kind === "paragraph" || blk.kind === "skills-line") {
        pdf.setFont(pdfFont, "normal");
        pdf.setFontSize(layout.fontSizePt);
        pdf.setTextColor(...textRgb);
        const lines = pdf.splitTextToSize(normalizePdfText(blk.text), colW);
        pdf.text(lines, startX, y + layout.fontSizePt);
        y += lines.length * layout.fontSizePt * layout.lineHeight + 3;
      } else if (blk.kind === "entry-header") {
        pdf.setFont(pdfFont, "bold");
        pdf.setFontSize(layout.fontSizePt);
        pdf.setTextColor(...textRgb);
        const rightStr = normalizePdfText(blk.rightText || "");
        const rightW = rightStr ? Math.min(colW * 0.34, pdf.getTextWidth(rightStr) + 8) : 0;
        const leftLines = pdf.splitTextToSize(normalizePdfText(blk.text), colW - rightW);
        pdf.text(leftLines, startX, y + layout.fontSizePt);
        if (rightStr) {
          pdf.setFont(pdfFont, "normal");
          pdf.setFontSize(Math.max(8.5, layout.fontSizePt - 1));
          pdf.setTextColor(...mutedRgb);
          pdf.text(rightStr, startX + colW, y + layout.fontSizePt, { align: "right" });
        }
        y += leftLines.length * layout.fontSizePt * layout.lineHeight + 1;
        if (blk.secondaryText) {
          pdf.setFont(pdfFont, "normal");
          pdf.setFontSize(Math.max(8.5, layout.fontSizePt - 0.5));
          pdf.setTextColor(...mutedRgb);
          const secLines = pdf.splitTextToSize(normalizePdfText(blk.secondaryText), colW);
          pdf.text(secLines, startX, y + layout.fontSizePt * 0.85);
          y += secLines.length * layout.fontSizePt * 1.15 + 2;
        }
      } else if (blk.kind === "bullet") {
        pdf.setFont(pdfFont, "normal");
        pdf.setFontSize(layout.fontSizePt);
        pdf.setTextColor(...textRgb);
        const indent = 10;
        pdf.text("*", startX + 2, y + layout.fontSizePt);
        const lines = pdf.splitTextToSize(normalizePdfText(blk.text), colW - indent);
        pdf.text(lines, startX + indent, y + layout.fontSizePt);
        y += lines.length * layout.fontSizePt * layout.lineHeight + 2;
      } else if ((blk.kind === "academic-table-header" || blk.kind === "academic-table-row") && blk.cells) {
        const colWidths = [colW * 0.27, colW * 0.37, colW * 0.16, colW * 0.20];
        const isHdr = blk.kind === "academic-table-header";
        pdf.setFont(pdfFont, isHdr ? "bold" : "normal");
        pdf.setFontSize(Math.max(8, layout.fontSizePt - 1));

        const wrappedCols = blk.cells.map((c, ci) =>
          pdf.splitTextToSize(normalizePdfText(c || ""), colWidths[ci] - 6)
        );
        const maxLines = Math.max(1, ...wrappedCols.map((w) => w.length));
        const rowH = maxLines * (layout.fontSizePt * 1.15) + 6;

        if (isHdr) {
          pdf.setFillColor(241, 245, 249);
          pdf.rect(startX, y, colW, rowH, "F");
        }
        pdf.setDrawColor(203, 213, 225);
        pdf.setLineWidth(0.5);

        let cx = startX;
        blk.cells.forEach((_, ci) => {
          pdf.rect(cx, y, colWidths[ci], rowH, "S");
          pdf.setTextColor(17, 24, 39);
          pdf.text(wrappedCols[ci], cx + 3, y + layout.fontSizePt);
          cx += colWidths[ci];
        });
        y += rowH;
      }
    }
  };

  layout.pages.forEach((page, pIdx) => {
    if (pIdx > 0) {
      pdf.addPage([layout.paper.ptWidth, layout.paper.ptHeight], "portrait");
    }

    if (hasSidebar && isDarkSidebar) {
      pdf.setFillColor(accR, accG, accB);
      pdf.rect(sidebarX - 6, 0, sidebarW + 12, layout.paper.ptHeight, "F");
    }

    let contentStartY = layout.marginsPt.top;
    if (page.hasContinuationHeader) {
      pdf.setFont(pdfFont, "normal");
      pdf.setFontSize(8.5);
      pdf.setTextColor(100, 116, 139);
      pdf.text(
        normalizePdfText(`${data.name || "Resume"} (Continued)`),
        layout.marginsPt.left,
        layout.marginsPt.top - 10
      );
      contentStartY = layout.marginsPt.top + 4;
    }

    // Full-width header block pushes both columns down on Page 1
    const fullHeader = page.mainBlocks.find((b) => b.kind === "header" && b.column === "full");
    if (fullHeader) {
      renderBlocks([fullHeader], layout.marginsPt.left, usableWidth, contentStartY, false);
      const afterHdrY = contentStartY + fullHeader.estimatedHeightPt + 4;
      renderBlocks(
        page.mainBlocks.filter((b) => b.id !== fullHeader.id),
        mainX,
        mainW,
        afterHdrY,
        false
      );
      if (hasSidebar) {
        renderBlocks(page.sidebarBlocks, sidebarX, sidebarW, afterHdrY, isDarkSidebar);
      }
    } else {
      renderBlocks(page.mainBlocks, mainX, mainW, contentStartY, false);
      if (hasSidebar) {
        renderBlocks(page.sidebarBlocks, sidebarX, sidebarW, contentStartY, isDarkSidebar);
      }
    }

    if (options.showPageNumbers !== false && layout.totalPages > 1) {
      pdf.setFont(pdfFont, "normal");
      pdf.setFontSize(8);
      pdf.setTextColor(100, 116, 139);
      pdf.text(
        `Page ${page.pageNumber} of ${layout.totalPages}`,
        layout.paper.ptWidth - layout.marginsPt.right,
        layout.paper.ptHeight - 16,
        { align: "right" }
      );
    }
  });

  const arrayBuffer = pdf.output("arraybuffer");
  const bytes = new Uint8Array(arrayBuffer);
  const blob = new Blob([bytes], { type: "application/pdf" });

  return {
    bytes,
    blob,
    layout,
    pdfFontFamily: pdfFont,
    rendererVersion: `${PDF_RENDERER_VERSION}:${meta.version}`,
    isNativeVector: true,
    unicodeNormalized: true,
  };
}
