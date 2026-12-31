// Groups the lines of an experience section into jobs. A job's title, company, place and
// dates may share one line or be spread over several, with the dates before or after them.

import { looksLikeRole, splitRoleLine } from "../../resumeLines.ts";
import type { DateInterval } from "../types/canonical.ts";
import { extractDateRangeFromLine, parseDateInterval } from "./dateParser.ts";

export interface JobLine { text: string; index: number; isBullet: boolean }

export interface JobGroup {
  /** Empty when the resume does not say it. */
  role: string;
  company: string;
  location: string;
  dates: DateInterval;
  rawHeader: string;
  lineIdx: number;
  lines: JobLine[];
}

const BULLET = /^[-•*▪●·◦‣–]\s+/;
const SEPARATOR = /\s[|@–—-]\s|\s*[|—]\s*/;
const SINGLE_DATE = /^\W*((?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?,?\s*['’]?\s*)?(?:19|20)\d{2}|\d{1,2}\/(?:19|20)\d{2})\W*$/i;
const DURATION = /[([]?\s*\b\d+\+?\s*(?:years?|yrs?|months?|mos?)\b\.?(?:[\s,&]*(?:and\s+)?\d+\s*(?:months?|mos?)\b\.?)?\s*[)\]]?/gi;
const COMPANY_SUFFIX = /^(inc|ltd|llc|llp|corp|pvt|co|plc)\.?$/i;
/** The line above stopped mid-sentence, so this line is the rest of it. */
const UNFINISHED = /(?:[,&]|\b(?:and|or|of|for|to|in|with|by|the|a|an|using|from|on|at|as|across|through|via))$/i;

const isBullet = (line: string) => BULLET.test(line);
const wordCount = (text: string) => text.split(/\s+/).filter(Boolean).length;

/** A sentence, as opposed to the name of a job, a company or a place. */
function isProse(text: string): boolean {
  const words = wordCount(text);
  if (words > 16) return true;
  if (/[a-z]{3,}[.;!?]$/.test(text) && words > 5) return true;
  if (/\s(?:the|with|using|by|from|to|across|into|that|which|a|an)\s/.test(text) && !SEPARATOR.test(text)) return true;
  return words > 3 && !text.includes(",") && !SEPARATOR.test(text) && /^[A-Z][a-z]+(?:ed|ing)\s/.test(text);
}

/** Company names such as "eBay" may start in lower case; the rest of a wrapped sentence usually does. */
const isHeading = (text: string) => Boolean(text) && !isProse(text) && (!/^[a-z]/.test(text) || /^[a-z]{1,2}[A-Z]/.test(text));

interface Heading { role: string; company: string; location: string }

function splitHeading(text: string): Heading {
  const parts = text
    .split(/\s*[|@–—]\s*|\s+-\s+|\s+at\s+/i)
    .map((p) => p.replace(/^[·,\-\s]+|[·,\-\s]+$/g, "").trim())
    .filter(Boolean);
  let role = parts[0] || text;
  let company = parts[1] || "";
  let location = parts.slice(2).join(", ");
  // "Product Analyst, Bluefin Retail, Pune": commas are the only separator.
  if (!company && text.includes(",")) {
    const line = splitRoleLine(text);
    return { role: line.role, company: line.org, location: line.location };
  }
  if (company && !looksLikeRole(role) && looksLikeRole(company)) [role, company] = [company, role];
  if (!location) ({ company, location } = splitPlace(company));
  return { role, company, location: location.replace(/[·,\s]+$/, "") };
}

/** "Kite Foods, Pune" is a company and its place; "Acme, Inc" is one name. */
function splitPlace(text: string): { company: string; location: string } {
  const comma = text.lastIndexOf(",");
  const tail = text.slice(comma + 1).trim();
  if (comma <= 0 || !tail || COMPANY_SUFFIX.test(tail)) return { company: text, location: "" };
  return { company: text.slice(0, comma).trim(), location: tail };
}

/** The text names both the job and the company, so it needs no second line. */
function isComplete(text: string): boolean {
  const { role, company } = splitHeading(text);
  return Boolean(role && company) && (looksLikeRole(role) || /[|@–—]|\s-\s/.test(text));
}

function readHeading(head: string[]): Heading {
  const [first = "", second = "", ...rest] = head;
  if (!first) return { role: "", company: "", location: "" };
  if (!second) return splitHeading(first);
  if (isComplete(first)) {
    const one = splitHeading(first);
    return { ...one, location: [one.location, second, ...rest].filter(Boolean).join(", ") };
  }
  const companyFirst = !looksLikeRole(first) && looksLikeRole(second);
  const [role, organisation] = companyFirst ? [second, first] : [first, second];
  const { company, location } = splitPlace(organisation);
  return { role, company, location: [location, ...rest].filter(Boolean).join(", ") };
}

interface DatedLine { text: string; interval: DateInterval }

export function readDates(line: string): DatedLine | null {
  if (isBullet(line)) return null;
  const single = line.match(SINGLE_DATE);
  if (single) return { text: "", interval: parseDateInterval("", single[1]) };
  const { cleanedLine, interval } = extractDateRangeFromLine(line);
  if (!interval) return null;
  const text = cleanedLine
    .replace(DURATION, " ")
    .replace(/\(\s*\)|\[\s*\]/g, " ")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s,|·•(–—-]+|[\s,|·•–—-]+$/g, "")
    .trim();
  return { text: /[\p{L}\p{N}]/u.test(text) ? text : "", interval };
}

interface OpenJob { head: string[]; interval: DateInterval | null; rawHeader: string; lineIdx: number; lines: JobLine[] }

export function groupJobs(lines: string[]): JobGroup[] {
  const dated = lines.map(readDates);
  const isPlain = (i: number) => i < lines.length && !isBullet(lines[i]) && !dated[i];
  const isDateOnly = (i: number) => Boolean(dated[i] && !dated[i]?.text);
  // The dates sit above the job title throughout the section.
  const datesFirst = isDateOnly(0);

  /** A line without dates that opens the next job, rather than carrying on the text above it. */
  const opensJob = (i: number): boolean => {
    const line = lines[i];
    if (!isHeading(line) || (i > 0 && UNFINISHED.test(lines[i - 1]))) return false;
    if (isComplete(line) && (SEPARATOR.test(line) || (looksLikeRole(line) && /\sat\s/i.test(line)))) return true;
    if (datesFirst) return false;
    const next = dated[i + 1];
    if (next) return !next.text || isComplete(line) || !isComplete(next.text);
    // Job and company on two lines, then the dates.
    if (!isPlain(i + 1) || !isHeading(lines[i + 1]) || isComplete(lines[i + 1])) return false;
    const [a, b] = [looksLikeRole(line), looksLikeRole(lines[i + 1])];
    if (isDateOnly(i + 2)) return a || b || !lines[i + 1].includes(",");
    // The same with the place on a third line.
    return a && !b && isPlain(i + 2) && isHeading(lines[i + 2]) && !isComplete(lines[i + 2]) && isDateOnly(i + 3);
  };

  const jobs: JobGroup[] = [];
  let job: OpenJob | null = null;

  const close = () => {
    if (!job) return;
    jobs.push({
      ...readHeading(job.head),
      dates: job.interval ?? parseDateInterval("", ""),
      rawHeader: job.rawHeader,
      lineIdx: job.lineIdx,
      lines: job.lines,
    });
    job = null;
  };
  const open = (i: number, head: string[], interval: DateInterval | null = null): OpenJob => {
    close();
    return (job = { head, interval, rawHeader: lines[i], lineIdx: i, lines: [] });
  };

  /** Whether a line below the job's first line still belongs to its heading. */
  const extendsHeading = (current: OpenJob, i: number): boolean => {
    const line = lines[i];
    const [first] = current.head;
    if (current.lines.length > 0) return false;
    if (!first) return isHeading(line) || wordCount(line) <= 3;
    if (current.head.length === 2) return !current.interval && isHeading(line) && isDateOnly(i + 1);
    if (current.head.length > 2 || (!isHeading(line) && wordCount(line) > 3)) return false;
    if (isComplete(first)) return !current.interval && isDateOnly(i + 1) && isHeading(line) && !isComplete(line);
    // "Barista, Blue Tokai": the title is unknown to us, but the company is already there.
    if (splitHeading(first).company && !looksLikeRole(line)) return false;
    if (looksLikeRole(first) && (isComplete(line) || (current.interval && looksLikeRole(line) && opensJob(i)))) return false;
    return true;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const current = job as OpenJob | null;

    if (isBullet(line)) {
      (current ?? open(i, [])).lines.push({ text: line, index: i, isBullet: true });
      continue;
    }

    const date = dated[i];
    if (!date) {
      if (!current) open(i, [line]);
      else if (extendsHeading(current, i)) {
        current.head.push(line);
        current.rawHeader += `\n${line}`;
      } else if (opensJob(i)) open(i, [line]);
      else current.lines.push({ text: line, index: i, isBullet: false });
      continue;
    }

    // A wrapped sentence that mentions a period, such as "sales from 2019 - 2021 by 5%".
    if (current && date.text && current.lines.length > 0 && !isHeading(date.text) && !looksLikeRole(date.text)) {
      current.lines.push({ text: line, index: i, isBullet: false });
      continue;
    }

    const waiting = current && !current.interval ? current : null;
    if (waiting && waiting.lines.length === 0 && waiting.head.length > 0) {
      const [first] = waiting.head;
      const headDone = waiting.head.length > 1 || isComplete(first);
      const isAnotherJob = Boolean(date.text) && (headDone
        ? looksLikeRole(date.text)
        : isComplete(date.text) && (SEPARATOR.test(date.text) || looksLikeRole(first)));
      if (!isAnotherJob) {
        if (date.text) waiting.head.push(date.text);
        waiting.interval = date.interval;
        waiting.rawHeader += `\n${line}`;
        continue;
      }
    } else if (waiting && !date.text && !(isPlain(i + 1) && isHeading(lines[i + 1]))) {
      // The dates come below the job's text.
      waiting.interval = date.interval;
      continue;
    }
    open(i, date.text ? [date.text] : [], date.interval);
  }
  close();
  return jobs;
}
