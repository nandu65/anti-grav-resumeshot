import type { CanonicalResume, EducationLevel, ExperienceEntry } from "../types/canonical.ts";
import type { StructuredJobDescription } from "../types/jobDescription.ts";
import type { ExperienceAnalysis } from "../types/analysis.ts";
import { extractDynamicSkillsFromText } from "../skills/skillNormalizer.ts";

interface MonthRange {
  start: number;
  end: number;
}

function toMonthIndex(normalized: string | null, isCurrent: boolean, isEnd: boolean, ref: Date): number | null {
  if (isCurrent && isEnd) {
    return ref.getFullYear() * 12 + ref.getMonth();
  }
  if (!normalized) return null;
  const parts = normalized.split("-");
  const y = parseInt(parts[0], 10);
  if (Number.isNaN(y)) return null;
  const m = parts[1] ? parseInt(parts[1], 10) - 1 : isEnd ? 11 : 0;
  return y * 12 + Math.max(0, Math.min(11, m));
}

function mergeIntervalsAndCountMonths(entries: ExperienceEntry[], ref: Date): {
  uniqueMonths: number;
  rawSumMonths: number;
} {
  const ranges: MonthRange[] = [];
  let rawSumMonths = 0;

  for (const e of entries) {
    if (e.dates.durationMonths) rawSumMonths += e.dates.durationMonths;
    const s = toMonthIndex(e.dates.normalizedStart, false, false, ref);
    const end = toMonthIndex(e.dates.normalizedEnd, e.dates.isCurrent, true, ref);
    if (s !== null && end !== null && end >= s) {
      ranges.push({ start: s, end });
    }
  }

  if (ranges.length === 0) {
    return { uniqueMonths: rawSumMonths, rawSumMonths };
  }

  ranges.sort((a, b) => a.start - b.start);
  const merged: MonthRange[] = [ranges[0]];
  for (let i = 1; i < ranges.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = ranges[i];
    if (curr.start <= prev.end + 1) {
      prev.end = Math.max(prev.end, curr.end);
    } else {
      merged.push(curr);
    }
  }

  const uniqueMonths = merged.reduce((sum, r) => sum + (r.end - r.start + 1), 0);
  return { uniqueMonths, rawSumMonths };
}

const EDU_RANK: Record<EducationLevel, number> = {
  other: 0,
  high_school: 1,
  bootcamp_certificate: 2,
  diploma: 2,
  associate: 3,
  bachelors: 4,
  masters: 5,
  professional_charter: 5,
  doctorate: 6,
};

function requiredEducationRank(reqText: string): number {
  const t = reqText.toLowerCase();
  if (/\b(ph\.?d|doctorate)\b/.test(t)) return 6;
  if (/\b(master|mba|m\.?s\.?|m\.?tech|ca\b|chartered\s+accountant|cpa|cfa)\b/.test(t)) return 5;
  if (/\b(bachelor|b\.?s\.?|b\.?tech|b\.?com|undergraduate|degree)\b/.test(t)) return 4;
  if (/\b(associate|diploma)\b/.test(t)) return 2;
  return 0;
}

export function analyzeExperienceAndQualifications(
  resume: CanonicalResume,
  jd: StructuredJobDescription | null,
  referenceDate: Date = new Date()
): ExperienceAnalysis {
  const notes: string[] = [];

  const workCounts = mergeIntervalsAndCountMonths(resume.workExperience, referenceDate);
  const internCounts = mergeIntervalsAndCountMonths(resume.internshipExperience, referenceDate);

  const totalExperienceMonths = workCounts.uniqueMonths;
  const internshipMonths = internCounts.uniqueMonths;
  const overlappingMonthsDeduplicated = Math.max(0, workCounts.rawSumMonths - workCounts.uniqueMonths);

  if (overlappingMonthsDeduplicated > 0) {
    notes.push(`Deduplicated ${overlappingMonthsDeduplicated} overlapping month(s) across concurrent roles.`);
  }

  // Relevant experience calculation
  let relevantExperienceMonths = totalExperienceMonths;
  if (jd) {
    const jdSkills = new Set(extractDynamicSkillsFromText(jd.rawText).map((s) => s.toLowerCase()));
    const jdTitleWords = (jd.title?.value || "")
      .toLowerCase()
      .split(/\W+/)
      .filter((w) => w.length > 3);

    const relevantEntries: ExperienceEntry[] = [];
    for (const exp of resume.workExperience) {
      const expText = `${exp.role.value} ${exp.company.value} ${exp.bullets.map((b) => b.value).join(" ")}`;
      const expSkills = extractDynamicSkillsFromText(expText).map((s) => s.toLowerCase());
      const skillOverlap = expSkills.some((s) => jdSkills.has(s));
      const titleOverlap = jdTitleWords.some((w) => exp.role.value.toLowerCase().includes(w));
      if (skillOverlap || titleOverlap || (jdSkills.size === 0 && jdTitleWords.length === 0)) {
        relevantEntries.push(exp);
      }
    }

    relevantExperienceMonths = mergeIntervalsAndCountMonths(relevantEntries, referenceDate).uniqueMonths;

    // Internships count at 0.5x toward relevant experience for entry/intern roles when no full-time match
    if (jd.seniority === "intern" || jd.seniority === "entry" || (jd.minExperienceYears ?? 0) <= 2) {
      relevantExperienceMonths += Math.round(internshipMonths * 0.5);
    }
  }

  // Career level inference
  const totalYears = totalExperienceMonths / 12;
  let inferredCareerLevel: ExperienceAnalysis["inferredCareerLevel"] = "entry";
  if (totalExperienceMonths === 0 && internshipMonths === 0) {
    inferredCareerLevel = "student_fresher";
  } else if (totalExperienceMonths === 0 && internshipMonths > 0) {
    inferredCareerLevel = "intern";
  } else if (totalYears < 2) {
    inferredCareerLevel = "entry";
  } else if (totalYears < 5) {
    inferredCareerLevel = "mid";
  } else if (totalYears < 9) {
    inferredCareerLevel = "senior";
  } else {
    const hasExecTitle = resume.workExperience.some((e) => /\b(vp|chief|cto|cfo|ceo|director|head\s+of)\b/i.test(e.role.value));
    const hasMgrTitle = resume.workExperience.some((e) => /\b(manager|lead)\b/i.test(e.role.value));
    inferredCareerLevel = hasExecTitle ? "executive" : hasMgrTitle ? "manager" : "senior";
  }

  if (jd && totalYears >= 3 && relevantExperienceMonths < 12) {
    inferredCareerLevel = "career_switcher";
    notes.push("Candidate has substantial total experience but limited direct domain overlap (career-switcher profile).");
  }

  // Role title inflation check (e.g., headline claims Senior/VP/Director with < 2 yrs work experience)
  const headline = resume.contact.headline?.value || "";
  const claimsSeniorHeadline = /\b(senior|sr\.?|principal|staff|lead|director|vp|chief|head\s+of)\b/i.test(headline);
  const roleTitleInflationDetected = claimsSeniorHeadline && totalYears < 2;
  if (roleTitleInflationDetected) {
    notes.push("Headline claims senior/executive title, but verified work history is under 2 years.");
  }

  // Education alignment
  let educationAlignment: ExperienceAnalysis["educationAlignment"] = "not_applicable";
  if (jd && jd.educationRequirements.length > 0) {
    const maxCandidateEdu = resume.education.reduce(
      (max, e) => Math.max(max, EDU_RANK[e.normalizedLevel] ?? 0),
      0
    );
    const req = jd.educationRequirements[0];
    const reqRank = requiredEducationRank(req.originalText);
    const allowsEquivalentExp = /\bor\s+equivalent\s+experience\b/i.test(req.originalText);

    if (maxCandidateEdu > reqRank && reqRank > 0) educationAlignment = "exceeds";
    else if (maxCandidateEdu >= reqRank && reqRank > 0) educationAlignment = "meets";
    else if (allowsEquivalentExp && relevantExperienceMonths >= 48) educationAlignment = "equivalent";
    else if (maxCandidateEdu > 0) educationAlignment = "partial";
    else educationAlignment = "missing";
  }

  // Certification alignment
  let certificationAlignment: ExperienceAnalysis["certificationAlignment"] = "not_applicable";
  if (jd && (jd.certifications.length > 0 || jd.professionalLicenses.length > 0)) {
    const candidateCertText = [
      ...resume.certifications.map((c) => c.name.value),
      ...resume.professionalLicenses.map((l) => l.name.value),
      ...resume.education.map((e) => e.degree.value),
    ]
      .join(" ")
      .toLowerCase();

    const allReqs = [...jd.certifications, ...jd.professionalLicenses];
    const metCount = allReqs.filter((c) => {
      const tokens = c.name.toLowerCase().split(/\W+/).filter((w) => w.length > 2 && !["certified", "certification", "preferred", "required"].includes(w));
      return tokens.length > 0 && tokens.some((t) => candidateCertText.includes(t));
    }).length;

    if (metCount === allReqs.length) certificationAlignment = "all_met";
    else if (metCount > 0) certificationAlignment = "partial";
    else certificationAlignment = "missing";
  }

  // Explicit eligibility
  let eligibilityMet: boolean | null = null;
  if (jd && jd.explicitEligibility.length > 0) {
    const lowerRaw = resume.rawText.toLowerCase();
    const allMet = jd.explicitEligibility.every((el) => {
      if (/\b(authorized|work\s+authorization|citizen)\b/i.test(el.condition)) {
        return /\b(authorized|citizen|permanent\s+resident|green\s+card)\b/i.test(lowerRaw);
      }
      return false;
    });
    eligibilityMet = allMet ? true : null; // null = unconfirmed in resume
  }

  return {
    totalExperienceMonths,
    relevantExperienceMonths,
    internshipMonths,
    overlappingMonthsDeduplicated,
    inferredCareerLevel,
    roleTitleInflationDetected,
    educationAlignment,
    certificationAlignment,
    eligibilityMet,
    notes,
  };
}
