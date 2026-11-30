import { SKILL_TAXONOMY, type TaxonomySkill } from "./taxonomy";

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

export function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Bounded term regex verified from srbhr/Resume-Matcher:
 * Prevents matching 'C' inside 'CSS' or 'Go' inside 'Google'.
 */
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
  // Require case-sensitive uppercase or explicit programming context for C, R, Go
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
