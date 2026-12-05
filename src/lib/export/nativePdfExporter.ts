/**
 * Native Vector PDF Exporter with SIL OFL Unicode TTF Font Embedding (P4D.1)
 *
 * Generates 100% searchable, selectable native vector PDFs using jsPDF
 * directly from PaginatedDocumentLayout. Embeds NotoSans-Regular.ttf and
 * NotoSans-Bold.ttf (SIL OFL 1.1) when available so ₹, €, £, —, –, “”,
 * •, and accented Latin characters are preserved verbatim without
 * substitution. Never silently downgrades to rasterized canvas-image PDFs.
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

export const PDF_RENDERER_VERSION = "2.1.0-unicode-ttf";

export interface NativePdfExportResult {
  bytes: Uint8Array;
  blob: Blob;
  layout: PaginatedDocumentLayout;
  pdfFontFamily: "NotoSans" | "helvetica" | "times" | "courier";
  fontProgramEmbedded: boolean;
  rendererVersion: string;
  isNativeVector: true;
  unicodeNormalized: boolean;
}

let cachedRegularBase64: string | null = null;
let cachedBoldBase64: string | null = null;

function uint8ToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function tryLoadNodeFontsSync(): boolean {
  if (cachedRegularBase64 && cachedBoldBase64) return true;
  if (typeof process === "undefined" || !process.versions?.node) return false;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require("node:fs") as typeof import("node:fs");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const path = require("node:path") as typeof import("node:path");
    const regPath = path.resolve(process.cwd(), "public/fonts/NotoSans-Regular.ttf");
    const boldPath = path.resolve(process.cwd(), "public/fonts/NotoSans-Bold.ttf");
    if (fs.existsSync(regPath) && fs.existsSync(boldPath)) {
      cachedRegularBase64 = fs.readFileSync(regPath).toString("base64");
      cachedBoldBase64 = fs.readFileSync(boldPath).toString("base64");
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export async function ensureUnicodeFontsLoaded(): Promise<boolean> {
  if (cachedRegularBase64 && cachedBoldBase64) return true;
  if (tryLoadNodeFontsSync()) return true;
  if (typeof fetch !== "undefined") {
    try {
      const [regRes, boldRes] = await Promise.all([
        fetch("/fonts/NotoSans-Regular.ttf"),
        fetch("/fonts/NotoSans-Bold.ttf"),
      ]);
      if (regRes.ok && boldRes.ok) {
        const [regBuf, boldBuf] = await Promise.all([regRes.arrayBuffer(), boldRes.arrayBuffer()]);
        cachedRegularBase64 = uint8ToBase64(new Uint8Array(regBuf));
        cachedBoldBase64 = uint8ToBase64(new Uint8Array(boldBuf));
        return true;
      }
    } catch {
      return false;
    }
  }
  return false;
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

export function normalizePdfText(input: string, preserveUnicode = false): string {
  if (!input) return "";
  if (preserveUnicode) {
    return input.replace(/\u00A0/g, " ");
  }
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

function wrapTextSafe(pdf: jsPDF, text: string, maxWidthPt: number): string[] {
  const safeMax = Math.max(24, maxWidthPt);
  const initial: string[] = pdf.splitTextToSize(text, safeMax);
  const out: string[] = [];
  for (const line of initial) {
    if (pdf.getTextWidth(line) <= safeMax + 0.5) {
      out.push(line);
      continue;
    }
    // Break unspaced tokens (long emails/URLs) cleanly inside column width
    let current = "";
    for (const ch of line) {
      const candidate = current + ch;
      if (pdf.getTextWidth(candidate) > safeMax && current.length > 0) {
        out.push(current);
        current = ch;
      } else {
        current = candidate;
      }
    }
    if (current) out.push(current);
  }
  return out.length > 0 ? out : [""];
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
  const fallbackFont = resolvePdfFontFamily(layout.fontFamily);
  const [accR, accG, accB] = hexToRgb(layout.accentColor);

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: [layout.paper.ptWidth, layout.paper.ptHeight],
    compress: true,
  });

  const hasEmbeddedNoto = tryLoadNodeFontsSync() || !!(cachedRegularBase64 && cachedBoldBase64);
  let activeFont: "NotoSans" | "helvetica" | "times" | "courier" = fallbackFont;
  let fontProgramEmbedded = false;

  if (hasEmbeddedNoto && cachedRegularBase64 && cachedBoldBase64) {
    pdf.addFileToVFS("NotoSans-Regular.ttf", cachedRegularBase64);
    pdf.addFont("NotoSans-Regular.ttf", "NotoSans", "normal");
    pdf.addFileToVFS("NotoSans-Bold.ttf", cachedBoldBase64);
    pdf.addFont("NotoSans-Bold.ttf", "NotoSans", "bold");
    activeFont = "NotoSans";
    fontProgramEmbedded = true;
  }

  const norm = (s: string) => normalizePdfText(s, fontProgramEmbedded);

  pdf.setProperties({
    title: norm(data.name ? `${data.name} - Resume` : "Resume"),
    creator: `ResumeShot P4D.1 Vector Engine ${PDF_RENDERER_VERSION}`,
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
  ): number => {
    let y = startY;
    const textRgb: [number, number, number] = darkBg ? [255, 255, 255] : [17, 24, 39];
    const mutedRgb: [number, number, number] = darkBg ? [226, 232, 240] : [75, 85, 99];

    for (const blk of blocks) {
      if (blk.kind === "header") {
        const hdrX = blk.column === "full" ? layout.marginsPt.left : startX;
        const hdrW = blk.column === "full" ? usableWidth : colW;
        pdf.setFont(activeFont, "bold");
        pdf.setFontSize(18);
        pdf.setTextColor(...(blk.column === "full" ? [17, 24, 39] : textRgb));
        const nameLines = wrapTextSafe(pdf, norm(blk.text), hdrW);
        pdf.text(nameLines, hdrX, y + 14);
        y += nameLines.length * 20;

        if (blk.secondaryText) {
          pdf.setFont(activeFont, "normal");
          pdf.setFontSize(11);
          pdf.setTextColor(...(blk.column === "full" ? [55, 65, 81] : mutedRgb));
          const titleLines = wrapTextSafe(pdf, norm(blk.secondaryText), hdrW);
          pdf.text(titleLines, hdrX, y + 6);
          y += titleLines.length * 14;
        }
        if (blk.rightText) {
          pdf.setFont(activeFont, "normal");
          pdf.setFontSize(9);
          pdf.setTextColor(...(blk.column === "full" ? [75, 85, 99] : mutedRgb));
          const contactLines = wrapTextSafe(pdf, norm(blk.rightText), hdrW);
          pdf.text(contactLines, hdrX, y + 6);
          y += contactLines.length * 11;
        }
        pdf.setDrawColor(accR, accG, accB);
        pdf.setLineWidth(1);
        pdf.line(hdrX, y + 6, hdrX + hdrW, y + 6);
        y += 16;
      } else if (blk.kind === "section-heading") {
        y += 4;
        pdf.setFont(activeFont, "bold");
        pdf.setFontSize(Math.min(13, layout.headingSizePt));
        pdf.setTextColor(...(darkBg ? [255, 255, 255] : [accR, accG, accB]));
        const headingLines = wrapTextSafe(pdf, norm(blk.text.toUpperCase()), colW);
        pdf.text(headingLines, startX, y + 10);
        y += headingLines.length * 13;
        pdf.setDrawColor(...(darkBg ? [255, 255, 255] : [accR, accG, accB]));
        pdf.setLineWidth(0.6);
        pdf.line(startX, y, startX + colW, y);
        y += 8;
      } else if (blk.kind === "paragraph" || blk.kind === "skills-line") {
        pdf.setFont(activeFont, "normal");
        pdf.setFontSize(layout.fontSizePt);
        pdf.setTextColor(...textRgb);
        const lines = wrapTextSafe(pdf, norm(blk.text), colW);
        pdf.text(lines, startX, y + layout.fontSizePt);
        y += lines.length * layout.fontSizePt * layout.lineHeight + 3;
      } else if (blk.kind === "entry-header") {
        const rightStr = norm(blk.rightText || "");
        pdf.setFont(activeFont, "normal");
        pdf.setFontSize(Math.max(8.5, layout.fontSizePt - 1));
        const actualRightW = rightStr ? pdf.getTextWidth(rightStr) : 0;
        const canPlaceInline = rightStr && actualRightW <= colW * 0.42;

        pdf.setFont(activeFont, "bold");
        pdf.setFontSize(layout.fontSizePt);
        pdf.setTextColor(...textRgb);
        const leftAvailW = canPlaceInline ? colW - actualRightW - 12 : colW;
        const leftLines = wrapTextSafe(pdf, norm(blk.text), leftAvailW);
        pdf.text(leftLines, startX, y + layout.fontSizePt);

        if (canPlaceInline) {
          pdf.setFont(activeFont, "normal");
          pdf.setFontSize(Math.max(8.5, layout.fontSizePt - 1));
          pdf.setTextColor(...mutedRgb);
          pdf.text(rightStr, startX + colW, y + layout.fontSizePt, { align: "right" });
          y += leftLines.length * layout.fontSizePt * layout.lineHeight + 1;
        } else {
          y += leftLines.length * layout.fontSizePt * layout.lineHeight + 1;
          if (rightStr) {
            pdf.setFont(activeFont, "normal");
            pdf.setFontSize(Math.max(8.5, layout.fontSizePt - 1));
            pdf.setTextColor(...mutedRgb);
            const rLines = wrapTextSafe(pdf, rightStr, colW);
            pdf.text(rLines, startX, y + layout.fontSizePt * 0.85);
            y += rLines.length * layout.fontSizePt * 1.15 + 1;
          }
        }

        if (blk.secondaryText) {
          pdf.setFont(activeFont, "normal");
          pdf.setFontSize(Math.max(8.5, layout.fontSizePt - 0.5));
          pdf.setTextColor(...mutedRgb);
          const secLines = wrapTextSafe(pdf, norm(blk.secondaryText), colW);
          pdf.text(secLines, startX, y + layout.fontSizePt * 0.85);
          y += secLines.length * layout.fontSizePt * 1.15 + 2;
        }
      } else if (blk.kind === "bullet") {
        pdf.setFont(activeFont, "normal");
        pdf.setFontSize(layout.fontSizePt);
        pdf.setTextColor(...textRgb);
        const indent = 10;
        pdf.text(fontProgramEmbedded ? "•" : "*", startX + 2, y + layout.fontSizePt);
        const lines = wrapTextSafe(pdf, norm(blk.text), colW - indent);
        pdf.text(lines, startX + indent, y + layout.fontSizePt);
        y += lines.length * layout.fontSizePt * layout.lineHeight + 2;
      } else if ((blk.kind === "academic-table-header" || blk.kind === "academic-table-row") && blk.cells) {
        const colWidths = [colW * 0.27, colW * 0.37, colW * 0.16, colW * 0.20];
        const isHdr = blk.kind === "academic-table-header";
        pdf.setFont(activeFont, isHdr ? "bold" : "normal");
        pdf.setFontSize(Math.max(8, layout.fontSizePt - 1));

        const wrappedCols = blk.cells.map((c, ci) =>
          wrapTextSafe(pdf, norm(c || ""), colWidths[ci] - 6)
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
    return y;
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
      pdf.setFont(activeFont, "normal");
      pdf.setFontSize(8.5);
      pdf.setTextColor(100, 116, 139);
      pdf.text(
        norm(`${data.name || "Resume"} (Continued)`),
        layout.marginsPt.left,
        layout.marginsPt.top - 10
      );
      contentStartY = layout.marginsPt.top + 4;
    }

    const fullHeader = page.mainBlocks.find((b) => b.kind === "header" && b.column === "full");
    if (fullHeader) {
      const afterHdrY = renderBlocks([fullHeader], layout.marginsPt.left, usableWidth, contentStartY, false) + 4;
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
      const sidebarHeaders = hasSidebar ? page.sidebarBlocks.filter((b) => b.kind === "header") : [];
      const sidebarRest = hasSidebar ? page.sidebarBlocks.filter((b) => b.kind !== "header") : [];
      let sidebarNextY = contentStartY;
      if (sidebarHeaders.length > 0) {
        // Draw candidate identity/contact header first in the PDF content stream for logical reading order
        sidebarNextY = renderBlocks(sidebarHeaders, sidebarX, sidebarW, contentStartY, isDarkSidebar);
      }
      renderBlocks(page.mainBlocks, mainX, mainW, contentStartY, false);
      if (sidebarRest.length > 0) {
        renderBlocks(sidebarRest, sidebarX, sidebarW, sidebarNextY, isDarkSidebar);
      }
    }

    if (options.showPageNumbers !== false && layout.totalPages > 1) {
      pdf.setFont(activeFont, "normal");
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
    pdfFontFamily: activeFont,
    fontProgramEmbedded,
    rendererVersion: `${PDF_RENDERER_VERSION}:${meta.version}`,
    isNativeVector: true,
    unicodeNormalized: !fontProgramEmbedded,
  };
}
