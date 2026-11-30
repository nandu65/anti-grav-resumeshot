// Lazy-loaded at parse time to avoid Node/jsdom DOMMatrix errors and reduce initial bundle size
type PdfJsModule = typeof import("pdfjs-dist");
type MammothModule = typeof import("mammoth");

async function loadPdfJs(): Promise<PdfJsModule> {
  if (typeof window === "undefined" || typeof DOMMatrix === "undefined") {
    return (await import("pdfjs-dist/legacy/build/pdf.mjs")) as unknown as PdfJsModule;
  }
  return await import("pdfjs-dist");
}

async function loadMammoth(): Promise<MammothModule> {
  const mod = await import("mammoth");
  return (mod as unknown as { default?: MammothModule }).default ?? mod;
}

export interface PositionedTextItem {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
  hasEOL?: boolean;
}

export interface ParsedPage {
  pageNumber: number;
  text: string;
  items: PositionedTextItem[];
  multiColumnDetected: boolean;
  interleavingRisk: boolean;
  columnGutterX?: number;
  width: number;
  height: number;
  clippingSuspected: boolean;
}

export interface ParsedDocument {
  rawText: string;
  pages: ParsedPage[];
  fileName?: string;
  fileType: "pdf" | "docx" | "txt" | "builder_json" | "raw_text";
  pageCount: number;
  wordCount: number;
  charCount: number;
  parserUsed: string;
  isBuilderData: boolean;
  builderData?: Record<string, unknown>;
  docxHtml?: string;
  tablesDetected: boolean;
  repeatedHeaderFooterLines: string[];
  duplicateLines: string[];
  parseError?: string;
}

function normalizeUnicode(text: string): string {
  return text.normalize("NFC").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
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
    // Check if many Y-lines have both left and right items (interleaving risk for naive parsers)
    const yBuckets = new Map<number, { left: boolean; right: boolean }>();
    for (const item of nonEmpty) {
      const yKey = Math.round(item.y / 4) * 4;
      const entry = yBuckets.get(yKey) || { left: false, right: false };
      if (item.x + item.width < bestGutter) entry.left = true;
      else if (item.x > bestGutter) entry.right = true;
      yBuckets.set(yKey, entry);
    }
    const dualColumnLines = [...yBuckets.values()].filter((v) => v.left && v.right).length;
    return {
      multiColumn: true,
      gutterX: bestGutter,
      interleavingRisk: dualColumnLines >= 4,
    };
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
      if (Math.abs(yDiff) > 3) return yDiff;
      return a.x - b.x;
    });

    let out = "";
    let lastY: number | null = null;
    for (const item of sorted) {
      if (lastY !== null && Math.abs(item.y - lastY) > 3) {
        out += "\n";
      } else if (out && !out.endsWith("\n") && !out.endsWith(" ") && item.str.trim()) {
        out += " ";
      }
      out += item.str;
      if (item.hasEOL) out += "\n";
      lastY = item.y;
    }
    return out;
  };

  if (multiColumn && gutterX !== undefined) {
    const leftItems = items.filter((i) => i.x < gutterX);
    const rightItems = items.filter((i) => i.x >= gutterX);
    const leftText = renderStream(leftItems).trim();
    const rightText = renderStream(rightItems).trim();
    return [leftText, rightText].filter(Boolean).join("\n\n");
  }

  return renderStream(items);
}

function detectDuplicatesAndHeaders(pages: ParsedPage[]): {
  repeatedHeaderFooterLines: string[];
  duplicateLines: string[];
} {
  const repeatedHeaderFooterLines: string[] = [];
  const duplicateLines: string[] = [];

  if (pages.length >= 2) {
    const pageEdgeLines = pages.map((p) => {
      const lines = p.text.split("\n").map((l) => l.trim()).filter(Boolean);
      return new Set([...lines.slice(0, 2), ...lines.slice(-2)]);
    });
    const lineCounts = new Map<string, number>();
    for (const edgeSet of pageEdgeLines) {
      for (const l of edgeSet) {
        if (l.length >= 4) lineCounts.set(l, (lineCounts.get(l) || 0) + 1);
      }
    }
    for (const [line, count] of lineCounts.entries()) {
      if (count >= 2) repeatedHeaderFooterLines.push(line);
    }
  }

  const allLines = pages
    .flatMap((p) => p.text.split("\n"))
    .map((l) => l.trim())
    .filter((l) => l.length > 25);
  const seen = new Set<string>();
  for (const line of allLines) {
    const norm = line.toLowerCase().replace(/\s+/g, " ");
    if (seen.has(norm) && !duplicateLines.includes(line)) {
      duplicateLines.push(line);
    }
    seen.add(norm);
  }

  return { repeatedHeaderFooterLines, duplicateLines };
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export async function parseDocumentInput(
  input:
    | { kind: "file"; file: File }
    | { kind: "buffer"; buffer: ArrayBuffer | Uint8Array; fileName: string }
    | { kind: "text"; text: string; fileName?: string }
    | { kind: "builder"; data: Record<string, unknown> }
): Promise<ParsedDocument> {
  if (input.kind === "builder") {
    const text = serializeBuilderJsonToText(input.data);
    const normalized = normalizeUnicode(text);
    return {
      rawText: normalized,
      pages: [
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
      ],
      fileType: "builder_json",
      pageCount: 1,
      wordCount: countWords(normalized),
      charCount: normalized.length,
      parserUsed: "builder_json_serializer_v2",
      isBuilderData: true,
      builderData: input.data,
      tablesDetected: false,
      repeatedHeaderFooterLines: [],
      duplicateLines: [],
    };
  }

  if (input.kind === "text") {
    const normalized = normalizeUnicode(input.text || "");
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
    const tablesDetected = /\|.+\|/.test(normalized) || /\t.+\t/.test(normalized);
    return {
      rawText: normalized,
      pages,
      fileName: input.fileName,
      fileType: input.fileName?.toLowerCase().endsWith(".txt") ? "txt" : "raw_text",
      pageCount: 1,
      wordCount: countWords(normalized),
      charCount: normalized.length,
      parserUsed: "plain_text_v2",
      isBuilderData: false,
      tablesDetected,
      repeatedHeaderFooterLines: [],
      duplicateLines,
    };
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
      const mammothInput =
        typeof Buffer !== "undefined" && typeof window === "undefined"
          ? { buffer: Buffer.from(arrayBuffer) }
          : typeof Buffer !== "undefined" && typeof DOMMatrix === "undefined"
            ? { buffer: Buffer.from(arrayBuffer) }
            : { arrayBuffer };
      const [rawRes, htmlRes] = await Promise.all([
        mammoth.extractRawText(mammothInput as Parameters<typeof mammoth.extractRawText>[0]),
        mammoth.convertToHtml(mammothInput as Parameters<typeof mammoth.convertToHtml>[0]).catch(() => ({ value: "" })),
      ]);
      const normalized = normalizeUnicode(rawRes.value || "").trim();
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

export function serializeBuilderJsonToText(data: Record<string, unknown>): string {
  const lines: string[] = [];
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

  if (str(data.name)) lines.push(str(data.name));
  if (str(data.title)) lines.push(str(data.title));
  const contactParts = [str(data.email), str(data.phone), str(data.location), str(data.linkedin), str(data.github)].filter(Boolean);
  if (contactParts.length) lines.push(contactParts.join(" | "));

  if (str(data.summary)) {
    lines.push("\nSUMMARY");
    lines.push(str(data.summary));
  }

  if (Array.isArray(data.experience) && data.experience.length) {
    lines.push("\nEXPERIENCE");
    for (const exp of data.experience as Record<string, unknown>[]) {
      lines.push(`${str(exp.role)} | ${str(exp.company)} | ${str(exp.start)} - ${str(exp.end)}`);
      if (Array.isArray(exp.bullets)) {
        for (const b of exp.bullets) {
          if (str(b)) lines.push(`- ${str(b)}`);
        }
      }
    }
  }

  if (Array.isArray(data.education) && data.education.length) {
    lines.push("\nEDUCATION");
    for (const edu of data.education as Record<string, unknown>[]) {
      lines.push(`${str(edu.degree)} | ${str(edu.school)} | ${str(edu.start)} - ${str(edu.end)}`);
      if (str(edu.details)) lines.push(str(edu.details));
    }
  }

  if (Array.isArray(data.skills) && data.skills.length) {
    lines.push("\nSKILLS");
    for (const sk of data.skills as Record<string, unknown>[]) {
      if (Array.isArray(sk.items)) {
        lines.push(`${str(sk.category) || "Skills"}: ${sk.items.map(str).filter(Boolean).join(", ")}`);
      } else if (typeof sk === "string") {
        lines.push(sk);
      }
    }
  }

  if (Array.isArray(data.projects) && data.projects.length) {
    lines.push("\nPROJECTS");
    for (const proj of data.projects as Record<string, unknown>[]) {
      lines.push(`${str(proj.name)}${str(proj.tech) ? ` (${str(proj.tech)})` : ""}`);
      if (Array.isArray(proj.bullets)) {
        for (const b of proj.bullets) {
          if (str(b)) lines.push(`- ${str(b)}`);
        }
      }
    }
  }

  if (Array.isArray(data.certifications) && data.certifications.length) {
    lines.push("\nCERTIFICATIONS");
    for (const c of data.certifications) {
      if (str(c)) lines.push(`- ${str(c)}`);
    }
  }

  return lines.join("\n").trim();
}
