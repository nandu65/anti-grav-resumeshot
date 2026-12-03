import { SKILL_TAXONOMY, type TaxonomySkill } from "./taxonomy.ts";

const LEMMA_MAP: Record<string, string> = {
  leading: "leadership",
  led: "leadership",
  leads: "leadership",
  leader: "leadership",
  managing: "management",
  managed: "management",
  analyzing: "analysis",
  analyzed: "analysis",
  analysing: "analysis",
  analysed: "analysis",
  modeling: "modeling",
  modelling: "modeling",
  modelled: "modeling",
  modeled: "modeling",
  communicating: "communication",
  communicated: "communication",
  collaborating: "collaboration",
  collaborated: "collaboration",
  optimizing: "optimization",
  optimized: "optimization",
  optimising: "optimization",
  optimised: "optimization",
  automating: "automation",
  automated: "automation",
  recruiting: "recruitment",
  recruited: "recruitment",
  forecasting: "forecast",
  forecasted: "forecast",
  mentoring: "mentoring",
  mentored: "mentoring",
};

const UNSEEN_NON_SKILL_STOP = new Set([
  "Required", "Preferred", "Requirements", "Qualifications", "Responsibilities",
  "Bachelor", "Master", "Doctorate", "Experience", "Minimum", "Years", "Degree",
  "Strong", "Excellent", "Ability", "Knowledge", "Skills", "Proficient", "English",
  "Remote", "Hybrid", "Full-Time", "Part-Time", "Company", "Role", "Title",
]);

export interface DynamicExtractedSkill {
  skillId: string;
  name: string;
  source: "curated_taxonomy" | "dynamic_unseen";
}

export function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function buildBoundedSkillRegex(term: string, caseSensitive = false): RegExp {
  const escaped = escapeRegex(term.trim());
  const flags = caseSensitive ? "g" : "gi";
  return new RegExp(`(?<![\\w+#]|\\w\\.)${escaped}(?![\\w+#]|\\.\\w)`, flags);
}

export function lemmatizeText(text: string): string {
  return text
    .toLowerCase()
    .split(/\b/)
    .map((tok) => LEMMA_MAP[tok] ?? tok)
    .join("");
}

export function isShortTokenDisambiguatedMatch(term: string, text: string): boolean {
  const lowerTerm = term.trim().toLowerCase();
  if (lowerTerm === "c") {
    const exactUpper = new RegExp(`(?<![\\w.+#])C(?![\\w.+#-])`).test(text);
    const contextMatch = /\b(c\s+programming|c\/c\+\+|ansi\s+c|c,\s*(?:c\+\+|python|java))\b/i.test(text);
    return (exactUpper && !/\bC-suite\b|\bC\/O\b|\bGrade\s+C\b/i.test(text)) || contextMatch;
  }
  if (lowerTerm === "r") {
    const contextMatch = /\b(r\s+programming|rstudio|r\s+language|python\s+(?:or|and|,)\s+r|r,\s*python|r,\s*sql)\b/i.test(text);
    const skillsListMatch = /(?:^|[,;|•])\s*R\s*(?:[,;|•]|$)/m.test(text);
    return contextMatch || skillsListMatch;
  }
  if (lowerTerm === "go") {
    const golangMatch = /\b(golang|go\s+programming|go\s+developer|go\s+microservices)\b/i.test(text);
    const skillsListMatch = /(?:^|[,;|•])\s*Go\s*(?:[,;|•]|$)/m.test(text);
    return golangMatch || skillsListMatch;
  }
  if (lowerTerm === "ifc") {
    const hasIfc = /\bIFC\b/.test(text);
    if (!hasIfc) return false;
    const isConstructionBim = /\b(revit|bim|building\s+information|structural|mep|cad|3d\s+model)\b/i.test(text);
    const isFinanceAudit = /\b(internal\s+financial\s+controls?|audit|sox|icfr|accounting|finance|compliance|testing)\b/i.test(text);
    return !isConstructionBim && isFinanceAudit;
  }
  if (lowerTerm === "capm") {
    const hasCapm = /\bCAPM\b/.test(text);
    if (!hasCapm) return false;
    const isPmi = /\b(pmi|project\s+management\s+institute|certified\s+associate\s+in\s+project\s+management)\b/i.test(text);
    return !isPmi;
  }
  return buildBoundedSkillRegex(term, false).test(text);
}

export function findTaxonomyEntry(term: string): TaxonomySkill | undefined {
  const norm = term.trim().toLowerCase();
  return SKILL_TAXONOMY.find(
    (s) =>
      s.canonical.toLowerCase() === norm ||
      s.aliases.some((a) => a.toLowerCase() === norm) ||
      s.acronyms.some((a) => a.toLowerCase() === norm)
  );
}

export function extractDynamicSkillsFromText(text: string): string[] {
  const found = new Set<string>();
  for (const entry of SKILL_TAXONOMY) {
    const candidates = [entry.canonical, ...entry.aliases, ...entry.acronyms];
    for (const cand of candidates) {
      const matched = entry.shortToken && cand.length <= 2
        ? isShortTokenDisambiguatedMatch(cand, text)
        : buildBoundedSkillRegex(cand, false).test(text);
      if (matched) {
        found.add(entry.canonical);
        break;
      }
    }
  }
  return [...found];
}

/**
 * Extracts previously unseen job-specific skills beyond the curated taxonomy
 * (e.g., FastAPI, LangGraph, ISO 27001, SOX 404, FINRA Series 7, Looker, Snowpark).
 */
export function extractUnseenSkillsFromJd(jdText: string): DynamicExtractedSkill[] {
  const curated = new Set(extractDynamicSkillsFromText(jdText).map((s) => s.toLowerCase()));
  const results: DynamicExtractedSkill[] = [];
  const seen = new Set<string>();

  const addIfUnseen = (raw: string) => {
    const clean = raw.trim().replace(/[.,;:]+$/, "");
    const lower = clean.toLowerCase();
    if (clean.length < 2 || clean.length > 45) return;
    if (UNSEEN_NON_SKILL_STOP.has(clean) || curated.has(lower) || seen.has(lower)) return;
    if (findTaxonomyEntry(clean)) return;
    seen.add(lower);
    results.push({
      skillId: `dynamic_jd:${lower.replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "")}`,
      name: clean,
      source: "dynamic_unseen",
    });
  };

  // 1. CamelCase / PascalCase / alphanumeric standards / domain acronyms (FastAPI, LangGraph, ISO 27001, SOX 404, DCF, WACC, CAPM, IFRS, Ind AS, GST, TDS, KYC, AML, ICD-10, RAG, BRSR)
  const techTokenRe = /(?<![A-Za-z0-9&])([A-Z][a-z]+[A-Z][A-Za-z0-9]+|[A-Z]{3,6}(?:-\d{1,4}|\s+\d{3,5})?|Ind\s+AS|Series\s+\d{1,2})(?![A-Za-z0-9&])/g;
  for (const m of jdText.matchAll(techTokenRe)) {
    const tok = m[1];
    if (/^(?:OR|AND|THE|FOR|WITH|FROM|THAT|THIS|WILL|MUST|HAVE|YOUR|ROLE|WORK|YEAR|YEARS|TEAM|PLUS|ONLY|NONE|EACH|BOTH|SOME|MORE|MOST|FULL|PART|TIME|REMOTE|HYBRID)$/i.test(tok)) {
      continue;
    }
    addIfUnseen(tok);
  }

  // 2. Explicit skill-phrase targets ("proficiency in X", "experience with X", "knowledge of X")
  const phraseRe = /\b(?:proficiency\s+in|experience\s+(?:with|in)|knowledge\s+of|certified\s+in|familiarity\s+with)\s+([A-Z][A-Za-z0-9+.#/-]{1,30}(?:\s+[A-Z0-9][A-Za-z0-9+.#/-]{1,25}){0,2})/g;
  for (const m of jdText.matchAll(phraseRe)) {
    addIfUnseen(m[1]);
  }

  return results;
}

export type SkillRelationshipType =
  | "exact_equivalence"
  | "acronym_equivalence"
  | "parent_category"
  | "child_specialization"
  | "related_competency"
  | "competing_tool"
  | "unsupported_substitution";

const PARENT_CHILD_SKILLS: Record<string, string[]> = {
  "customer relationship management": ["salesforce", "hubspot", "zoho crm"],
  "crm": ["salesforce", "hubspot", "zoho crm"],
  "spreadsheet software": ["microsoft excel", "ms excel", "google sheets"],
  "cloud computing": ["amazon web services", "aws", "azure", "gcp"],
  "financial modeling": ["dcf", "wacc", "lbo modeling", "3-statement modeling"],
  "erp": ["sap", "sap fico", "oracle netsuite", "tally", "tally erp"],
};

const COMPETING_TOOLS: [string, string][] = [
  ["salesforce", "hubspot"],
  ["tally", "sap fico"],
  ["tally erp", "sap fico"],
  ["tableau", "power bi"],
  ["aws", "azure"],
  ["aws", "gcp"],
  ["mysql", "postgresql"],
];

/**
 * Directional skill relationship classification:
 * e.g. Salesforce -> CRM = parent_category (valid broader clarification)
 *      CRM -> Salesforce = child_specialization (requires evidence)
 *      Salesforce -> HubSpot = competing_tool (unsupported substitution)
 *      DCF -> Financial Modeling = related_competency (contextually supported)
 *      Financial Modeling -> CAPM = unsupported_substitution
 */
export function classifySkillRelationship(
  sourceSkill: string,
  targetSkill: string
): SkillRelationshipType {
  const srcEntry = findTaxonomyEntry(sourceSkill);
  const tgtEntry = findTaxonomyEntry(targetSkill);
  const srcNorm = (srcEntry?.canonical || sourceSkill).trim().toLowerCase();
  const tgtNorm = (tgtEntry?.canonical || targetSkill).trim().toLowerCase();

  if (sourceSkill.trim().toLowerCase() === "dcf" && tgtNorm.includes("financial model")) {
    return "related_competency";
  }

  if (srcNorm === tgtNorm) {
    if (sourceSkill.trim().toLowerCase() === targetSkill.trim().toLowerCase()) {
      return "exact_equivalence";
    }
    const isAcronym =
      srcEntry?.acronyms.some((a) => a.toLowerCase() === sourceSkill.trim().toLowerCase() || a.toLowerCase() === targetSkill.trim().toLowerCase()) ??
      false;
    return isAcronym ? "acronym_equivalence" : "exact_equivalence";
  }

  for (const [a, b] of COMPETING_TOOLS) {
    if ((srcNorm.includes(a) && tgtNorm.includes(b)) || (srcNorm.includes(b) && tgtNorm.includes(a))) {
      return "competing_tool";
    }
  }

  const childrenOfTarget = PARENT_CHILD_SKILLS[tgtNorm] ?? PARENT_CHILD_SKILLS[targetSkill.trim().toLowerCase()];
  if (childrenOfTarget && childrenOfTarget.some((c) => srcNorm.includes(c) || sourceSkill.trim().toLowerCase().includes(c))) {
    return "parent_category";
  }

  const childrenOfSource = PARENT_CHILD_SKILLS[srcNorm] ?? PARENT_CHILD_SKILLS[sourceSkill.trim().toLowerCase()];
  if (childrenOfSource && childrenOfSource.some((c) => tgtNorm.includes(c) || targetSkill.trim().toLowerCase().includes(c))) {
    return "child_specialization";
  }

  if (srcNorm.includes("dcf") && tgtNorm.includes("financial model")) {
    return "related_competency";
  }
  if (srcNorm.includes("financial model") && tgtNorm === "capm") {
    return "unsupported_substitution";
  }

  if (areRelatedButNonEquivalent(sourceSkill, targetSkill)) {
    return "unsupported_substitution";
  }

  return "unsupported_substitution";
}

export function areRelatedButNonEquivalent(a: string, b: string): boolean {
  const na = (findTaxonomyEntry(a)?.canonical || a).toLowerCase();
  const nb = (findTaxonomyEntry(b)?.canonical || b).toLowerCase();
  if (na === nb) return false;

  const entryA = findTaxonomyEntry(a);
  if (entryA?.relatedButNotEquivalent.some((r) => r.toLowerCase() === nb)) {
    return true;
  }
  const entryB = findTaxonomyEntry(b);
  if (entryB?.relatedButNotEquivalent.some((r) => r.toLowerCase() === na)) {
    return true;
  }
  return false;
}
