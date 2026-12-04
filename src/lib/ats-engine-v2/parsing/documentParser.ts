import {
  countWords,
  detectDuplicatesAndHeaders,
  normalizeUnicode,
  parseTextOrBuilderInput,
  serializeBuilderJsonToText,
  type ParsedDocument,
  type ParsedPage,
  type PositionedTextItem,
} from "./textParser.ts";

export {
  serializeBuilderJsonToText,
  type ParsedDocument,
  type ParsedPage,
  type PositionedTextItem,
};

// Lazy-loaded at parse time to avoid Node/jsdom DOMMatrix errors and reduce initial bundle size
type PdfJsModule = typeof import("pdfjs-dist");
type MammothModule = typeof import("mammoth");

async function loadPdfJs(): Promise<PdfJsModule> {
  const hasDomMatrix = typeof (globalThis as { DOMMatrix?: unknown }).DOMMatrix !== "undefined";
  if (typeof window === "undefined" || !hasDomMatrix) {
    return (await import("pdfjs-dist/legacy/build/pdf.mjs")) as unknown as PdfJsModule;
  }
  return await import("pdfjs-dist");
}

async function loadMammoth(): Promise<MammothModule> {
  const mod = await import("mammoth");
  return (mod as unknown as { default?: MammothModule }).default ?? mod;
}

function detectColumnLayout(
  items: PositionedTextItem[],
  pageWidth: number
): { multiColumn: boolean; gutterX?: number; interleavingRisk: boolean } {
  const nonEmpty = items.filter((i) => i.str.trim().length > 0);
  if (nonEmpty.length < 15 || pageWidth <= 0) {
    return { multiColumn: false, interleavingRisk: false };
  }

  // Check if there's a clear vertical gutter in the middle 25%-70% of the page
  const minGutter = pageWidth * 0.25;
  const maxGutter = pageWidth * 0.70;
  let bestGutter: number | undefined;
  let maxSeparationScore = 0;

  for (let gx = minGutter; gx <= maxGutter; gx += 12) {
    let leftCount = 0;
    let rightCount = 0;
    let crossingCount = 0;

    for (const item of nonEmpty) {
      const start = item.x;
      const end = item.x + Math.max(item.width, item.str.length * 4);
      if (end < gx - 4) {
        leftCount++;
      } else if (start > gx + 4) {
        rightCount++;
      } else {
        crossingCount++;
      }
    }

    if (leftCount >= 6 && rightCount >= 6) {
      const crossingRatio = crossingCount / nonEmpty.length;
      if (crossingRatio < 0.15) {
        const balance = Math.min(leftCount, rightCount) / Math.max(leftCount, rightCount);
        const score = balance * (1 - crossingRatio);
        if (score > maxSeparationScore) {
          maxSeparationScore = score;
          bestGutter = gx;
        }
      }
    }
  }

  if (bestGutter !== undefined && maxSeparationScore > 0.2) {
    // Distinguish genuine two-column layouts from single-column tables / right-aligned dates
    const yBuckets = new Map<number, { left: boolean; right: boolean }>();
    let rightChars = 0;
    let totalChars = 0;
    for (const item of nonEmpty) {
      const len = item.str.trim().length;
      totalChars += len;
      const yKey = Math.round(item.y / 4) * 4;
      const entry = yBuckets.get(yKey) || { left: false, right: false };
      if (item.x + item.width < bestGutter) {
        entry.left = true;
      } else if (item.x > bestGutter) {
        entry.right = true;
        rightChars += len;
      }
      yBuckets.set(yKey, entry);
    }
    const rightWordRatio = totalChars > 0 ? rightChars / totalChars : 0;
    const dualColumnLines = [...yBuckets.values()].filter((v) => v.left && v.right).length;
    const independentRightLines = [...yBuckets.values()].filter((v) => !v.left && v.right).length;
    const isGenuineMultiColumn =
      (bestGutter <= pageWidth * 0.58 && rightWordRatio >= 0.22 && independentRightLines >= 3) ||
      (rightWordRatio >= 0.28 && independentRightLines >= 5);

    if (isGenuineMultiColumn) {
      return {
        multiColumn: true,
        gutterX: bestGutter,
        interleavingRisk: dualColumnLines >= 4,
      };
    }
  }

  return { multiColumn: false, interleavingRisk: false };
}

function reconstructPageText(
  items: PositionedTextItem[],
  multiColumn: boolean,
  gutterX?: number
): string {
  const renderStream = (stream: PositionedTextItem[]): string => {
    const sorted = [...stream].sort((a, b) => {
      const yDiff = b.y - a.y;
      if (Math.abs(yDiff) > 3.5) return yDiff;
      return a.x - b.x;
    });

    let out = "";
    let lastY: number | null = null;
    let lastRightX: number | null = null;
    for (const item of sorted) {
      const text = item.str;
      if (!text.trim()) continue;
      if (lastY !== null && Math.abs(item.y - lastY) > 3.5) {
        out += "\n";
        lastRightX = null;
      } else if (out && !out.endsWith("\n")) {
        const gap = lastRightX !== null ? item.x - lastRightX : 0;
        if (gap >= 14) {
          out += " | ";
        } else if (!out.endsWith(" ")) {
          out += " ";
        }
      }
      out += text;
      const estimatedEnd = item.x + Math.max(item.width, text.length * 3.5);
      lastRightX = estimatedEnd;
      if (item.hasEOL) {
        out += "\n";
        lastRightX = null;
      }
      lastY = item.y;
    }
    return out;
  };

  if (multiColumn && gutterX !== undefined) {
    const maxY = items.reduce((m, i) => Math.max(m, i.y), 0);
    const minY = items.reduce((m, i) => Math.min(m, i.y), maxY);
    const topBandY = maxY - (maxY - minY) * 0.14;
    const headerItems = items.filter((i) => i.y >= topBandY);
    const bodyItems = items.filter((i) => i.y < topBandY);
    const headerHasBothSides =
      headerItems.some((i) => i.x + i.width < gutterX) &&
      headerItems.some((i) => i.x > gutterX);

    if (headerHasBothSides && headerItems.length <= 20) {
      const headerText = renderStream(headerItems).trim();
      const leftText = renderStream(bodyItems.filter((i) => i.x < gutterX)).trim();
      const rightText = renderStream(bodyItems.filter((i) => i.x >= gutterX)).trim();
      return [headerText, leftText, rightText].filter(Boolean).join("\n\n");
    }

    const leftItems = items.filter((i) => i.x < gutterX);
    const rightItems = items.filter((i) => i.x >= gutterX);
    const leftText = renderStream(leftItems).trim();
    const rightText = renderStream(rightItems).trim();
    return [leftText, rightText].filter(Boolean).join("\n\n");
  }

  return renderStream(items);
}

function extractStructuredTextFromDocxHtml(html: string): string {
  if (!html || !html.trim()) return "";
  const decodeEntities = (s: string) =>
    s
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&nbsp;/g, " ");

  const stripTags = (s: string) => decodeEntities(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

  // Preserve data tables as pipe-delimited rows when cells are short single-row entries
  let processed = html.replace(/<table[\s\S]*?<\/table>/gi, (tableHtml) => {
    const rows = Array.from(tableHtml.matchAll(/<tr[\s\S]*?<\/tr>/gi)).map((m) => m[0]);
    const isLayoutTable = rows.some((r) => {
      const cells = Array.from(r.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi));
      return cells.length === 2 && cells.some((c) => stripTags(c[1]).length > 260);
    });
    if (isLayoutTable) {
      // Preserve layout table cell blocks sequentially without merging columns into one pipe row
      return tableHtml
        .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_, inner) => `\n• ${stripTags(inner)}\n`)
        .replace(/<\/(p|div|h[1-6]|tr)>/gi, "\n")
        .replace(/<[^>]+>/g, " ");
    }
    const formattedRows = rows
      .map((r) => {
        const cells = Array.from(r.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi))
          .map((c) => stripTags(c[1]))
          .filter(Boolean);
        return cells.length > 0 ? cells.join(" | ") : "";
      })
      .filter(Boolean);
    return `\n${formattedRows.join("\n")}\n`;
  });

  // Preserve native Word list items with bullet prefixes so projects/experience stay grouped
  processed = processed
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_, inner) => `\n• ${stripTags(inner)}\n`)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|h[1-6]|div)>/gi, "\n")
    .replace(/<[^>]+>/g, " ");

  return processed
    .split(/\r?\n/)
    .map((l) => decodeEntities(l).replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

export async function parseDocumentInput(
  input:
    | { kind: "file"; file: File }
    | { kind: "buffer"; buffer: ArrayBuffer | Uint8Array; fileName: string }
    | { kind: "text"; text: string; fileName?: string }
    | { kind: "builder"; data: Record<string, unknown> }
): Promise<ParsedDocument> {
  if (input.kind === "builder" || input.kind === "text") {
    return parseTextOrBuilderInput(input);
  }

  const fileName = input.kind === "file" ? input.file.name : input.fileName;
  const lowerName = fileName.toLowerCase();

  if (lowerName.endsWith(".txt")) {
    const text =
      input.kind === "file"
        ? await input.file.text()
        : new TextDecoder("utf-8").decode(input.buffer);
    return parseDocumentInput({ kind: "text", text, fileName });
  }

  const arrayBuffer =
    input.kind === "file"
      ? await input.file.arrayBuffer()
      : input.buffer instanceof Uint8Array
        ? input.buffer.buffer.slice(
            input.buffer.byteOffset,
            input.buffer.byteOffset + input.buffer.byteLength
          )
        : input.buffer;

  if (lowerName.endsWith(".docx")) {
    try {
      const mammoth = await loadMammoth();
      const nodeBuffer = (globalThis as { Buffer?: { from(ab: ArrayBuffer): Uint8Array } }).Buffer;
      const mammothInput = nodeBuffer
        ? { buffer: nodeBuffer.from(arrayBuffer) }
        : { arrayBuffer };
      const [rawRes, htmlRes] = await Promise.all([
        mammoth.extractRawText(mammothInput as Parameters<typeof mammoth.extractRawText>[0]),
        mammoth.convertToHtml(mammothInput as Parameters<typeof mammoth.convertToHtml>[0]).catch(() => ({ value: "" })),
      ]);

      // Safely extract DOCX header text (candidate name/contact often lives in word/header*.xml)
      let headerPrefix = "";
      try {
        const JSZipMod = await import("jszip");
        const JSZip = (JSZipMod as unknown as { default?: typeof import("jszip") }).default ?? JSZipMod;
        const zip = await JSZip.loadAsync(arrayBuffer);
        const headerTexts: string[] = [];
        for (const entryName of Object.keys(zip.files)) {
          if (entryName.includes("..") || entryName.startsWith("/")) continue;
          if (/^word\/header\d*\.xml$/i.test(entryName)) {
            const xml = await zip.files[entryName].async("string");
            const txt = xml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
            if (txt && !(rawRes.value || "").includes(txt)) {
              headerTexts.push(txt);
            }
          }
        }
        if (headerTexts.length > 0) {
          headerPrefix = Array.from(new Set(headerTexts)).join("\n") + "\n";
        }
      } catch {
        // Ignore if zip inspection unavailable; mammoth raw text still succeeds
      }

      const structuredHtmlText = htmlRes.value ? extractStructuredTextFromDocxHtml(htmlRes.value) : "";
      const baseText = structuredHtmlText.length >= (rawRes.value || "").length * 0.5 ? structuredHtmlText : rawRes.value || "";
      const normalized = normalizeUnicode(`${headerPrefix}${baseText}`).trim();
      const tablesDetected = /<table[\s>]/i.test(htmlRes.value || "");
      const pages: ParsedPage[] = [
        {
          pageNumber: 1,
          text: normalized,
          items: [],
          multiColumnDetected: false,
          interleavingRisk: false,
          width: 0,
          height: 0,
          clippingSuspected: false,
        },
      ];
      const { duplicateLines } = detectDuplicatesAndHeaders(pages);
      return {
        rawText: normalized,
        pages,
        fileName,
        fileType: "docx",
        pageCount: 1,
        wordCount: countWords(normalized),
        charCount: normalized.length,
        parserUsed: "mammoth_v2",
        isBuilderData: false,
        docxHtml: htmlRes.value,
        tablesDetected,
        repeatedHeaderFooterLines: [],
        duplicateLines,
      };
    } catch (err) {
      return {
        rawText: "",
        pages: [],
        fileName,
        fileType: "docx",
        pageCount: 0,
        wordCount: 0,
        charCount: 0,
        parserUsed: "mammoth_v2",
        isBuilderData: false,
        tablesDetected: false,
        repeatedHeaderFooterLines: [],
        duplicateLines: [],
        parseError: err instanceof Error ? err.message : "Failed to parse DOCX file",
      };
    }
  }

  if (lowerName.endsWith(".pdf")) {
    try {
      const pdfjsLib = await loadPdfJs();
      const uint8 = new Uint8Array(arrayBuffer);
      const loadingTask = pdfjsLib.getDocument({
        data: uint8,
        useSystemFonts: true,
        disableWorker: typeof window === "undefined",
      } as Parameters<typeof pdfjsLib.getDocument>[0]);
      const pdf = await loadingTask.promise;

      const pages: ParsedPage[] = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 1.0 });
        const content = await page.getTextContent();

        const items: PositionedTextItem[] = [];
        let clippingSuspected = false;

        for (const rawItem of content.items) {
          if ("str" in rawItem && typeof rawItem.str === "string") {
            const tr = rawItem.transform || [1, 0, 0, 1, 0, 0];
            const x = Number(tr[4] ?? 0);
            const y = Number(tr[5] ?? 0);
            const width = Number((rawItem as { width?: number }).width ?? 0);
            const height = Number((rawItem as { height?: number }).height ?? 0);
            if (x < 2 || x + width > viewport.width - 2 || y < 2) {
              if (rawItem.str.trim().length > 0) clippingSuspected = true;
            }
            items.push({
              str: rawItem.str,
              x,
              y,
              width,
              height,
              hasEOL: Boolean((rawItem as { hasEOL?: boolean }).hasEOL),
            });
          }
        }

        const colInfo = detectColumnLayout(items, viewport.width);
        const pageText = normalizeUnicode(
          reconstructPageText(items, colInfo.multiColumn, colInfo.gutterX)
        )
          .replace(/[ \t]+/g, " ")
          .replace(/\n{3,}/g, "\n\n")
          .trim();

        pages.push({
          pageNumber: i,
          text: pageText,
          items,
          multiColumnDetected: colInfo.multiColumn,
          interleavingRisk: colInfo.interleavingRisk,
          columnGutterX: colInfo.gutterX,
          width: viewport.width,
          height: viewport.height,
          clippingSuspected,
        });
      }

      const rawText = pages.map((p) => p.text).filter(Boolean).join("\n\n").trim();
      const { repeatedHeaderFooterLines, duplicateLines } = detectDuplicatesAndHeaders(pages);
      const tablesDetected =
        /\|.+\|/.test(rawText) ||
        pages.some((p) => {
          const rows = new Map<number, number>();
          for (const it of p.items) {
            if (!it.str.trim()) continue;
            const yk = Math.round(it.y / 3) * 3;
            rows.set(yk, (rows.get(yk) || 0) + 1);
          }
          const gridRows = [...rows.values()].filter((cnt) => cnt >= 4).length;
          return gridRows >= 4 && !p.multiColumnDetected;
        });

      return {
        rawText,
        pages,
        fileName,
        fileType: "pdf",
        pageCount: pdf.numPages,
        wordCount: countWords(rawText),
        charCount: rawText.length,
        parserUsed: "pdfjs_layout_v2",
        isBuilderData: false,
        tablesDetected,
        repeatedHeaderFooterLines,
        duplicateLines,
      };
    } catch (err) {
      return {
        rawText: "",
        pages: [],
        fileName,
        fileType: "pdf",
        pageCount: 0,
        wordCount: 0,
        charCount: 0,
        parserUsed: "pdfjs_layout_v2",
        isBuilderData: false,
        tablesDetected: false,
        repeatedHeaderFooterLines: [],
        duplicateLines: [],
        parseError: err instanceof Error ? err.message : "Failed to parse PDF file",
      };
    }
  }

  return {
    rawText: "",
    pages: [],
    fileName,
    fileType: "raw_text",
    pageCount: 0,
    wordCount: 0,
    charCount: 0,
    parserUsed: "unsupported",
    isBuilderData: false,
    tablesDetected: false,
    repeatedHeaderFooterLines: [],
    duplicateLines: [],
    parseError: `Unsupported file format: ${fileName}`,
  };
}
