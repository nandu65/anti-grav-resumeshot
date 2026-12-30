// Keeps AI rewrites honest. The model is asked to only reword; this checks that it did.
// No Deno or browser APIs, so the website and its tests can use the same rules.

/** Words that carry no claim of their own. */
const FILLER = new Set((
  "a an the and or of to in on at by for from with within into onto over under across through during between per via as than then " +
  "is are was were be been being has have had do does did it its this that these those which who whose where when while also both " +
  "i me my we our you your he she they their them his her not no any all each every other another such more most less very " +
  "using use used based new various several multiple including include included related following daily weekly monthly regular regularly " +
  "work works worked working role task tasks team job company"
).split(" "));

/** Plain verbs that describe the same action without making it bigger. */
const NEUTRAL_VERBS = new Set((
  "assist assisted assisting build built building carry carried complete completed completing compile compiled conduct conducted conducting " +
  "create created creating collect collected coordinate coordinated draft drafted edit edited gather gathered handle handled handling " +
  "help helped helping maintain maintained maintaining make made making organise organised organize organized organizing perform performed " +
  "performing prepare prepared preparing produce produced producing provide provided providing record recorded run ran running serve served " +
  "set support supported supporting take took track tracked tracking update updated updating write wrote written writing"
).split(" "));

/** Words that raise the claim: seniority, results, methods. Allowed only when the person wrote them. */
const CLAIM = [
  "lead", "led", "leader", "leadership", "leading", "head", "headed", "spearhead", "spearheaded", "manage", "managed", "managing", "manager", "oversee", "oversaw",
  "direct", "directed", "drive", "drove", "driving", "driven", "own", "owned", "ownership", "mentor", "mentored", "train", "trained", "supervise", "supervised",
  "orchestrate", "orchestrated", "pioneer", "pioneered", "champion", "championed", "architect", "architected", "transform", "transformed", "launch", "launched",
  "automate", "automated", "automating", "automation", "optimise", "optimised", "optimising", "optimize", "optimized", "optimizing", "optimization",
  "streamline", "streamlined", "streamlining", "increase", "increased", "increasing", "reduce", "reduced", "reducing", "improve", "improved", "improving",
  "improvement", "boost", "boosted", "accelerate", "accelerated", "enhance", "enhanced", "enhancing", "maximise", "maximize", "exceed", "exceeded", "achieve",
  "achieved", "award", "awarded", "expert", "expertise", "senior", "proven", "extensive", "advanced", "specialist", "certified", "strategic", "strategy",
  "predictive", "accuracy", "accurate", "efficiency", "efficient", "productivity", "scalable", "seamless", "stakeholder", "stakeholders", "cross-functional",
  "crossfunctional", "executive", "enterprise", "global", "revenue", "profit", "growth", "compliance", "machine", "learning", "ai",
];
const CLAIM_WORDS = new Set(CLAIM);

const NUMBER_WORDS: Record<string, string> = {
  two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10", eleven: "11", twelve: "12",
  dozen: "12", dozens: "dozens", hundreds: "hundreds", thousands: "thousands", millions: "millions", double: "2x", doubled: "2x", tripled: "3x", half: "half",
};

const plain = (text: string) => String(text ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/[‘’]/g, "'");

function words(text: string): string[] {
  return plain(text).toLowerCase().replace(/[^a-z0-9+#./'&\u00c0-\uffff-]+/g, " ").split(/\s+/)
    .map((w) => w.replace(/^[^a-z0-9\u00c0-\uffff]+|[^a-z0-9+#\u00c0-\uffff]+$/g, "").replace(/'s$/, ""))
    .filter(Boolean);
}

/** "report", "reports" and "reporting" count as the same word. */
function sameWord(a: string, b: string): boolean {
  if (a === b) return true;
  const short = Math.min(a.length, b.length);
  if (short < 4) return a.length > 2 && b.length > 2 && (a === `${b}s` || b === `${a}s` || a === `${b}es` || b === `${a}es`);
  let common = 0;
  while (common < short && a[common] === b[common]) common++;
  return common >= Math.max(4, short - 2) && Math.abs(a.length - b.length) <= 5;
}

const has = (list: string[], word: string) => list.some((w) => sameWord(w, word));

function numbers(text: string): string[] {
  const digits = (plain(text).match(/\d[\d,]*(?:\.\d+)?/g) || []).map((n) => n.replace(/,/g, "").replace(/\.0+$/, ""));
  const spelled = words(text).map((w) => NUMBER_WORDS[w]).filter(Boolean);
  return [...digits, ...spelled];
}

/** Tools, products and names: capitals inside a sentence, or marks such as C++ and Power-BI2. */
function names(text: string): string[] {
  const out: string[] = [];
  for (const sentence of plain(text).split(/[.!?;:•\n]+\s*/)) {
    sentence.trim().split(/[\s,()/]+/).forEach((raw, i) => {
      const word = raw.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9+#]+$/g, "").replace(/['’]s$/, "");
      if (word.length < 2) return;
      const looksNamed = /^[A-Z]{2,}/.test(word) || /[a-z][A-Z]/.test(word) || /[A-Za-z][+#]|[A-Za-z]\d/.test(word) || (i > 0 && /^[A-Z]/.test(word));
      if (looksNamed) out.push(word.toLowerCase());
    });
  }
  return out;
}

const PAST = new Set((
  "built wrote ran led made took kept held gave taught sold won grew drove oversaw brought found met spent rebuilt rewrote sent chose spoke"
).split(" "));
const isPast = (word = "") => PAST.has(word) || /[a-z]{2,}ed$/.test(word);

export interface FactCheckResult {
  ok: boolean;
  /** What the rewrite added, for logs. */
  added: string[];
}

/**
 * Is `rewrite` the same statement in better words?
 * `original` is the text it replaces, `jobAd` the advert the model was shown.
 */
export function checkRewrite(original: string, rewrite: string, jobAd = ""): FactCheckResult {
  const source = words(original);
  const next = words(rewrite);
  if (next.length === 0) return { ok: false, added: ["nothing left"] };

  const added = new Set<string>();
  // "Cleaned" must not become "Clean": it would say the person still does it.
  if (isPast(source[0]) && !isPast(next[0])) added.add("changed tense");
  const sourceNumbers = numbers(original);
  const nextNumbers = numbers(rewrite);
  nextNumbers.filter((n) => !sourceNumbers.includes(n)).forEach((n) => added.add(n));
  // A figure the person gave must not be lost either.
  if (sourceNumbers.some((n) => !nextNumbers.includes(n))) added.add("dropped a figure");
  names(rewrite).filter((n) => !has(source, n) && !NEUTRAL_VERBS.has(n)).forEach((n) => added.add(n));

  const advert = words(jobAd).filter((w) => w.length > 2 && !FILLER.has(w));
  const fresh: string[] = [];
  for (const word of new Set(next)) {
    if (FILLER.has(word) || NUMBER_WORDS[word] || /^\d/.test(word) || has(source, word)) continue;
    if (CLAIM_WORDS.has(word)) added.add(word);
    else if (!NEUTRAL_VERBS.has(word)) {
      if (advert.includes(word)) added.add(word);
      fresh.push(word);
    }
  }
  if (added.size === 0 && fresh.length > Math.max(2, Math.floor(source.length * 0.2))) fresh.forEach((w) => added.add(w));
  return { ok: added.size === 0, added: [...added] };
}

/**
 * Keep the sentences of a summary that the resume supports.
 * Unlike a bullet, a summary may draw on the whole resume.
 */
export function supportedSentences(summary: string, resume: string, jobAd = ""): string {
  const source = words(resume);
  const sourceNumbers = numbers(resume);
  const advert = words(jobAd).filter((w) => w.length > 2 && !FILLER.has(w));
  return plain(summary)
    .split(/(?<=[.!?])\s+(?=[A-Z0-9])/)
    .map((s) => s.trim())
    .filter((sentence) => {
      if (!sentence) return false;
      if (numbers(sentence).some((n) => !sourceNumbers.includes(n))) return false;
      if (names(sentence).some((n) => !has(source, n))) return false;
      return words(sentence).every((w) =>
        FILLER.has(w) || NEUTRAL_VERBS.has(w) || has(source, w) || !(CLAIM_WORDS.has(w) || advert.includes(w))
      );
    })
    .join(" ");
}

/** True when the text stands in the resume (layout and punctuation do not matter). */
export function appearsIn(text: string, resume: string): boolean {
  const needle = words(text);
  if (needle.length === 0) return false;
  return ` ${words(resume).join(" ")} `.includes(` ${needle.join(" ")} `);
}

const GENERIC = new Set((
  "ability able strong excellent good great required requirement requirements require preferred must should plus bonus senior junior lead hiring hire " +
  "responsibilities responsibility duties candidate candidates applicant applicants ideal looking seeking join office location salary benefits " +
  "experience experienced years year skills skill knowledge understanding familiarity degree bachelor bachelors master masters full-time part-time remote hybrid " +
  "day days week people person business environment opportunity opportunities description position title department details about"
).split(" "));

/** Keywords worth showing: in the advert, not in the resume, and naming an actual skill. */
export function realMissingKeywords(keywords: unknown, resume: string, jobAd: string, company = ""): string[] {
  if (!Array.isArray(keywords)) return [];
  const companyWords = words(company);
  const seen = new Set<string>();
  return keywords
    .map((k) => String(k ?? "").trim().replace(/^[^\w+#]+|[^\w+#)]+$/g, ""))
    .filter((keyword) => {
      const parts = words(keyword);
      const key = parts.join(" ");
      if (!key || seen.has(key)) return false;
      seen.add(key);
      if (parts.length > 5) return false;
      if (parts.every((p) => GENERIC.has(p) || FILLER.has(p) || companyWords.includes(p) || /^\d+$/.test(p))) return false;
      return appearsIn(keyword, jobAd) && !appearsIn(keyword, resume);
    });
}

export interface KeywordCount { keyword: string; jd_count: number; resume_count: number; importance: "high" | "medium" | "low" }

/** The model picks the keywords; the counting is done here so the numbers are right. */
export function keywordCounts(list: unknown, resume: string, jobAd: string, company = ""): KeywordCount[] {
  if (!Array.isArray(list)) return [];
  const count = (keyword: string, text: string) => (` ${words(text).join("  ")} `.split(` ${words(keyword).join("  ")} `).length - 1);
  const seen = new Set<string>();
  return list
    .map((k) => ({ keyword: String(k?.keyword ?? "").trim(), importance: k?.importance }))
    .filter(({ keyword }) => {
      const parts = words(keyword);
      const key = parts.join(" ");
      if (!key || seen.has(key) || parts.length > 5) return false;
      seen.add(key);
      return !parts.every((p) => GENERIC.has(p) || FILLER.has(p) || words(company).includes(p)) && appearsIn(keyword, jobAd);
    })
    .map(({ keyword, importance }) => ({
      keyword,
      jd_count: count(keyword, jobAd),
      resume_count: count(keyword, resume),
      importance: importance === "high" || importance === "low" ? importance : "medium",
    }));
}

export interface BulletRewrite { original: string; improved: string }

/** Only rewrites of bullets that exist, that say the same thing, and that actually changed. */
export function truthfulBullets(rewrites: unknown, resume: string, jobAd: string): BulletRewrite[] {
  if (!Array.isArray(rewrites)) return [];
  return rewrites
    .filter((r): r is BulletRewrite => typeof r?.original === "string" && typeof r?.improved === "string")
    .filter((r) => appearsIn(r.original, resume))
    .filter((r) => words(r.original).join(" ") !== words(r.improved).join(" "))
    .filter((r) => checkRewrite(r.original, r.improved, jobAd).ok);
}

/** Rules added to every prompt that rewrites a person's text. */
export const TRUTH_RULES = `REWRITING RULES (each rewrite is checked by software and thrown away if it breaks one):
- Say the same thing in clearer, tighter words. Keep every number, date, name and tool exactly as written.
- Never add a number, percentage, result, tool, skill, product, method or audience the original line does not mention, even if the job advert asks for it or the resume mentions it elsewhere.
- Never make the claim bigger: no "led", "managed", "optimized", "automated", "improved", "strategic", "stakeholders", "cross-functional", "expert" or similar unless the original line says so.
- Do not finish a line with an invented purpose or outcome ("to improve efficiency", "ensuring accuracy").
- Good changes: start with the verb, remove "responsible for", "helped to", "worked on", first person and filler, fix grammar, split a run-on line.
- Keep the tense of each line: "Built" stays "Built", never "Build".
- If a line is already clear, return it unchanged.`;
