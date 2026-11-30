import {
  CANONICAL_SCHEMA_VERSION,
  type ExtractedStringFact,
} from "../types/canonical.ts";
import type {
  JobRequirement,
  RequirementPriority,
  SeniorityLevel,
  StructuredJobDescription,
} from "../types/jobDescription.ts";

const INDUSTRY_PATTERNS: { industry: string; re: RegExp }[] = [
  { industry: "Finance & Accounting", re: /\b(financial\s+planning|fp&a|accounting|gaap|ifrs|audit|tax|chartered\s+accountant|balance\s+sheet|reconciliation|bookkeeping)\b/i },
  { industry: "Banking", re: /\b(investment\s+banking|commercial\s+banking|aml|kyc|credit\s+risk|wealth\s+management|retail\s+banking|basel)\b/i },
  { industry: "Consulting", re: /\b(management\s+consulting|strategy\s+consulting|client\s+engagement|advisory|mckinsey|bcg|deloitte|pwc|ey|kpmg)\b/i },
  { industry: "Technology", re: /\b(software\s+engineer|backend|frontend|full[- ]stack|cloud|aws|azure|gcp|kubernetes|microservices|typescript|python|react)\b/i },
  { industry: "Data Analytics", re: /\b(data\s+analyst|data\s+scientist|machine\s+learning|tableau|power\s*bi|sql|etl|data\s+warehouse|snowflake|dbt)\b/i },
  { industry: "Marketing", re: /\b(seo|sem|digital\s+marketing|brand\s+marketing|demand\s+generation|content\s+marketing|google\s+analytics|hubspot|campaign)\b/i },
  { industry: "Sales", re: /\b(account\s+executive|business\s+development|b2b\s+sales|quota|pipeline|salesforce|cold\s+calling|revenue\s+target)\b/i },
  { industry: "Human Resources", re: /\b(talent\s+acquisition|recruiting|hrbp|human\s+resources|payroll|onboarding|employee\s+relations|compensation)\b/i },
  { industry: "Operations & Supply Chain", re: /\b(supply\s+chain|logistics|procurement|inventory|six\s+sigma|lean|warehouse|erp|sap)\b/i },
  { industry: "Healthcare", re: /\b(clinical|patient\s+care|hipaa|ehr|nursing|healthcare|medical|pharma|fda)\b/i },
  { industry: "Legal", re: /\b(legal\s+counsel|contract\s+review|litigation|paralegal|gdpr|regulatory\s+compliance|bar\s+admission)\b/i },
  { industry: "Design", re: /\b(ui\/ux|product\s+design|figma|wireframe|prototyping|user\s+research|design\s+system)\b/i },
  { industry: "Education", re: /\b(curriculum|teaching|pedagogy|classroom|academic|student\s+assessment|edtech)\b/i },
];

const MANDATORY_SECTION_RE = /^(?:required|requirements|mandatory|minimum\s+qualifications|must\s+have|basic\s+qualifications|what\s+you\s+bring|who\s+you\s+are)\b/i;
const PREFERRED_SECTION_RE = /^(?:preferred|nice\s+to\s+have|bonus|desired|plus|additional\s+qualifications)\b/i;
const RESPONSIBILITY_SECTION_RE = /^(?:responsibilities|what\s+you(?:'ll|\s+will)\s+do|role\s+overview|key\s+duties|duties)\b/i;

function makeJdFact(value: string, originalText: string, section = "jd", confidence = 0.9): ExtractedStringFact {
  return {
    value: value.trim(),
    originalText: originalText.trim(),
    normalizedValue: value.trim().toLowerCase(),
    sourceSection: section,
    confidence,
    isInferred: false,
  };
}

function inferSeniority(title: string, minYears: number | null): SeniorityLevel {
  const t = title.toLowerCase();
  if (/\b(intern|internship|trainee)\b/.test(t)) return "intern";
  if (/\b(vp|vice\s+president|chief|ceo|cfo|cto|coo|cxo|executive)\b/.test(t)) return "executive";
  if (/\b(director|head\s+of)\b/.test(t)) return "director";
  if (/\b(manager|engineering\s+manager|product\s+manager)\b/.test(t)) return "manager";
  if (/\b(lead|principal|staff)\b/.test(t)) return "lead";
  if (/\b(senior|sr\.?)\b/.test(t)) return "senior";
  if (/\b(junior|jr\.?|entry|associate|graduate|fresher)\b/.test(t)) return "entry";
  if (minYears !== null) {
    if (minYears >= 8) return "lead";
    if (minYears >= 5) return "senior";
    if (minYears >= 2) return "mid";
    return "entry";
  }
  return "unspecified";
}

function splitAlternatives(line: string): { alternatives: string[]; logicalOperator: "SINGLE" | "OR" } {
  // Handle "CA or MBA Finance", "Python or R", "Bachelor's degree or equivalent experience"
  const orMatch = line.match(/\b([A-Za-z0-9+#./\s'-]{2,40}?)\s+or\s+([A-Za-z0-9+#./\s'-]{2,45})\b/i);
  if (orMatch && !/\b(and\/or|more\s+or\s+less)\b/i.test(line)) {
    const left = orMatch[1].replace(/^(?:with|in|either|a|an)\s+/i, "").trim();
    const right = orMatch[2].replace(/^(?:a|an)\s+/i, "").trim();
    if (left.length >= 2 && right.length >= 2) {
      return { alternatives: [left, right], logicalOperator: "OR" };
    }
  }
  return { alternatives: [], logicalOperator: "SINGLE" };
}

export function extractStructuredJobDescription(jdText: string): StructuredJobDescription {
  const rawText = (jdText || "").trim();
  const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  // Title & company heuristic from first few lines
  let title: ExtractedStringFact | null = null;
  let company: ExtractedStringFact | null = null;

  for (const line of lines.slice(0, 5)) {
    const titlePrefix = line.match(/^(?:job\s*title|role|position)\s*[:-]\s*(.+)$/i);
    if (titlePrefix && !title) {
      title = makeJdFact(titlePrefix[1], line, "header", 0.95);
      continue;
    }
    const compPrefix = line.match(/^(?:company|organization|employer)\s*[:-]\s*(.+)$/i);
    if (compPrefix && !company) {
      company = makeJdFact(compPrefix[1], line, "header", 0.95);
      continue;
    }
    if (!title && line.length <= 80 && !/^(about|summary|overview|responsibilities)/i.test(line)) {
      const atSplit = line.match(/^(.+?)\s+(?:at|@|-)\s+([A-Z][A-Za-z0-9\s.&,]+)$/);
      if (atSplit) {
        title = makeJdFact(atSplit[1], line, "header", 0.85);
        company = makeJdFact(atSplit[2], line, "header", 0.8);
      } else {
        title = makeJdFact(line, line, "header", 0.8);
      }
    }
  }

  // Industry & domain
  let industry = "General";
  for (const pat of INDUSTRY_PATTERNS) {
    if (pat.re.test(rawText)) {
      industry = pat.industry;
      break;
    }
  }

  // Employment type
  let employmentType: StructuredJobDescription["employmentType"] = "unspecified";
  if (/\b(internship|intern\b)/i.test(rawText.slice(0, 500))) employmentType = "internship";
  else if (/\b(full[- ]?time)\b/i.test(rawText)) employmentType = "full-time";
  else if (/\b(part[- ]?time)\b/i.test(rawText)) employmentType = "part-time";
  else if (/\b(contract|contractor)\b/i.test(rawText)) employmentType = "contract";
  else if (/\b(freelance)\b/i.test(rawText)) employmentType = "freelance";

  // Experience years
  let minExperienceYears: number | null = null;
  let preferredExperienceYears: number | null = null;
  const minYearsMatches = [...rawText.matchAll(/(?:minimum|at\s+least|min\.?|required)?\s*(\d+)\s*(?:\+|to\s*\d+|-\s*\d+)?\s*years?\s+(?:of\s+)?(?:relevant\s+)?experience/gi)];
  for (const m of minYearsMatches) {
    const yrs = parseInt(m[1], 10);
    if (yrs > 0 && yrs <= 30) {
      if (/preferred|ideally|plus/i.test(m[0])) {
        preferredExperienceYears = preferredExperienceYears ?? yrs;
      } else {
        minExperienceYears = minExperienceYears === null ? yrs : Math.min(minExperienceYears, yrs);
      }
    }
  }

  const seniority = inferSeniority(title?.value || "", minExperienceYears);

  const coreResponsibilities: ExtractedStringFact[] = [];
  const requirements: JobRequirement[] = [];
  const educationRequirements: StructuredJobDescription["educationRequirements"] = [];
  const certifications: StructuredJobDescription["certifications"] = [];
  const professionalLicenses: StructuredJobDescription["professionalLicenses"] = [];
  const languageRequirements: StructuredJobDescription["languageRequirements"] = [];
  const explicitEligibility: StructuredJobDescription["explicitEligibility"] = [];
  const ambiguities: string[] = [];

  let activeSection: "unknown" | "mandatory" | "preferred" | "responsibilities" = "unknown";

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const cleanHeading = line.replace(/[:-]+$/, "").trim();

    if (cleanHeading.length <= 55) {
      if (MANDATORY_SECTION_RE.test(cleanHeading)) {
        activeSection = "mandatory";
        continue;
      }
      if (PREFERRED_SECTION_RE.test(cleanHeading)) {
        activeSection = "preferred";
        continue;
      }
      if (RESPONSIBILITY_SECTION_RE.test(cleanHeading)) {
        activeSection = "responsibilities";
        continue;
      }
    }

    const cleanLine = line.replace(/^[-•*▪●·\s]+/, "").trim();
    if (cleanLine.length < 4) continue;

    if (activeSection === "responsibilities") {
      coreResponsibilities.push(makeJdFact(cleanLine, line, "responsibilities", 0.9));
      continue;
    }

    // Determine priority: explicit modal cues override section default
    let priority: RequirementPriority = activeSection === "preferred" ? "preferred" : "mandatory";
    if (/\b(preferred|nice\s+to\s+have|bonus|plus|desirable|ideally)\b/i.test(cleanLine)) {
      priority = "preferred";
    } else if (/\b(must|required|mandatory|minimum|essential)\b/i.test(cleanLine)) {
      priority = "mandatory";
    } else if (activeSection === "unknown") {
      // Do not treat arbitrary uncategorized lines as mandatory unless they contain requirement signals
      const hasReqSignal = /\b(experience|degree|bachelor|master|proficient|knowledge|skills?|certification|certified|fluent|years)\b/i.test(cleanLine);
      if (!hasReqSignal) continue;
    }

    // Education check
    if (/\b(bachelor|master|phd|doctorate|mba|degree|ca\b|chartered\s+accountant|diploma)\b/i.test(cleanLine)) {
      const { alternatives, logicalOperator } = splitAlternatives(cleanLine);
      educationRequirements.push({
        level: cleanLine,
        fields: [],
        alternatives,
        mandatory: priority === "mandatory",
        originalText: cleanLine,
      });
      requirements.push({
        id: `req_edu_${requirements.length + 1}`,
        originalText: cleanLine,
        normalizedLabel: cleanLine.toLowerCase(),
        category: "education",
        priority,
        logicalOperator,
        alternatives,
        canonicalTerms: alternatives.length ? alternatives : [cleanLine],
        confidence: 0.9,
      });
      continue;
    }

    // Certifications / Licenses
    if (/\b(certified|certification|aws\s+certified|pmp|cfa|cpa|cissp|scrum\s+master|six\s+sigma|frm)\b/i.test(cleanLine)) {
      certifications.push({ name: cleanLine, mandatory: priority === "mandatory", originalText: cleanLine });
      requirements.push({
        id: `req_cert_${requirements.length + 1}`,
        originalText: cleanLine,
        normalizedLabel: cleanLine.toLowerCase(),
        category: "certification",
        priority,
        logicalOperator: "SINGLE",
        alternatives: [],
        canonicalTerms: [cleanLine],
        confidence: 0.88,
      });
      continue;
    }

    if (/\b(license|licensed|bar\s+admission|registered\s+nurse|pe\s+license)\b/i.test(cleanLine)) {
      professionalLicenses.push({ name: cleanLine, mandatory: priority === "mandatory", originalText: cleanLine });
      requirements.push({
        id: `req_lic_${requirements.length + 1}`,
        originalText: cleanLine,
        normalizedLabel: cleanLine.toLowerCase(),
        category: "license",
        priority,
        logicalOperator: "SINGLE",
        alternatives: [],
        canonicalTerms: [cleanLine],
        confidence: 0.88,
      });
      continue;
    }

    // Eligibility conditions
    if (/\b(work\s+authorization|citizen|permanent\s+resident|security\s+clearance|visa\s+sponsorship|relocate|on-site)\b/i.test(cleanLine)) {
      explicitEligibility.push({ condition: cleanLine, mandatory: priority === "mandatory", originalText: cleanLine });
      requirements.push({
        id: `req_elig_${requirements.length + 1}`,
        originalText: cleanLine,
        normalizedLabel: cleanLine.toLowerCase(),
        category: "eligibility",
        priority,
        logicalOperator: "SINGLE",
        alternatives: [],
        canonicalTerms: [cleanLine],
        confidence: 0.85,
      });
      continue;
    }

    // Language requirements
    if (/\b(fluent\s+in|proficiency\s+in|bilingual)\s+(english|hindi|spanish|french|german|mandarin|japanese)\b/i.test(cleanLine)) {
      const langMatch = cleanLine.match(/\b(english|hindi|spanish|french|german|mandarin|japanese)\b/i);
      if (langMatch) {
        languageRequirements.push({ language: langMatch[1], mandatory: priority === "mandatory", originalText: cleanLine });
      }
    }

    // General requirement line
    const { alternatives, logicalOperator } = splitAlternatives(cleanLine);
    const yearsMatch = cleanLine.match(/(\d+)\+?\s*years?/i);
    requirements.push({
      id: `req_${requirements.length + 1}`,
      originalText: cleanLine,
      normalizedLabel: cleanLine.toLowerCase(),
      category: yearsMatch ? "experience" : "technical_skill",
      priority,
      logicalOperator,
      alternatives,
      canonicalTerms: alternatives.length ? alternatives : [cleanLine],
      minYears: yearsMatch ? parseInt(yearsMatch[1], 10) : null,
      confidence: 0.82,
    });
  }

  if (minExperienceYears === null && requirements.length === 0) {
    ambiguities.push("Job description lacks structured qualification headings; requirement classification confidence is reduced.");
  }

  return {
    schemaVersion: CANONICAL_SCHEMA_VERSION,
    title,
    company,
    industry,
    functionalDomain: industry,
    seniority,
    employmentType,
    coreResponsibilities,
    requirements,
    mandatorySkills: [],
    preferredSkills: [],
    technicalSkills: [],
    softSkills: [],
    toolsAndSoftware: [],
    minExperienceYears,
    preferredExperienceYears,
    educationRequirements,
    certifications,
    professionalLicenses,
    languageRequirements,
    explicitEligibility,
    ambiguities,
    rawText,
  };
}
