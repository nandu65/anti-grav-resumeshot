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

export function normalizeUnicode(text: string): string {
  return text.normalize("NFC").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function detectDuplicatesAndHeaders(pages: ParsedPage[]): {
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

export function parseTextOrBuilderInput(
  input:
    | { kind: "text"; text: string; fileName?: string }
    | { kind: "builder"; data: Record<string, unknown> }
): ParsedDocument {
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
  // Only flag actual Markdown tables (header separator |---|) or multi-line TSV grids (3+ lines with 2+ tabs),
  // NEVER single-line pipe-separated headings or contact headers.
  const hasMarkdownTable = /(?:^|\n)\|[^\n]+\|\s*\n\|[\s:|-]+\|/.test(normalized);
  const tabGridLines = normalized.split("\n").filter((l) => (l.match(/\t/g) || []).length >= 2).length;
  const tablesDetected = hasMarkdownTable || tabGridLines >= 3;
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
