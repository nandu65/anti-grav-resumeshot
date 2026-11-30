import type { DateInterval } from "../types/canonical.ts";

const MONTHS: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

interface ParsedSingleDate {
  year: number | null;
  month: number | null;
  isPresent: boolean;
  precision: "month" | "year" | "present" | "unknown";
  normalized: string | null;
}

export function parseSingleDate(raw: string): ParsedSingleDate {
  const s = (raw || "").trim();
  if (!s) {
    return { year: null, month: null, isPresent: false, precision: "unknown", normalized: null };
  }

  if (/^(present|current|now|till\s*date|ongoing|to\s*date)$/i.test(s)) {
    return { year: null, month: null, isPresent: true, precision: "present", normalized: null };
  }

  // Month YYYY (e.g., Jan 2022, September 2023, Jan'22)
  const monYear = s.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*['’]?\s*(\d{2,4})\b/i);
  if (monYear) {
    const m = MONTHS[monYear[1].toLowerCase()] ?? null;
    let y = parseInt(monYear[2], 10);
    if (y < 100) y += y >= 70 ? 1900 : 2000;
    if (m && y >= 1950 && y <= 2050) {
      return {
        year: y,
        month: m,
        isPresent: false,
        precision: "month",
        normalized: `${y}-${String(m).padStart(2, "0")}`,
      };
    }
  }

  // YYYY-MM or MM/YYYY
  const isoMon = s.match(/\b((?:19|20)\d{2})[-/](\d{1,2})\b/);
  if (isoMon) {
    const y = parseInt(isoMon[1], 10);
    const m = parseInt(isoMon[2], 10);
    if (m >= 1 && m <= 12) {
      return {
        year: y,
        month: m,
        isPresent: false,
        precision: "month",
        normalized: `${y}-${String(m).padStart(2, "0")}`,
      };
    }
  }

  const slashMon = s.match(/\b(\d{1,2})[-/]((?:19|20)\d{2})\b/);
  if (slashMon) {
    const m = parseInt(slashMon[1], 10);
    const y = parseInt(slashMon[2], 10);
    if (m >= 1 && m <= 12) {
      return {
        year: y,
        month: m,
        isPresent: false,
        precision: "month",
        normalized: `${y}-${String(m).padStart(2, "0")}`,
      };
    }
  }

  // Year-only (do NOT invent missing month)
  const yearOnly = s.match(/\b((?:19|20)\d{2})\b/);
  if (yearOnly) {
    const y = parseInt(yearOnly[1], 10);
    return {
      year: y,
      month: null,
      isPresent: false,
      precision: "year",
      normalized: `${y}`,
    };
  }

  return { year: null, month: null, isPresent: false, precision: "unknown", normalized: null };
}

export function parseDateInterval(
  rawStart: string,
  rawEnd: string,
  referenceDate: Date = new Date()
): DateInterval {
  const start = parseSingleDate(rawStart);
  const end = parseSingleDate(rawEnd);

  let durationMonths: number | null = null;
  let confidence = 0.3;

  if (start.year !== null) {
    const startTotalMonths = start.year * 12 + ((start.month ?? 6) - 1); // mid-year estimate only for duration math when month missing
    let endTotalMonths: number | null = null;

    if (end.isPresent) {
      endTotalMonths = referenceDate.getFullYear() * 12 + referenceDate.getMonth();
    } else if (end.year !== null) {
      endTotalMonths = end.year * 12 + ((end.month ?? 6) - 1);
    }

    if (endTotalMonths !== null) {
      const diff = endTotalMonths - startTotalMonths + (start.precision === "month" && end.precision !== "year" ? 1 : 0);
      durationMonths = Math.max(1, diff);
      confidence =
        start.precision === "month" && (end.precision === "month" || end.precision === "present")
          ? 0.95
          : 0.65;
    }
  }

  return {
    rawStart: rawStart.trim(),
    rawEnd: rawEnd.trim(),
    normalizedStart: start.normalized,
    normalizedEnd: end.normalized,
    isCurrent: end.isPresent,
    startPrecision: start.precision === "present" ? "unknown" : start.precision,
    endPrecision: end.precision,
    durationMonths,
    confidence,
  };
}

export const DATE_RANGE_LINE_RE =
  /((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s*['’]?\s*\d{2,4}|\d{1,2}\/(?:19|20)\d{2}|(?:19|20)\d{2}-\d{1,2}|\b(?:19|20)\d{2}\b)\s*(?:[-–—]|to)\s*((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s*['’]?\s*\d{2,4}|\d{1,2}\/(?:19|20)\d{2}|(?:19|20)\d{2}-\d{1,2}|\b(?:19|20)\d{2}\b|Present|Current|Now|Ongoing|Till\s*Date)/i;

export function extractDateRangeFromLine(line: string): {
  cleanedLine: string;
  interval: DateInterval | null;
} {
  const m = line.match(DATE_RANGE_LINE_RE);
  if (!m) return { cleanedLine: line.trim(), interval: null };
  const interval = parseDateInterval(m[1], m[2]);
  const cleanedLine = line
    .replace(m[0], "")
    .replace(/^[,\s|·•—–-]+|[,\s|·•—–-]+$/g, "")
    .trim();
  return { cleanedLine, interval };
}
