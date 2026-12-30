// Reads the one-line headings people use in resumes, such as
// "Product Analyst, Bluefin Retail, Pune" or "B.Com, Fergusson College, Pune".
// Dates are expected to be removed first. Used by both resume importers.

const DEGREE = /(?:^|[^a-z])(?:ph\.?\s?d|doctor(?:ate)?|m\.?b\.?a|pgdm|pgdca|m\.?tech|m\.?sc|m\.?com|m\.?ed|m\.?phil|m\.?s|m\.?a|m\.?e|mca|b\.?tech|b\.?sc|b\.?com|b\.?ed|b\.?arch|b\.?des|b\.?pharm|b\.?s|b\.?a|b\.?e|bba|bbm|bca|bms|ll\.?b|ll\.?m|m\.?b\.?b\.?s|bachelor(?:'?s)?|master(?:'?s)?|associate(?:'?s)? (?:degree|of)|diploma|certificate|high school diploma|higher secondary|senior secondary|secondary school certificate|intermediate|class\s*(?:x|xi|xii|10|12)|10th|12th|sslc|ssc|hsc|puc|a-levels|ca (?:foundation|intermediate|final)|cma)(?![a-z])/i;
const SCHOOL = /\b(?:university|universiti|college|institute|institution|school|academy|vidyalaya|vidyapeeth|vishwavidyalaya|polytechnic|iit|iim|nit|iiit|bits|cbse|icse|board)\b/i;
const ROLE = /\b(?:analyst|engineer|developer|manager|associate|assistant|executive|intern|trainee|consultant|specialist|officer|coordinator|co-ordinator|director|head|lead|founder|co-founder|partner|designer|architect|administrator|accountant|auditor|teacher|tutor|lecturer|professor|researcher|scientist|nurse|doctor|technician|operator|supervisor|representative|agent|advisor|adviser|editor|writer|journalist|president|secretary|member|captain|volunteer|mentor|ambassador|organi[sz]er|clerk|cashier|chef|driver|recruiter|strategist|planner|producer|freelancer|apprentice|tester|programmer|buyer|controller|treasurer)\b/i;
const COMPANY_ENDING = /^(?:inc|ltd|llc|llp|corp|co|plc|pvt|gmbh|pvt\.?\s*ltd|private limited|limited)\.?$/i;
const RESULT_LINE = /^(?:c\.?gpa|s\.?gpa|gpa|cpi|grade|percentage|percentile|score|marks|aggregate|result|relevant|coursework|courses|honou?rs|distinction|first class|rank|dean'?s list|activities|thesis|speciali[sz]ation|minor|major)\b|^\d{1,3}(?:\.\d+)?\s*(?:%|\/\s*\d+|c?gpa)/i;

/** Splits at " | ", " – ", " — ", " - " and commas. A hyphen inside a word is part of the word. */
function pieces(text: string): string[] {
  const parts = text
    .split(/\s*[|·•]\s*|\s+[–—-]\s+|\s*[–—]\s*|\s*,\s+|,$/)
    .map((p) => p.replace(/^[\s,;:]+|[\s,;:]+$/g, ""))
    .filter(Boolean);
  // "Acme Pvt, Ltd" is one name.
  return parts.reduce<string[]>((out, part) => {
    if (out.length > 0 && COMPANY_ENDING.test(part)) out[out.length - 1] += `, ${part}`;
    else out.push(part);
    return out;
  }, []);
}

export interface RoleLine { role: string; org: string; location: string }

/** "Role, Company, City" in either order. `org` is empty when the line holds only one thing. */
export function splitRoleLine(text: string): RoleLine {
  const at = text.match(/^(.+?)\s+(?:at|@)\s+(.+)$/i);
  if (at && ROLE.test(at[1])) {
    const [org = "", ...rest] = pieces(at[2]);
    return { role: at[1].trim(), org, location: rest.join(", ") };
  }
  const [first = "", second = "", ...rest] = pieces(text);
  const swapped = !ROLE.test(first) && ROLE.test(second);
  return { role: swapped ? second : first, org: swapped ? first : second, location: rest.join(", ") };
}

export const looksLikeRole = (text: string) => ROLE.test(text);
export const isEducationResult = (text: string) => RESULT_LINE.test(text.trim());

export interface EducationLine { degree: string; school: string; location: string }

/** Finds the degree, the school and the place in one education line. Any of them may be empty. */
export function splitEducationLine(text: string): EducationLine {
  const parts = pieces(text);
  let schoolAt = parts.findIndex((p) => SCHOOL.test(p));
  const degreeAt = parts.findIndex((p, i) => i !== schoolAt && DEGREE.test(p));
  if (degreeAt < 0 && schoolAt >= 0 && DEGREE.test(parts[schoolAt]) && parts.length === 1) {
    // "Senior Secondary School Certificate" and the like: a qualification, not a place.
    return /certificate|diploma/i.test(parts[0]) ? { degree: parts[0], school: "", location: "" } : { degree: "", school: parts[0], location: "" };
  }
  if (degreeAt >= 0 && schoolAt < 0 && parts.length > 1) schoolAt = degreeAt === 0 ? 1 : 0;
  if (degreeAt < 0 && schoolAt < 0) return { degree: "", school: parts[0] ?? "", location: parts.slice(1).join(", ") };

  // Anything between the degree and the school belongs to the degree: "B.Tech, Computer Science, IIT Delhi".
  let degree = degreeAt >= 0 ? parts[degreeAt] : "";
  const taken = new Set([schoolAt, degreeAt]);
  if (degreeAt >= 0 && schoolAt > degreeAt) {
    for (let i = degreeAt + 1; i < schoolAt; i++) {
      degree += `, ${parts[i]}`;
      taken.add(i);
    }
  }
  return {
    degree,
    school: schoolAt >= 0 ? parts[schoolAt] : "",
    location: parts.filter((_, i) => !taken.has(i)).join(", "),
  };
}

/** "Churn Predictor (Python, scikit-learn)" or "Churn Predictor | Python, scikit-learn". */
export function splitProjectLine(text: string): { name: string; tech: string } {
  const brackets = text.match(/^(.+?)\s*\(([^()]+)\)\s*$/);
  if (brackets) return { name: brackets[1].trim(), tech: brackets[2].trim() };
  const [, name, tech] = text.match(/^(.+?)(?:\s*\|\s*|\s+[–—-]\s+|\s*[–—]\s*)(.+)$/) ?? [];
  return { name: (name ?? text).replace(/[\s,|–—-]+$/, "").trim(), tech: (tech ?? "").trim() };
}
