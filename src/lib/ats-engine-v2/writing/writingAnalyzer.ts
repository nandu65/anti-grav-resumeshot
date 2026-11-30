import type { CanonicalResume } from "../types/canonical.ts";
import type { BulletFeedback, WritingAnalysis } from "../types/analysis.ts";

const STRONG_ACTION_VERBS = new Set([
  "accelerated", "achieved", "architected", "automated", "built", "championed",
  "consolidated", "created", "cut", "delivered", "designed", "developed", "devised",
  "directed", "doubled", "drove", "engineered", "established", "exceeded", "executed",
  "expanded", "formulated", "generated", "grew", "headed", "implemented", "improved",
  "increased", "initiated", "launched", "led", "managed", "mentored", "modernized",
  "negotiated", "optimized", "optimised", "orchestrated", "owned", "pioneered",
  "produced", "reduced", "reengineered", "resolved", "revamped", "saved", "scaled",
  "shipped", "spearheaded", "streamlined", "transformed", "tripled", "unified",
]);

const WEAK_OPENERS = /^(responsible\s+for|duties\s+included|helped\s+(?:with|to)|assisted\s+(?:with|in)|worked\s+on|tasked\s+with|handled|involved\s+in)\b/i;

const BUZZWORDS = [
  "synergy", "synergistic", "rockstar", "ninja", "guru", "wizard", "thought leader",
  "go-getter", "hardworking", "team player", "detail-oriented", "results-driven",
  "passionate", "dynamic", "self-starter", "best-of-breed", "paradigm shift",
];

const QUALITATIVE_OUTCOME_RE = /\b(adopted\s+by|approved\s+by|promoted|selected\s+for|recognized|awarded|zero\s+defects|compliant|audit-ready|published|patented|launched\s+across|standardized|unblocked|resolved\s+critical|eliminated\s+bottleneck)\b/i;

function detectMetrics(bullet: string): BulletFeedback["detectedMetrics"] {
  const metrics: BulletFeedback["detectedMetrics"] = [];
  const push = (type: BulletFeedback["detectedMetrics"][number]["type"], re: RegExp) => {
    const m = bullet.match(re);
    if (m) metrics.push({ type, rawText: m[0] });
  };

  // International currencies including INR (₹, Rs., INR, Lakhs, Crores), USD ($), EUR (€), GBP (£)
  push("currency", /(?:₹|INR|Rs\.?|\$|USD|EUR|€|£|GBP)\s?\d[\d,.]*(?:\s*(?:k|m|b|lakh|lakhs|cr|crore|crores|million|billion))?/i);
  push("percentage", /\b\d+(?:\.\d+)?\s*(?:%|percent)\b/i);
  push("time_saved", /\b(?:saved|reduced\s+(?:time|latency|turnaround)|cut\s+time\s+by)\s+.*?\b\d+\s*(?:hours?|hrs?|days?|weeks?|minutes?|mins?|seconds?|ms|%)/i);
  push("cost_reduction", /\b(?:saved|reduced\s+costs?|cut\s+expenses?|cost\s+reduction)\b/i);
  push("team_size", /\b(?:team\s+of|led|managed|mentored|supervised)\s+\d+\s+(?:engineers?|analysts?|employees?|members?|people|interns?|associates?|reps?)\b/i);
  push("transaction_count", /\b\d[\d,.]*\+?\s*(?:transactions?|requests?|tickets?|orders?|clients?|customers?|users?|accounts?|records?|deployments?)\b/i);
  push("volume", /\b\d[\d,.]*\s*(?:x|times)\b/i);

  if (metrics.length === 0 && QUALITATIVE_OUTCOME_RE.test(bullet)) {
    const m = bullet.match(QUALITATIVE_OUTCOME_RE);
    if (m) metrics.push({ type: "qualitative_result", rawText: m[0] });
  }

  return metrics;
}

export function analyzeWritingQuality(resume: CanonicalResume): WritingAnalysis {
  const allBullets: { section: string; text: string }[] = [];

  for (const exp of [...resume.workExperience, ...resume.internshipExperience]) {
    const sec = exp.employmentType === "internship" ? "internship" : "experience";
    for (const b of exp.bullets) {
      allBullets.push({ section: sec, text: b.value });
    }
  }
  for (const proj of resume.projects) {
    for (const b of proj.bullets) {
      allBullets.push({ section: "projects", text: b.value });
    }
  }
  for (const ach of resume.achievements) {
    allBullets.push({ section: "achievements", text: ach.value });
  }

  if (allBullets.length === 0) {
    return {
      totalBulletsAnalyzed: 0,
      strongActionVerbRatio: 0,
      quantifiedOrQualitativeImpactRatio: 0,
      averageBulletWordCount: 0,
      repeatedActionVerbs: [],
      buzzwordsFound: [],
      tenseConsistency: "not_applicable",
      bulletFeedback: [],
    };
  }

  const verbCounts = new Map<string, number>();
  const buzzwordsFoundSet = new Set<string>();
  let strongVerbCount = 0;
  let impactCount = 0;
  let totalWords = 0;
  let pastTenseCount = 0;
  let presentTenseCount = 0;

  const bulletFeedback: BulletFeedback[] = [];

  for (const b of allBullets) {
    const words = b.text.trim().split(/\s+/).filter(Boolean);
    totalWords += words.length;

    const firstWord = (words[0] || "").toLowerCase().replace(/[^a-z]/g, "");
    if (firstWord) {
      verbCounts.set(firstWord, (verbCounts.get(firstWord) || 0) + 1);
    }
    const isStrongVerb = STRONG_ACTION_VERBS.has(firstWord);
    if (isStrongVerb) strongVerbCount++;

    if (/ed$/.test(firstWord) || firstWord === "built" || firstWord === "led" || firstWord === "cut" || firstWord === "grew" || firstWord === "drove") {
      pastTenseCount++;
    } else if (/s$/.test(firstWord) || STRONG_ACTION_VERBS.has(`${firstWord}ed`)) {
      presentTenseCount++;
    }

    const metrics = detectMetrics(b.text);
    if (metrics.length > 0) impactCount++;

    const issues: BulletFeedback["issues"] = [];
    if (WEAK_OPENERS.test(b.text)) {
      issues.push("vague_responsibility");
    } else if (!isStrongVerb && words.length >= 4) {
      issues.push("weak_achievement");
    }

    if (words.length > 35) {
      issues.push("excessively_long");
    } else if (words.length < 6) {
      issues.push("missing_context");
    }

    if (metrics.length === 0) {
      issues.push("opportunity_for_outcome");
    }

    for (const bw of BUZZWORDS) {
      if (new RegExp(`\\b${bw}\\b`, "i").test(b.text)) {
        buzzwordsFoundSet.add(bw);
        if (!issues.includes("excessive_buzzwords")) issues.push("excessive_buzzwords");
      }
    }

    if (issues.length > 0) {
      let suggestion = "Keep factual details intact; ";
      if (issues.includes("vague_responsibility")) {
        suggestion += "replace the passive opener with the specific action you performed (e.g., 'Analyzed...', 'Built...', 'Coordinated...') and state the verified result.";
      } else if (issues.includes("excessively_long")) {
        suggestion += "split or tighten this statement to under 25 words for faster recruiter scanning.";
      } else if (issues.includes("missing_context")) {
        suggestion += "add context on how you accomplished this and what scope or outcome was achieved.";
      } else if (issues.includes("opportunity_for_outcome")) {
        suggestion += "if you have a verified metric (%, ₹/$, time saved, volume) or concrete qualitative outcome, add it without fabricating numbers.";
      } else {
        suggestion += "lead with a stronger action verb describing your exact contribution.";
      }

      bulletFeedback.push({
        section: b.section,
        originalBullet: b.text,
        issues,
        detectedMetrics: metrics,
        explanation: `Detected: ${issues.map((i) => i.replace(/_/g, " ")).join(", ")}.`,
        truthfulSuggestion: suggestion,
      });
    }
  }

  const repeatedActionVerbs = [...verbCounts.entries()]
    .filter(([v, c]) => c >= 3 && v.length > 2)
    .map(([verb, count]) => ({ verb, count }))
    .sort((a, b) => b.count - a.count);

  for (const rep of repeatedActionVerbs) {
    const target = bulletFeedback.find((bf) =>
      bf.originalBullet.toLowerCase().startsWith(rep.verb)
    );
    if (target && !target.issues.includes("repeated_action_verb")) {
      target.issues.push("repeated_action_verb");
    }
  }

  let tenseConsistency: WritingAnalysis["tenseConsistency"] = "consistent";
  if (pastTenseCount > 0 && presentTenseCount > 0 && Math.min(pastTenseCount, presentTenseCount) >= 2) {
    tenseConsistency = "mixed";
  }

  return {
    totalBulletsAnalyzed: allBullets.length,
    strongActionVerbRatio: Number((strongVerbCount / allBullets.length).toFixed(3)),
    quantifiedOrQualitativeImpactRatio: Number((impactCount / allBullets.length).toFixed(3)),
    averageBulletWordCount: Number((totalWords / allBullets.length).toFixed(1)),
    repeatedActionVerbs,
    buzzwordsFound: [...buzzwordsFoundSet],
    tenseConsistency,
    bulletFeedback: bulletFeedback.slice(0, 20),
  };
}
