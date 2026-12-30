import { isEducationResult, looksLikeRole, splitEducationLine, splitProjectLine, splitRoleLine } from "@/lib/resumeLines";
import type { ParsedDocument } from "../parsing/textParser.ts";
import {
  CANONICAL_SCHEMA_VERSION,
  type AwardEntry,
  type CanonicalResume,
  type CertificationEntry,
  type ContactInfo,
  type CustomSection,
  type EducationEntry,
  type EducationLevel,
  type ExperienceEntry,
  type ExtractedStringFact,
  type LanguageEntry,
  type LicenseEntry,
  type OrganizationRoleEntry,
  type ProjectEntry,
  type PublicationEntry,
} from "../types/canonical.ts";
import { extractDateRangeFromLine, parseDateInterval } from "./dateParser.ts";
import { extractDynamicSkillsFromText } from "../skills/skillNormalizer.ts";

const SECTION_HEADINGS: { canonical: string; re: RegExp }[] = [
  { canonical: "summary", re: /^(?:professional\s+summary|executive\s+summary|executive\s+profile|profile\s+summary|career\s+summary|engineering\s+summary|research\s+interests?\s*(?:&|and)\s*profile|summary|profile|career\s+objective|objective|about\s+me)$/i },
  { canonical: "experience", re: /^(?:work\s+experience(?:\s*(?:&|and|\/)\s*(?:internships?|projects?))?|professional\s+experience(?:\s*(?:&|and|\/)\s*internships?)?|professional\s*(?:&|and)\s*deal\s+experience|engineering\s+experience|academic\s+appointments?\s*(?:&|and)\s*research\s+experience|summer\s+internships?\s*(?:&|and|\/)\s*work\s+experience|internships?\s*(?:&|and|\/)\s*(?:work\s+experience|training)|experience|employment(?:\s+history)?|career\s+history|work\s+history)$/i },
  { canonical: "internships", re: /^(?:internships?|internship\s+experience|summer\s+internships?|industrial\s+training|articleship|practical\s+training)$/i },
  { canonical: "education", re: /^(?:education|educational\s+qualifications?|academic\s+background|academic\s+qualifications?|educational\s+background|qualifications?)$/i },
  { canonical: "skills", re: /^(?:skills|technical\s+(?:&|and)\s+core\s+skills|technical\s+skills(?:\s*[&/]\s*(?:core\s+competencies|certifications))?|methodologies\s*(?:&|and)\s*technical\s+skills|core\s+competencies(?:\s*(?:&|and)\s*tools)?|skills\s*(?:and|&)\s*(?:competencies|additional|tools)|competencies|key\s+skills|technologies|technical\s+stack|tech\s+stack)$/i },
  { canonical: "projects", re: /^(?:projects|academic\s+projects(?:\s*(?:&|and)\s*case\s+competitions)?|selected\s+transactions?\s*(?:&|and)\s*projects|systems\s*(?:&|and)\s*open-?source\s+projects|research\s+projects\s*(?:&|and)\s*grants|personal\s+projects|key\s+projects|selected\s+projects|portfolio)$/i },
  { canonical: "certifications", re: /^(?:certifications?(?:\s*[&/]\s*(?:training|awards?))?|certificates?|licenses?\s*&\s*certifications?|professional\s+certifications?|fellowships?,?\s*awards?\s*(?:&|and)\s*memberships?)$/i },
  { canonical: "licenses", re: /^(?:professional\s+licenses?|licenses?|registrations?)$/i },
  { canonical: "achievements", re: /^(?:achievements?(?:\s*[&/]\s*awards?)?|awards?\s*[&/]\s*accomplishments?|key\s+achievements?|accomplishments?)$/i },
  { canonical: "leadership", re: /^(?:leadership(?:\s*(?:and|&)\s*(?:activities|contributions|extracurriculars?))?|leadership\s+experience|engineering\s+leadership|teaching\s*(?:&|and)\s*academic\s+service|co-?curricular(?:\s+activities)?|extra-?curricular(?:\s+activities)?|extracurricular(?:\s+activities)?|positions?\s+of\s+responsibility)$/i },
  { canonical: "volunteering", re: /^(?:volunteering|volunteer\s+experience|community\s+service|social\s+initiatives?)$/i },
  { canonical: "languages", re: /^(?:languages?)$/i },
  { canonical: "publications", re: /^(?:publications?|research\s+publications?|papers?)$/i },
  { canonical: "awards", re: /^(?:awards?|honors?\s*&\s*awards?|honours?)$/i },
];

const COMPACT_HEADING_ALIASES: Array<{ compact: string; canonical: string }> = [
  { compact: "education", canonical: "education" },
  { compact: "educationalqualification", canonical: "education" },
  { compact: "educationalqualifications", canonical: "education" },
  { compact: "academicqualifications", canonical: "education" },
  { compact: "projects", canonical: "projects" },
  { compact: "academicprojects", canonical: "projects" },
  { compact: "internship", canonical: "internships" },
  { compact: "internships", canonical: "internships" },
  { compact: "workexperience", canonical: "experience" },
  { compact: "workexperience&internships", canonical: "experience" },
  { compact: "summerinternships&workexperience", canonical: "experience" },
  { compact: "professionalexperience&internships", canonical: "experience" },
  { compact: "workexperienceandprojects", canonical: "experience" },
  { compact: "internshipexperience", canonical: "internships" },
  { compact: "industrialtraining", canonical: "internships" },
  { compact: "articleship", canonical: "internships" },
  { compact: "practicaltraining", canonical: "internships" },
  { compact: "professionalexperience", canonical: "experience" },
  { compact: "professionalsummary", canonical: "summary" },
  { compact: "profilesummary", canonical: "summary" },
  { compact: "skills", canonical: "skills" },
  { compact: "skillsandcompetencies", canonical: "skills" },
  { compact: "technicalskills", canonical: "skills" },
  { compact: "certifications", canonical: "certifications" },
  { compact: "certifications&training", canonical: "certifications" },
  { compact: "achievements", canonical: "achievements" },
  { compact: "achievements&awards", canonical: "achievements" },
  { compact: "positionsofresponsibility", canonical: "leadership" },
];

const INTERNSHIP_RE = /\b(intern|internship|trainee|apprentice|co-op|summer\s+analyst|winter\s+analyst)\b/i;
const SOFT_SKILL_HINTS = new Set([
  "leadership", "communication", "teamwork", "collaboration", "problem solving", "problem-solving",
  "critical thinking", "time management", "adaptability", "stakeholder management",
  "negotiation", "mentoring", "coaching", "presentation", "analytical thinking",
  "conflict resolution", "decision making", "decision-making", "attention to detail",
]);

function makeFact(
  value: string,
  originalText: string,
  sourceSection: string,
  confidence = 0.9,
  isInferred = false,
  lineStart?: number
): ExtractedStringFact {
  return {
    value: value.trim(),
    originalText: originalText.trim(),
    normalizedValue: value.trim().toLowerCase(),
    sourceSection,
    sourceLocation: lineStart !== undefined ? { lineStart } : undefined,
    confidence,
    isInferred,
  };
}

function classifyEducationLevel(degreeText: string): EducationLevel {
  const d = degreeText.toLowerCase();
  if (/\b(?:ca\s+intermediate|ca\s+foundation|cma\s+inter|cs\s+executive)\b/.test(d)) return "other";
  if (/\b(ph\.?d|doctorate|doctor\s+of\s+philosophy|d\.phil|ed\.d|m\.d\.?)\b/.test(d)) return "doctorate";
  if (/\b(cpa|cfa|chartered\s+accountant|\bca\s+final\b|\bca\b|acca|frm|actuary|bar\s+exam)\b/.test(d)) return "professional_charter";
  if (/\b(m\.?tech|m\.?s\.?|m\.?sc|mba|m\.?com|m\.?a\.?|master|masters|post\s*graduate|pgdm|mca)\b/.test(d)) return "masters";
  if (/\b(b\.?tech|b\.?e\.?|b\.?s\.?|b\.?sc|b\.?com|b\.?a\.?|ll\.?b\.?|bachelor|bachelors|undergraduate|bba|bca)\b/.test(d)) return "bachelors";
  if (/\b(associate|a\.?a\.?|a\.?s\.?)\b/.test(d)) return "associate";
  if (/\b(diploma|polytechnic)\b/.test(d)) return "diploma";
  if (/\b(bootcamp|nanodegree|specialization)\b/.test(d)) return "bootcamp_certificate";
  if (/\b(high\s+school|secondary|class\s*x(?:ii)?|12th|10th|sslc|ssc|hsc|puc|cbse|icse|ged)\b/.test(d)) return "high_school";
  return "other";
}

function extractContact(lines: string[], rawText: string): ContactInfo {
  const emailMatch = rawText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const phoneMatch = rawText.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?[\s.-]?)\d{3,5}[\s.-]?\d{3,5}/);
  const linkedinMatch = rawText.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[A-Za-z0-9_-]+/i);
  const githubMatch = rawText.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[A-Za-z0-9_-]+/i);
  const portfolioMatch = rawText.match(/https?:\/\/(?!(?:www\.)?(?:linkedin|github)\.com)[A-Za-z0-9.-]+\.[A-Za-z]{2,}(?:\/\S*)?/i);

  const headerLines = lines.slice(0, 6).filter((l) => l.trim().length > 0);
  let nameFact: ExtractedStringFact | null = null;
  let headlineFact: ExtractedStringFact | null = null;
  let locationFact: ExtractedStringFact | null = null;

  for (let i = 0; i < headerLines.length; i++) {
    const rawLine = headerLines[i].trim();
    const segments = rawLine.split(/\s*[|•·]\s*/).map((s) => s.trim()).filter(Boolean);
    for (const seg of segments) {
      if (
        !nameFact &&
        !/@/.test(seg) &&
        !/\d{4,}/.test(seg) &&
        !/https?:\/\//i.test(seg) &&
        !/^(summary|experience|education|skills|resume|curriculum vitae|cv)$/i.test(seg) &&
        seg.split(/\s+/).length >= 1 &&
        seg.split(/\s+/).length <= 5
      ) {
        nameFact = makeFact(seg, rawLine, "header", 0.9, false, i);
        continue;
      }
      if (
        nameFact &&
        !headlineFact &&
        i <= 2 &&
        !/[|@]/.test(seg) &&
        !/\d{4,}/.test(seg) &&
        !/https?:\/\//i.test(seg) &&
        !/^(summary|experience|education|skills)$/i.test(seg) &&
        seg.length <= 90 &&
        !/^[A-Za-z\s]+,\s*[A-Za-z\s]+$/.test(seg)
      ) {
        headlineFact = makeFact(seg, rawLine, "header", 0.75, false, i);
      }
    }
  }

  const locMatch = rawText.slice(0, 600).match(/\b([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?,\s*(?:[A-Z]{2}|India|USA|UK|Canada|Germany|Singapore|Remote))\b/);
  if (locMatch) {
    locationFact = makeFact(locMatch[1], locMatch[0], "header", 0.8, false, 0);
  }

  const links: ContactInfo["links"] = [];
  if (linkedinMatch) links.push({ label: "LinkedIn", url: linkedinMatch[0], sourceSection: "header", confidence: 0.95 });
  if (githubMatch) links.push({ label: "GitHub", url: githubMatch[0], sourceSection: "header", confidence: 0.95 });
  if (portfolioMatch) links.push({ label: "Portfolio", url: portfolioMatch[0], sourceSection: "header", confidence: 0.8 });

  return {
    name: nameFact,
    headline: headlineFact,
    email: emailMatch ? makeFact(emailMatch[0], emailMatch[0], "header", 0.98, false, 0) : null,
    phone: phoneMatch ? makeFact(phoneMatch[0].trim(), phoneMatch[0], "header", 0.9, false, 0) : null,
    location: locationFact,
    linkedin: linkedinMatch ? makeFact(linkedinMatch[0], linkedinMatch[0], "header", 0.95, false, 0) : null,
    github: githubMatch ? makeFact(githubMatch[0], githubMatch[0], "header", 0.95, false, 0) : null,
    portfolio: portfolioMatch ? makeFact(portfolioMatch[0], portfolioMatch[0], "header", 0.8, false, 0) : null,
    links,
  };
}

function splitBulletsAndLines(sectionLines: string[]): string[] {
  return sectionLines.map((l) => l.trim()).filter(Boolean);
}

function isBulletLine(line: string): boolean {
  return /^[-•*▪●·◦‣–]\s+/.test(line);
}

function stripBulletPrefix(line: string): string {
  return line.replace(/^[-•*▪●·◦‣–\s]+/, "").trim();
}

function parseExperienceBlock(
  lines: string[],
  sectionName: string,
  forceInternship = false
): { work: ExperienceEntry[]; internships: ExperienceEntry[] } {
  const work: ExperienceEntry[] = [];
  const internships: ExperienceEntry[] = [];

  let current: {
    role: string;
    company: string;
    location: string;
    rawHeader: string;
    start: string;
    end: string;
    bullets: ExtractedStringFact[];
    lineIdx: number;
  } | null = null;

  const flush = () => {
    if (!current) return;
    const isIntern = forceInternship || INTERNSHIP_RE.test(current.role) || INTERNSHIP_RE.test(current.company);
    const interval = parseDateInterval(current.start, current.end);
    const entry: ExperienceEntry = {
      id: `${sectionName}_${work.length + internships.length + 1}`,
      company: makeFact(current.company || "Unspecified Company", current.rawHeader, sectionName, current.company ? 0.85 : 0.4, !current.company, current.lineIdx),
      role: makeFact(current.role || "Unspecified Role", current.rawHeader, sectionName, current.role ? 0.85 : 0.4, !current.role, current.lineIdx),
      location: current.location,
      dates: interval,
      employmentType: isIntern ? "internship" : "full-time",
      bullets: current.bullets,
      extractedSkills: [],
      confidence: current.company && current.role ? 0.88 : 0.65,
    };
    if (isIntern) internships.push(entry);
    else work.push(entry);
    current = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (isBulletLine(line)) {
      if (!current) {
        current = {
          role: "Professional",
          company: "",
          location: "",
          rawHeader: line,
          start: "",
          end: "",
          bullets: [],
          lineIdx: i,
        };
      }
      const clean = stripBulletPrefix(line);
      if (clean) {
        current.bullets.push(makeFact(clean, line, sectionName, 0.92, false, i));
      }
      continue;
    }

    const { cleanedLine, interval } = extractDateRangeFromLine(line);
    const hasPipeOrAt = /\s[|@–—-]\s|\bat\b/i.test(cleanedLine);

    if (interval || hasPipeOrAt || !current) {
      if (current && (interval || current.bullets.length > 0)) {
        flush();
      }
      if (!current) {
        const parts = cleanedLine
          .split(/\s*[|@–—]\s*|\s+-\s+|\s+at\s+/i)
          .map((p) => p.replace(/^[·,\-\s]+|[·,\-\s]+$/g, "").trim())
          .filter(Boolean);
        let rolePart = parts[0] || cleanedLine;
        let companyPart = parts[1] || "";
        let locationPart = parts[2] || "";
        // "Product Analyst, Bluefin Retail, Pune": commas are the only separator.
        if (!companyPart && cleanedLine.includes(",")) {
          const line = splitRoleLine(cleanedLine);
          rolePart = line.role;
          companyPart = line.org;
          locationPart = line.location;
        } else if (companyPart && !looksLikeRole(rolePart) && looksLikeRole(companyPart)) {
          [rolePart, companyPart] = [companyPart, rolePart];
        }

        // Handle "Company, Location" when no separate 3rd column exists
        if (!locationPart && companyPart.includes(",")) {
          const commaIdx = companyPart.lastIndexOf(",");
          const tail = companyPart.slice(commaIdx + 1).trim();
          if (tail && !/^(inc|ltd|llc|llp|corp|pvt|co|plc)\.?$/i.test(tail)) {
            companyPart = companyPart.slice(0, commaIdx).trim();
            locationPart = tail;
          }
        }
        // Clean trailing middle-dot from location if date extraction left "Mumbai ·"
        locationPart = locationPart.replace(/[·,\s]+$/, "").trim();

        current = {
          role: rolePart,
          company: companyPart,
          location: locationPart,
          rawHeader: line,
          start: interval?.rawStart || "",
          end: interval?.rawEnd || "",
          bullets: [],
          lineIdx: i,
        };
      } else if (!current.company && cleanedLine) {
        current.company = cleanedLine;
      }
    } else if (current.bullets.length === 0 && !current.company) {
      current.company = cleanedLine;
    } else {
      current.bullets.push(makeFact(line, line, sectionName, 0.75, false, i));
    }
  }
  flush();

  return { work, internships };
}

function parseSkillsLines(lines: string[], sectionName: string): {
  technical: ExtractedStringFact[];
  functional: ExtractedStringFact[];
  soft: ExtractedStringFact[];
} {
  const technical: ExtractedStringFact[] = [];
  const functional: ExtractedStringFact[] = [];
  const soft: ExtractedStringFact[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = stripBulletPrefix(lines[i]);
    const colonIdx = line.indexOf(":");
    let categoryHint = "";
    let listPart = line;
    if (colonIdx > 0 && colonIdx < 35) {
      categoryHint = line.slice(0, colonIdx).toLowerCase();
      listPart = line.slice(colonIdx + 1);
    }

    const items = listPart
      .split(/[,;|•]/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && s.length <= 60);

    for (const item of items) {
      const lower = item.toLowerCase();
      const fact = makeFact(item, line, sectionName, 0.92, false, i);
      if (categoryHint.includes("soft") || categoryHint.includes("interpersonal") || SOFT_SKILL_HINTS.has(lower)) {
        soft.push(fact);
      } else if (categoryHint.includes("functional") || categoryHint.includes("domain") || categoryHint.includes("business")) {
        functional.push(fact);
      } else {
        technical.push(fact);
      }
    }
  }

  return { technical, functional, soft };
}

export function extractCanonicalResume(doc: ParsedDocument): CanonicalResume {
  if (doc.isBuilderData && doc.builderData) {
    return extractFromBuilderData(doc);
  }

  const rawText = doc.rawText || "";
  const lines = rawText.split("\n");

  const detectedSections: CanonicalResume["detectedSections"] = [];
  const sectionBlocks: { canonical: string; rawHeading: string; startLine: number; lines: string[] }[] = [];

  let activeBlock: { canonical: string; rawHeading: string; startLine: number; lines: string[] } | null = null;

  for (let i = 0; i < lines.length; i++) {
    let trimmed = lines[i].trim().replace(/[:\-_]+$/, "").trim();
    if (!trimmed) continue;

    // Collapse spaced-out PDF headings like "E D U C A T I O N" or "P R O J E C T S"
    const wsTokens = trimmed.split(/\s+/);
    if (wsTokens.length >= 4) {
      const avgLen = wsTokens.reduce((s, t) => s + t.length, 0) / wsTokens.length;
      if (avgLen <= 1.85) {
        trimmed = trimmed
          .replace(/ {2,}/g, " |SPACE| ")
          .replace(/(?<=\b[A-Za-z])\s+(?=[A-Za-z]\b)/g, "")
          .replace(/\s*\|SPACE\|\s*/g, " ")
          .trim();
      }
    }

    let matchedCanonical: string | null = null;
    if (trimmed.length <= 60 && !isBulletLine(lines[i])) {
      for (const pat of SECTION_HEADINGS) {
        if (pat.re.test(trimmed)) {
          matchedCanonical = pat.canonical;
          break;
        }
      }
      // Compact-alias fallback for partially spaced PDF headings like "ed uca t ion" or "p ro jec ts"
      if (!matchedCanonical) {
        const compact = trimmed.toLowerCase().replace(/[^a-z&]/g, "");
        const alias = COMPACT_HEADING_ALIASES.find((a) => a.compact === compact);
        if (alias) matchedCanonical = alias.canonical;
      }
      // All-caps heading fallback
      if (!matchedCanonical && /^[A-Z][A-Z\s&/]{2,35}$/.test(trimmed) && trimmed.split(/\s+/).length <= 5) {
        matchedCanonical = `custom:${trimmed.toLowerCase()}`;
      }
    }

    if (matchedCanonical) {
      if (activeBlock) {
        detectedSections.push({
          rawHeading: activeBlock.rawHeading,
          canonicalSection: activeBlock.canonical,
          lineStart: activeBlock.startLine,
          lineEnd: i - 1,
          confidence: activeBlock.canonical.startsWith("custom:") ? 0.7 : 0.95,
        });
        sectionBlocks.push(activeBlock);
      }
      activeBlock = {
        canonical: matchedCanonical,
        rawHeading: trimmed,
        startLine: i,
        lines: [],
      };
    } else if (activeBlock) {
      activeBlock.lines.push(lines[i]);
    }
  }

  if (activeBlock) {
    detectedSections.push({
      rawHeading: activeBlock.rawHeading,
      canonicalSection: activeBlock.canonical,
      lineStart: activeBlock.startLine,
      lineEnd: lines.length - 1,
      confidence: activeBlock.canonical.startsWith("custom:") ? 0.7 : 0.95,
    });
    sectionBlocks.push(activeBlock);
  }

  const contact = extractContact(lines, rawText);
  let summary: ExtractedStringFact | null = null;
  const workExperience: ExperienceEntry[] = [];
  const internshipExperience: ExperienceEntry[] = [];
  const education: EducationEntry[] = [];
  const technicalSkills: ExtractedStringFact[] = [];
  const functionalSkills: ExtractedStringFact[] = [];
  const softSkills: ExtractedStringFact[] = [];
  const projects: ProjectEntry[] = [];
  const certifications: CertificationEntry[] = [];
  const professionalLicenses: LicenseEntry[] = [];
  const achievements: ExtractedStringFact[] = [];
  const leadership: OrganizationRoleEntry[] = [];
  const volunteering: OrganizationRoleEntry[] = [];
  const languages: LanguageEntry[] = [];
  const publications: PublicationEntry[] = [];
  const awards: AwardEntry[] = [];
  const customSections: CustomSection[] = [];

  for (const block of sectionBlocks) {
    const cleanLines = splitBulletsAndLines(block.lines);
    if (block.canonical === "summary") {
      const joined = cleanLines.map(stripBulletPrefix).join(" ");
      if (joined) summary = makeFact(joined, block.lines.join("\n"), "summary", 0.92, false, block.startLine);
    } else if (block.canonical === "experience" || block.canonical === "internships") {
      const parsed = parseExperienceBlock(cleanLines, block.canonical, block.canonical === "internships");
      workExperience.push(...parsed.work);
      internshipExperience.push(...parsed.internships);
    } else if (block.canonical === "education") {
      const EDU_TABLE_HEADER_RE =
        /^(?:qualification|degree|course|examination|program)(?:\s*\/\s*(?:degree|course|qualification))?\s*(?:[|/,\s\t]+|$)(?:.*?\b(?:institution|college|school|university|board|year|score|status|cgpa|percentage|marks)\b)?/i;
      const EDU_STANDALONE_COL_HEADER_RE =
        /^(?:qualification\s*(?:\/\s*degree)?|institution\s*(?:\/\s*university\s*(?:\/\s*board)?)?|university\s*\/\s*board|year|academic\s+year|score\s*(?:\/\s*status)?|cgpa\s*\/\s*%|marks\s*\/?\s*percentage)$/i;
      const DEGREE_START_RE =
        /\b(?:mba|pgdm|m\.?tech|m\.?sc|m\.?com|m\.?a\.?|b\.?tech|b\.?e\.?|b\.?com|b\.?sc|b\.?a\.?|bba|bca|mca|ll\.?b\.?|ph\.?d|bachelor|master|diploma|class\s*x(?:ii)?|12th|10th|sslc|ssc|hsc|puc|ca\s+(?:foundation|intermediate|final)|cma|cs|chartered\s+accountant)\b/i;

      for (let i = 0; i < cleanLines.length; i++) {
        const line = stripBulletPrefix(cleanLines[i]);
        if (!line || EDU_TABLE_HEADER_RE.test(line) || EDU_STANDALONE_COL_HEADER_RE.test(line)) continue;

        const { cleanedLine, interval } = extractDateRangeFromLine(line);
        const parts = cleanedLine
          .split(/\s*[|–—]\s*/)
          .map((p) => p.replace(/^[·,\-\s]+|[·,\-\s]+$/g, "").trim())
          .filter(Boolean);
        const gpaMatch =
          line.match(/\b(\d+(?:\.\d+)?\s*(?:\/\s*\d+(?:\.\d+)?)?\s*(?:GPA|CGPA|CPI))\b/i) ||
          line.match(/\b(?:GPA|CGPA|CPI)\s*[:-]?\s*(\d+(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)?)/i) ||
          line.match(/\b(\d{2,3}(?:\.\d+)?\s*%)/);
        const hasDegreeSignal = DEGREE_START_RE.test(line);
        const lastEdu = education[education.length - 1];

        // The school came first and this line is its degree.
        const read = splitEducationLine(cleanedLine);
        if (lastEdu && !lastEdu.degree.value && read.degree && !read.school) {
          lastEdu.degree = makeFact(read.degree, line, "education", 0.88, false, i);
          lastEdu.normalizedLevel = classifyEducationLevel(read.degree);
          if (interval && !lastEdu.dates.rawStart && !lastEdu.dates.rawEnd) lastEdu.dates = interval;
          if (gpaMatch && !lastEdu.gpa) lastEdu.gpa = gpaMatch[1].trim();
          continue;
        }
        const nextLine = stripBulletPrefix(cleanLines[i + 1] || "");
        const startsNextSchool = Boolean(lastEdu && lastEdu.degree.value && lastEdu.institution.value !== "Institution")
          && Boolean(read.school) && !read.degree && !isEducationResult(line) && DEGREE_START_RE.test(nextLine) && !splitEducationLine(nextLine).school;

        // Group continuation lines (board, institution, CGPA, pursuing, year) onto active entry
        if (lastEdu && !hasDegreeSignal && !startsNextSchool && !isBulletLine(cleanLines[i])) {
          if (gpaMatch && !lastEdu.gpa) lastEdu.gpa = gpaMatch[1].trim();
          if (interval && !lastEdu.dates.rawStart && !lastEdu.dates.rawEnd) {
            lastEdu.dates = interval;
          }
          if (
            lastEdu.institution.value === "Institution" &&
            /\b(?:university|college|institute|school|board|cbse|icse|academy)\b/i.test(cleanedLine)
          ) {
            lastEdu.institution = makeFact(cleanedLine, line, "education", 0.82, false, i);
          } else {
            lastEdu.details = lastEdu.details ? `${lastEdu.details} · ${line}` : line;
          }
          continue;
        }

        const byComma = parts.length <= 1 && Boolean(read.school);
        const degreeStr = byComma ? read.degree : parts[0] || cleanedLine;
        const candidateInst = byComma ? read.school : parts[1] || "";
        const instIsScoreOrStatus =
          !candidateInst ||
          /^(?:pursuing|completed|ongoing|\d+(?:\.\d+)?\s*(?:%|cgpa|gpa|cpi))$/i.test(candidateInst);
        const instStr = instIsScoreOrStatus ? "" : candidateInst;
        const scorePart =
          (gpaMatch ? gpaMatch[1].trim() : "") ||
          parts.find((p) => /\b(?:cgpa|gpa|cpi)\b|%/i.test(p)) ||
          "";
        const statusPart = /\b(pursuing|ongoing|expected)\b/i.test(line) ? "Pursuing" : "";
        const cleanDetails = [scorePart, statusPart].filter(Boolean).join(" · ");

        education.push({
          id: `edu_${education.length + 1}`,
          institution: makeFact(instStr || "Institution", line, "education", instStr ? 0.85 : 0.5, !instStr, i),
          degree: makeFact(degreeStr, line, "education", 0.88, false, i),
          normalizedLevel: classifyEducationLevel(degreeStr),
          fieldOfStudy: "",
          location: byComma ? read.location : "",
          dates: interval || parseDateInterval("", ""),
          gpa: scorePart || undefined,
          details: cleanDetails || "",
          confidence: 0.85,
        });
      }
    } else if (block.canonical === "skills") {
      const parsed = parseSkillsLines(cleanLines, "skills");
      technicalSkills.push(...parsed.technical);
      functionalSkills.push(...parsed.functional);
      softSkills.push(...parsed.soft);
    } else if (block.canonical === "projects") {
      let currentProj: ProjectEntry | null = null;
      for (let i = 0; i < cleanLines.length; i++) {
        const line = cleanLines[i];
        if (isBulletLine(line) && currentProj) {
          currentProj.bullets.push(makeFact(stripBulletPrefix(line), line, "projects", 0.9, false, i));
        } else {
          if (currentProj) projects.push(currentProj);
          // A year at the end is a date, not part of the name.
          const heading = extractDateRangeFromLine(line).cleanedLine.replace(/[\s,(|–—-]*\b(?:[A-Z][a-z]{2,8}\.?\s+)?(?:19|20)\d{2}\)?\s*$/, "").trim() || line;
          const { name: projName, tech: rawTech } = splitProjectLine(heading);
          const techStack = rawTech ? rawTech.split(/[,/]+/).map((t) => t.trim()).filter(Boolean) : [];
          const isAcademic = /\b(university|college|course|capstone|thesis|academic|semester)\b/i.test(line);
          currentProj = {
            id: `proj_${projects.length + 1}`,
            name: makeFact(projName, line, "projects", 0.85, false, i),
            techStack,
            isAcademic,
            bullets: [],
            confidence: 0.85,
          };
        }
      }
      if (currentProj) projects.push(currentProj);
    } else if (block.canonical === "certifications") {
      for (let i = 0; i < cleanLines.length; i++) {
        const c = stripBulletPrefix(cleanLines[i]);
        certifications.push({
          id: `cert_${certifications.length + 1}`,
          name: makeFact(c, cleanLines[i], "certifications", 0.9, false, i),
          confidence: 0.9,
        });
      }
    } else if (block.canonical === "licenses") {
      for (let i = 0; i < cleanLines.length; i++) {
        const l = stripBulletPrefix(cleanLines[i]);
        professionalLicenses.push({
          id: `lic_${professionalLicenses.length + 1}`,
          name: makeFact(l, cleanLines[i], "licenses", 0.9, false, i),
          status: "unspecified",
          confidence: 0.9,
        });
      }
    } else if (block.canonical === "achievements") {
      for (let i = 0; i < cleanLines.length; i++) {
        achievements.push(makeFact(stripBulletPrefix(cleanLines[i]), cleanLines[i], "achievements", 0.9, false, i));
      }
    } else if (block.canonical === "leadership") {
      for (let i = 0; i < cleanLines.length; i++) {
        const l = stripBulletPrefix(cleanLines[i]);
        const { cleanedLine, interval } = extractDateRangeFromLine(l);
        const parts = cleanedLine.split(/\s*[|—–]\s*/).map((p) => p.trim()).filter(Boolean);
        const roleStr = parts.length >= 2 ? parts[0] : "";
        const orgStr = parts.length >= 2 ? parts.slice(1).join(" — ") : cleanedLine;
        leadership.push({
          id: `lead_${leadership.length + 1}`,
          organization: makeFact(orgStr, cleanLines[i], "leadership", 0.8, false, i),
          role: makeFact(roleStr, cleanLines[i], "leadership", roleStr ? 0.8 : 0.4, !roleStr, i),
          location: "",
          dates: interval || parseDateInterval("", ""),
          bullets: [],
          confidence: 0.8,
        });
      }
    } else if (block.canonical === "volunteering") {
      for (let i = 0; i < cleanLines.length; i++) {
        const l = stripBulletPrefix(cleanLines[i]);
        volunteering.push({
          id: `vol_${volunteering.length + 1}`,
          organization: makeFact(l, cleanLines[i], "volunteering", 0.8, false, i),
          role: makeFact("Volunteer", cleanLines[i], "volunteering", 0.7, true, i),
          location: "",
          dates: parseDateInterval("", ""),
          bullets: [],
          confidence: 0.8,
        });
      }
    } else if (block.canonical === "languages") {
      for (let i = 0; i < cleanLines.length; i++) {
        const items = stripBulletPrefix(cleanLines[i]).split(/[,;]/).map((s) => s.trim()).filter(Boolean);
        for (const item of items) {
          languages.push({ language: makeFact(item, cleanLines[i], "languages", 0.9, false, i) });
        }
      }
    } else if (block.canonical === "publications") {
      for (let i = 0; i < cleanLines.length; i++) {
        publications.push({
          id: `pub_${publications.length + 1}`,
          title: makeFact(stripBulletPrefix(cleanLines[i]), cleanLines[i], "publications", 0.88, false, i),
        });
      }
    } else if (block.canonical === "awards") {
      for (let i = 0; i < cleanLines.length; i++) {
        awards.push({
          id: `award_${awards.length + 1}`,
          title: makeFact(stripBulletPrefix(cleanLines[i]), cleanLines[i], "awards", 0.88, false, i),
        });
      }
    } else if (block.canonical.startsWith("custom:")) {
      customSections.push({
        heading: block.rawHeading,
        normalizedHeading: block.rawHeading.toLowerCase(),
        items: cleanLines.map((l, i) => makeFact(stripBulletPrefix(l), l, block.rawHeading, 0.85, false, i)),
      });
    }
  }

  // Paragraph-style / headingless resume fallback extraction
  if (workExperience.length === 0 && internshipExperience.length === 0) {
    const sentences = rawText
      .split(/(?<=[.!?])\s+|\r?\n+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 3);

    const roleCompanyRe =
      /^(?:[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}\.\s+)?([A-Z][A-Za-z0-9/&,\s-]{2,45}?)\s+(?:at|@|\|)\s+([A-Z][A-Za-z0-9&.,\s-]{1,45}?)(?:\s*\(([^)]+)\))?(?:[.,]|$)/;
    let activeEntry: ExperienceEntry | null = null;

    for (let i = 0; i < sentences.length; i++) {
      const s = sentences[i];
      const { cleanedLine, interval } = extractDateRangeFromLine(s);
      const rc = s.match(roleCompanyRe) || cleanedLine.match(roleCompanyRe);
      if (rc) {
        if (activeEntry) {
          if (activeEntry.employmentType === "internship") internshipExperience.push(activeEntry);
          else workExperience.push(activeEntry);
        }
        const roleStr = rc[1].trim();
        const compStr = rc[2].trim();
        const parenDates = rc[3] ? extractDateRangeFromLine(rc[3]).interval : null;
        const finalInterval = interval || parenDates || parseDateInterval("", "");
        const isIntern = INTERNSHIP_RE.test(roleStr) || INTERNSHIP_RE.test(compStr);
        activeEntry = {
          id: `para_exp_${workExperience.length + internshipExperience.length + 1}`,
          company: makeFact(compStr, s, "paragraph_fallback", 0.82, false, i),
          role: makeFact(roleStr, s, "paragraph_fallback", 0.82, false, i),
          location: "",
          dates: finalInterval,
          employmentType: isIntern ? "internship" : "full-time",
          bullets: [],
          extractedSkills: [],
          confidence: 0.82,
        };
      } else if (
        activeEntry &&
        !/^(?:[A-Z][a-z]+\s+[A-Z][a-z]+|[A-Z0-9._%+-]+@)/.test(s) &&
        s.split(/\s+/).length >= 4
      ) {
        activeEntry.bullets.push(makeFact(s.replace(/\.$/, ""), s, "paragraph_fallback", 0.85, false, i));
      } else if (
        !activeEntry &&
        /^(?:owned|managed|built|developed|led|prepared|analyzed|analysed|designed|implemented|supported|performed|created|delivered)\b/i.test(s)
      ) {
        activeEntry = {
          id: `para_exp_${workExperience.length + internshipExperience.length + 1}`,
          company: makeFact("Previous Employer", s, "paragraph_fallback", 0.45, true, i),
          role: makeFact("Professional", s, "paragraph_fallback", 0.45, true, i),
          location: "",
          dates: parseDateInterval("", ""),
          employmentType: "full-time",
          bullets: [makeFact(s.replace(/\.$/, ""), s, "paragraph_fallback", 0.82, false, i)],
          extractedSkills: [],
          confidence: 0.65,
        };
      }
    }
    if (activeEntry) {
      if (activeEntry.employmentType === "internship") internshipExperience.push(activeEntry);
      else workExperience.push(activeEntry);
    }
  }

  // Extract explicit skills from raw text if no dedicated Skills section was parsed
  if (technicalSkills.length === 0 && functionalSkills.length === 0) {
    const dynamicSkills = extractDynamicSkillsFromText(rawText);
    for (const sk of dynamicSkills) {
      if (!sk) continue;
      const fact = makeFact(sk, sk, "raw_text_skills", 0.82, false);
      if (SOFT_SKILL_HINTS.has(sk.toLowerCase())) softSkills.push(fact);
      else technicalSkills.push(fact);
    }
  }

  if (!summary && rawText.trim().length > 0 && sectionBlocks.length === 0) {
    summary = makeFact(rawText.trim().slice(0, 600), rawText.trim().slice(0, 600), "paragraph_fallback", 0.75, false, 0);
  }

  return {
    schemaVersion: CANONICAL_SCHEMA_VERSION,
    metadata: {
      fileName: doc.fileName,
      fileType: doc.fileType,
      pageCount: doc.pageCount,
      wordCount: doc.wordCount,
      charCount: doc.charCount,
      parsedAt: new Date().toISOString(),
      parserUsed: doc.parserUsed,
      isBuilderData: doc.isBuilderData,
    },
    contact,
    summary,
    workExperience,
    internshipExperience,
    education,
    technicalSkills,
    functionalSkills,
    softSkills,
    projects,
    certifications,
    professionalLicenses,
    achievements,
    leadership,
    volunteering,
    languages,
    publications,
    awards,
    customSections,
    rawText,
    detectedSections,
  };
}

function extractFromBuilderData(doc: ParsedDocument): CanonicalResume {
  const data = doc.builderData || {};
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

  const contact: ContactInfo = {
    name: str(data.name) ? makeFact(str(data.name), str(data.name), "contact", 1, false) : null,
    headline: str(data.title) ? makeFact(str(data.title), str(data.title), "contact", 1, false) : null,
    email: str(data.email) ? makeFact(str(data.email), str(data.email), "contact", 1, false) : null,
    phone: str(data.phone) ? makeFact(str(data.phone), str(data.phone), "contact", 1, false) : null,
    location: str(data.location) ? makeFact(str(data.location), str(data.location), "contact", 1, false) : null,
    linkedin: str(data.linkedin) ? makeFact(str(data.linkedin), str(data.linkedin), "contact", 1, false) : null,
    github: str(data.github) ? makeFact(str(data.github), str(data.github), "contact", 1, false) : null,
    portfolio: str(data.portfolio) ? makeFact(str(data.portfolio), str(data.portfolio), "contact", 1, false) : null,
    links: Array.isArray(data.links)
      ? (data.links as { label?: string; url?: string }[]).map((l) => ({
          label: str(l.label) || "Link",
          url: str(l.url),
          sourceSection: "contact",
          confidence: 1,
        }))
      : [],
  };

  const workExperience: ExperienceEntry[] = [];
  const internshipExperience: ExperienceEntry[] = [];
  if (Array.isArray(data.experience)) {
    for (const rawExp of data.experience as Record<string, unknown>[]) {
      const role = str(rawExp.role);
      const company = str(rawExp.company);
      const isIntern = INTERNSHIP_RE.test(role) || INTERNSHIP_RE.test(company);
      const bullets = Array.isArray(rawExp.bullets)
        ? rawExp.bullets.map((b) => str(b)).filter(Boolean).map((b) => makeFact(b, b, "experience", 1, false))
        : [];
      const entry: ExperienceEntry = {
        id: `builder_exp_${workExperience.length + internshipExperience.length + 1}`,
        company: makeFact(company || "Company", company, "experience", 1, false),
        role: makeFact(role || "Role", role, "experience", 1, false),
        location: str(rawExp.location),
        dates: parseDateInterval(str(rawExp.start), str(rawExp.end)),
        employmentType: isIntern ? "internship" : "full-time",
        bullets,
        extractedSkills: [],
        confidence: 1,
      };
      if (isIntern) internshipExperience.push(entry);
      else workExperience.push(entry);
    }
  }

  const education: EducationEntry[] = Array.isArray(data.education)
    ? (data.education as Record<string, unknown>[]).map((e, idx) => ({
        id: `builder_edu_${idx + 1}`,
        institution: makeFact(str(e.school), str(e.school), "education", 1, false),
        degree: makeFact(str(e.degree), str(e.degree), "education", 1, false),
        normalizedLevel: classifyEducationLevel(str(e.degree)),
        fieldOfStudy: "",
        location: str(e.location),
        dates: parseDateInterval(str(e.start), str(e.end)),
        details: str(e.details),
        confidence: 1,
      }))
    : [];

  const technicalSkills: ExtractedStringFact[] = [];
  const softSkills: ExtractedStringFact[] = [];
  if (Array.isArray(data.skills)) {
    for (const sk of data.skills as Record<string, unknown>[]) {
      const cat = str(sk.category).toLowerCase();
      const items = Array.isArray(sk.items) ? sk.items.map(str).filter(Boolean) : [];
      for (const item of items) {
        const fact = makeFact(item, item, "skills", 1, false);
        if (cat.includes("soft") || SOFT_SKILL_HINTS.has(item.toLowerCase())) softSkills.push(fact);
        else technicalSkills.push(fact);
      }
    }
  }

  const projects: ProjectEntry[] = Array.isArray(data.projects)
    ? (data.projects as Record<string, unknown>[]).map((p, idx) => ({
        id: `builder_proj_${idx + 1}`,
        name: makeFact(str(p.name), str(p.name), "projects", 1, false),
        techStack: str(p.tech).split(/[,;]/).map((t) => t.trim()).filter(Boolean),
        isAcademic: false,
        bullets: Array.isArray(p.bullets)
          ? p.bullets.map(str).filter(Boolean).map((b) => makeFact(b, b, "projects", 1, false))
          : [],
        confidence: 1,
      }))
    : [];

  const certifications: CertificationEntry[] = Array.isArray(data.certifications)
    ? data.certifications.map(str).filter(Boolean).map((c, idx) => ({
        id: `builder_cert_${idx + 1}`,
        name: makeFact(c, c, "certifications", 1, false),
        confidence: 1,
      }))
    : [];

  return {
    schemaVersion: CANONICAL_SCHEMA_VERSION,
    metadata: {
      fileName: doc.fileName,
      fileType: "builder_json",
      pageCount: 1,
      wordCount: doc.wordCount,
      charCount: doc.charCount,
      parsedAt: new Date().toISOString(),
      parserUsed: doc.parserUsed,
      isBuilderData: true,
    },
    contact,
    summary: str(data.summary) ? makeFact(str(data.summary), str(data.summary), "summary", 1, false) : null,
    workExperience,
    internshipExperience,
    education,
    technicalSkills,
    functionalSkills: [],
    softSkills,
    projects,
    certifications,
    professionalLicenses: [],
    achievements: [],
    leadership: [],
    volunteering: [],
    languages: [],
    publications: [],
    awards: [],
    customSections: [],
    rawText: doc.rawText,
    detectedSections: [
      { rawHeading: "Experience", canonicalSection: "experience", lineStart: 0, lineEnd: 0, confidence: 1 },
      { rawHeading: "Education", canonicalSection: "education", lineStart: 0, lineEnd: 0, confidence: 1 },
      { rawHeading: "Skills", canonicalSection: "skills", lineStart: 0, lineEnd: 0, confidence: 1 },
    ],
  };
}
