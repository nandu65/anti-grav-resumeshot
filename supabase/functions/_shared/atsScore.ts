// Deterministic ATS scoring engine.
// Same input -> same output. Different (improved) resume -> different score.
// Used by the edge functions and, through src/lib/atsScore.ts, by the website.

const STOP = new Set([
  "the","a","an","and","or","of","to","in","for","on","with","by","at","as","is","are","be","this","that",
  "from","it","you","we","our","your","their","they","i","but","not","will","can","have","has","had","was",
  "were","into","more","than","such","also","any","all","each","other","its","these","those","may","most",
  "using","use","used","based","across","over","under","about","via","etc","per","up","out","new","work",
  "role","team","job","company","candidate","experience","years","year","strong","ability","including",
  "able","help","make","made","do","does","did","one","two","three",
  "required","require","requires","requirement","requirements","preferred","must","should","would","could","nice","plus","bonus",
  "senior","junior","responsible","responsibilities","responsibility","duties","description","position","title","looking","seeking",
  "hiring","hire","join","apply","candidates","applicants","applicant","ideal","excellent","good","great","well","knowledge",
  "understanding","familiarity","familiar","skills","skill","experienced","minimum","least","who","what","when","where","how","why",
  "within","between","while","both","every","many","much","very","own","day","days","week","month","full-time","part-time","full","part",
  "time","location","office","salary","benefits","equal","opportunity","employer","people","person","someone","world","best",
  // Everyday words that name no skill.
  "build","define","run","present","better","decisions","clear","like","ensure","provide","support","need","needs","want","take","give",
  "get","keep","improve","create","drive","deliver","closely","highly","related","relevant","similar","various","different","successful",
  "success","passionate","fast-paced","environment","opportunities","growing","leading","member","members","degree","bachelor","master",
  "remote","hybrid","onsite","on-site","india","bengaluru","bangalore","mumbai","delhi","gurgaon","gurugram","noida","pune","hyderabad",
  "chennai","kolkata","ahmedabad","london","singapore","dubai"
]);

const ACTION_VERBS = new Set([
  "led","built","launched","designed","developed","created","implemented","delivered","drove","managed",
  "owned","architected","scaled","optimized","optimised","reduced","increased","grew","improved","shipped",
  "automated","streamlined","negotiated","mentored","spearheaded","established","executed","initiated",
  "transformed","accelerated","generated","produced","analyzed","analysed","engineered","orchestrated",
  "championed","pioneered","achieved","exceeded","cut","saved","boosted","tripled","doubled",
  // Past forms that do not end in "ed".
  "wrote","ran","taught","sold","won","made","held","gave","kept","brought","took","found","met","spent","oversaw","rebuilt","rewrote",
  "set","put","dealt","sent","chose","spoke","undertook","became","bought","fed","spearhead",
  // Present forms, right for a current job.
  "lead","build","launch","design","develop","implement","deliver","drive","manage","own","architect","scale","optimize","optimise",
  "reduce","increase","grow","improve","automate","streamline","negotiate","mentor","establish","execute","transform","generate",
  "produce","analyze","analyse","engineer","coordinate","write","run","teach","sell","maintain","oversee","prepare","create","train",
  "plan","review","test","track","monitor","organize","organise","handle","conduct","research","supervise","clean","collect","define"
]);

/** "wrote", "cleaned" and "manage" open a line well; "responsible", "detailed" and "team" do not. */
const NOT_VERBS = new Set(["experienced","skilled","detailed","dedicated","motivated","advanced","certified","varied","talented","need","based","seed","speed"]);
function startsWithVerb(line: string): boolean {
  const word = line.replace(/^[-•*▪●·\s]+/, "").split(/[\s,]+/)[0]?.toLowerCase() || "";
  return ACTION_VERBS.has(word) || (/^[a-z-]{3,}ed$/.test(word) && !NOT_VERBS.has(word));
}

const MONTHS = ["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];
const DATE = "(?:([a-z]{3,9})\\.?,?\\s+|(\\d{1,2})[/.-])?((?:19|20)\\d{2})";
const RANGE = new RegExp(`${DATE}\\s*(?:-|–|—|to|until)\\s*(?:${DATE}|(present|current|now|today|till date|date|ongoing))`, "i");

/** Years worked, from the dates of the jobs. Overlapping jobs count once. */
function yearsWorked(resume: string, now = new Date()): number {
  const month = (name?: string, number?: string, fallback = 0) => {
    const i = name ? MONTHS.indexOf(name.slice(0, 3).toLowerCase()) : number ? Number(number) - 1 : fallback;
    return i >= 0 && i < 12 ? i : fallback;
  };
  const lines = resume.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const isHeading = (l: string) => l.split(/\s+/).length <= 4 && !/\d/.test(l) && !BULLET.test(l);
  const isWork = (l: string) => isHeading(l) && /\b(experience|employment|work history|career history|internships?)\b/i.test(l);
  const isOther = (l: string) => isHeading(l) && /^(education|academic.*|qualifications?|projects?|.*\bprojects|skills|.*\bskills|certifications?|awards?|achievements?|languages|interests|leadership.*|volunteer.*|activities|publications?|summary|profile|objective)\W*$/i.test(l);
  const hasWorkHeading = lines.some(isWork);
  let inWork = !hasWorkHeading;
  const worked = new Set<number>();
  for (const line of lines) {
    if (isWork(line)) { inWork = true; continue; }
    if (isOther(line)) { inWork = false; continue; }
    const m = inWork ? line.match(RANGE) : null;
    if (!m) continue;
    const from = Number(m[3]) * 12 + month(m[1], m[2]);
    const today = now.getFullYear() * 12 + now.getMonth();
    // "2019 - 2021" says nothing about months, so it counts as two years.
    const to = m[7] ? today : Math.min(today, Number(m[6]) * 12 + month(m[4], m[5], -1));
    if (to - from > 60 * 12) continue;
    for (let i = from; i <= to; i++) worked.add(i);
  }
  return Math.floor(worked.size / 12);
}

const BULLET = /^[-•*▪●·]/;

const SECTION_PATTERNS: { name: string; re: RegExp }[] = [
  { name: "summary",    re: /\b(summary|profile|objective|about\s+me)\b/i },
  { name: "experience", re: /\b(experience|employment|work\s+history|professional\s+experience)\b/i },
  { name: "education",  re: /\b(education|academic|qualifications)\b/i },
  { name: "skills",     re: /\b(skills|technical\s+skills|competencies|technologies|tech\s+stack)\b/i },
  { name: "projects",   re: /\b(projects|portfolio|selected\s+work)\b/i },
];

function tokens(s: string): string[] {
  return s.toLowerCase()
    .replace(/[^a-z0-9+#./\s-]/g, " ")
    .split(/\s+/)
    .map(t => t.replace(/^[^a-z0-9]+|[^a-z0-9+#]+$/g, ""))
    .filter(t => t.length > 2 && !STOP.has(t) && !/^[\d.,+-]+$/.test(t));
}

/** Whole-word search, so "ai" is not found in "maintain" or "java" in "javascript". */
function mentions(text: string, term: string): boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9+#])`, "i").test(text);
}

/** A skill or word is present in its singular or plural form. */
function hasWord(set: Set<string>, word: string): boolean {
  return set.has(word) || set.has(`${word}s`) || (word.length > 4 && word.endsWith("s") && set.has(word.slice(0, -1)));
}

function bigrams(toks: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < toks.length - 1; i++) {
    if (!STOP.has(toks[i]) && !STOP.has(toks[i + 1])) out.push(`${toks[i]} ${toks[i + 1]}`);
  }
  return out;
}

function freq(arr: string[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const x of arr) m.set(x, (m.get(x) || 0) + 1);
  return m;
}

export interface CategoryScore {
  key: string;
  label: string;
  score: number;   // earned
  max: number;     // weight
  detail: string;
}

export interface AtsScoreResult {
  ats_score: number;            // 0-100 weighted total
  recruiter_score: number;      // 0-100 separate signal
  breakdown: CategoryScore[];
  recommendations: string[];
  matched_keywords: string[];
  missing_top_keywords: string[];
}

/** `namedSkills`: skills from the advert that the resume lacks, when the caller knows them better than a word count does. */
export function computeAtsScore(resumeText: string, jdText: string, company = "", namedSkills: string[] = []): AtsScoreResult {
  const resume = resumeText || "";
  const jd = jdText || "";
  // The employer's own name is not something a resume should repeat.
  const companyWords = new Set(tokens(company));

  const rTokens = tokens(resume);
  const jTokens = tokens(jd).filter(t => !companyWords.has(t));
  const rSet = new Set(rTokens);
  const rBigramSet = new Set(bigrams(rTokens));

  const jFreq = freq(jTokens);
  const jBigrams = freq(bigrams(jTokens));

  // Top JD unigrams + meaningful bigrams
  const topUnigrams = [...jFreq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30);
  const topBigrams = [...jBigrams.entries()].filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1]).slice(0, 10);

  // ---------- 1. Keyword Match (35) ----------
  let kwEarned = 0;
  let kwWeightSum = 0;
  const matched: string[] = [];
  const missing: string[] = [];
  for (const [w, c] of topUnigrams) {
    const weight = Math.min(3, c); // diminishing
    kwWeightSum += weight;
    if (hasWord(rSet, w)) { kwEarned += weight; matched.push(w); } else { missing.push(w); }
  }
  for (const [bg, c] of topBigrams) {
    const weight = Math.min(2, c);
    kwWeightSum += weight;
    if (rBigramSet.has(bg)) { kwEarned += weight; matched.push(bg); } else { missing.push(bg); }
  }
  const keywordPct = kwWeightSum ? kwEarned / kwWeightSum : 0;
  const keywordScore = Math.round(keywordPct * 35);

  // ---------- 2. Skills Alignment (20) ----------
  const SKILL_HINTS = [
    "python","javascript","typescript","java","golang","rust","sql","nosql","react","node","aws","gcp",
    "azure","docker","kubernetes","terraform","figma","tableau","powerbi","excel","salesforce","hubspot",
    "jira","git","ci/cd","graphql","rest","api","ml","ai","llm","nlp","seo","sem","crm","erp","saas",
    "agile","scrum","kanban","linux","spark","hadoop","kafka","redis","postgres","mysql","mongodb",
    "power bi","dbt","looker","snowflake","airflow","pandas","a/b testing"
  ];
  const jdSkills = SKILL_HINTS.filter(s => mentions(jd, s));
  let skillsEarned = 0;
  if (jdSkills.length === 0) {
    // Fall back: top capitalised tokens in JD
    skillsEarned = 0.6; // neutral
  } else {
    const present = jdSkills.filter(s => mentions(resume, s)).length;
    skillsEarned = present / jdSkills.length;
  }
  const skillsScore = Math.round(skillsEarned * 20);

  // ---------- 3. Experience Relevance (15) ----------
  // Pull role-defining nouns from JD title-area + first 400 chars and check overlap with resume
  const jdHead = jd.slice(0, 600).toLowerCase();
  const headTokens = Array.from(new Set(tokens(jdHead))).slice(0, 25);
  const headHits = headTokens.filter(t => hasWord(rSet, t)).length;
  const headPct = headTokens.length ? headHits / headTokens.length : 0;
  // Years of experience signal
  const jdYearsMatch = jd.match(/(\d+)\+?\s*years?/i);
  const statedYears = resume.match(/(\d{1,2})\+?\s*years?\b(?=[^\n.]{0,40}\bexperience)/i);
  const haveYears = Math.max(yearsWorked(resume), statedYears ? Number(statedYears[1]) : 0);
  let yearsBoost = 0;
  if (jdYearsMatch) {
    const need = parseInt(jdYearsMatch[1], 10);
    yearsBoost = haveYears >= need ? 1 : haveYears / need;
  } else {
    yearsBoost = 0.7;
  }
  const expPct = headPct * 0.7 + yearsBoost * 0.3;
  const experienceScore = Math.round(expPct * 15);

  // ---------- 4. Resume Structure (10) ----------
  const sectionsFound = SECTION_PATTERNS.filter(p => p.re.test(resume)).map(p => p.name);
  const structPct = sectionsFound.length / SECTION_PATTERNS.length;
  const structureScore = Math.round(structPct * 10);

  // ---------- 5. Impact & Metrics (10) ----------
  // Results live in the bullet points. Years, dates and phone numbers are not results.
  const allLines = resume.split(/\n+/).map(l => l.trim()).filter(Boolean);
  const resultLines = allLines.some(l => BULLET.test(l)) ? allLines.filter(l => BULLET.test(l)) : allLines;
  const totalImpact = resultLines.reduce((sum, line) => sum + (line
    .replace(/\S+@\S+|https?:\/\/\S+/g, " ")
    .replace(/\+?\d[\d\s().-]{8,}\d/g, " ")
    .replace(/\b(19|20)\d{2}\b/g, " ")
    .match(/(?<![A-Za-z0-9])\d[\d,.]*/g) || []).length, 0);
  // Saturate around 10 results
  const impactPct = Math.min(1, totalImpact / 10);
  const impactScore = Math.round(impactPct * 10);

  // ---------- 6. Readability & Formatting (10) ----------
  const lines = resume.split(/\n+/).map(l => l.trim()).filter(Boolean);
  const bulletLines = lines.filter(l => BULLET.test(l));
  const bulletRatio = lines.length ? bulletLines.length / lines.length : 0;
  const avgBulletWords = bulletLines.length
    ? bulletLines.reduce((s, l) => s + l.split(/\s+/).length, 0) / bulletLines.length
    : 0;
  const verbStarts = bulletLines.filter(startsWithVerb).length;
  const verbRatio = bulletLines.length ? verbStarts / bulletLines.length : 0;
  const lengthOk = avgBulletWords >= 8 && avgBulletWords <= 28 ? 1 : 0.5;
  const readPct = Math.min(1, bulletRatio * 0.5 + verbRatio * 0.4 + lengthOk * 0.1);
  const readabilityScore = Math.round(readPct * 10);

  const breakdown: CategoryScore[] = [
    { key: "keywords",   label: "Keyword Match",       score: keywordScore,    max: 35, detail: `${matched.length} of ${topUnigrams.length + topBigrams.length} important JD terms found` },
    { key: "skills",     label: "Skills Alignment",    score: skillsScore,     max: 20, detail: jdSkills.length ? `${jdSkills.filter(s => mentions(resume, s)).length}/${jdSkills.length} JD skills present` : "No technical skills detected in JD" },
    { key: "experience", label: "Experience Relevance",score: experienceScore, max: 15, detail: `${headHits}/${headTokens.length} role terms aligned${jdYearsMatch ? `, ${haveYears} ${haveYears === 1 ? "year" : "years"} worked, ${jdYearsMatch[1]} asked for` : ""}` },
    { key: "structure",  label: "Resume Structure",    score: structureScore,  max: 10, detail: `${sectionsFound.length}/${SECTION_PATTERNS.length} core sections detected` },
    { key: "impact",     label: "Impact & Metrics",    score: impactScore,     max: 10, detail: `${totalImpact} quantified results detected` },
    { key: "readability",label: "Readability",         score: readabilityScore,max: 10, detail: `${bulletLines.length} bullets, ${Math.round(verbRatio * 100)}% verb-led` },
  ];

  const ats_score = Math.min(100, breakdown.reduce((s, c) => s + c.score, 0));

  // ---------- Recruiter appeal (separate 0-100) ----------
  const recruiter =
    Math.round(verbRatio * 35) +              // strong verbs
    Math.round(impactPct * 30) +              // metrics
    Math.round(structPct * 15) +              // sections
    Math.round(lengthOk * 10) +               // bullet length sanity
    Math.round(Math.min(1, matched.length / 12) * 10); // role vocabulary
  const recruiter_score = Math.max(0, Math.min(100, recruiter));

  // ---------- Recommendations ----------
  const recs: { score: number; text: string }[] = [];
  const toMention = (namedSkills.length ? namedSkills : missing).slice(0, 6);
  if (keywordPct < 0.7 && toMention.length) recs.push({ score: 35 - keywordScore, text: `If you have used them, mention: ${toMention.join(", ")}` });
  if (skillsEarned < 0.7) recs.push({ score: 20 - skillsScore, text: "List the tools from the job description that you have really used in your Skills section." });
  if (impactPct < 0.6)   recs.push({ score: 10 - impactScore, text: "Add real numbers to your bullets: how many, how often, how much time or money." });
  if (verbRatio < 0.7)   recs.push({ score: 8, text: "Start every bullet with a strong action verb (Led, Built, Launched, Reduced, Drove)." });
  if (structPct < 1)     recs.push({ score: 10 - structureScore, text: `Add missing sections: ${SECTION_PATTERNS.filter(p => !p.re.test(resume)).map(p => p.name).join(", ")}.` });
  if (avgBulletWords > 30) recs.push({ score: 5, text: "Tighten long bullets — keep them under 25 words for scannability." });
  if (avgBulletWords > 0 && avgBulletWords < 6) recs.push({ score: 5, text: "Expand sparse bullets — include the action, the how, and the result." });
  if (expPct < 0.6)      recs.push({ score: 15 - experienceScore, text: "Lead with experience that mirrors the target role's responsibilities." });

  const recommendations = recs
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map(r => r.text);

  if (recommendations.length === 0) {
    recommendations.push("Your resume is well-aligned. Continue refining wording for recruiter appeal and persuasive tone.");
  }

  return {
    ats_score,
    recruiter_score,
    breakdown,
    recommendations,
    matched_keywords: matched.slice(0, 30),
    missing_top_keywords: missing.slice(0, 15),
  };
}
