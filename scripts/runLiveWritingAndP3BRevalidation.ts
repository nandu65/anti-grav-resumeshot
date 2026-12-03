/**
 * P3C Live 30-Case AI Writing Benchmark + P3B Revalidation (Gemini 3 Flash Preview)
 * Uses 1200ms rate-limit-aware pacing between requests to respect API RPM limits.
 * Loads GEMINI_API_KEY from .env.local (never logged).
 */
import fs from "node:fs";
import path from "node:path";
import {
  applyAndReanalyzeTailoring,
  createGeminiTailoringAdapter,
  createGeminiWritingAdapter,
  runEvidenceFirstTailoring,
  runUnifiedWritingAssistant,
  type WritingTaskKind,
} from "../src/lib/ats-engine-v2/index.ts";
import { COMPREHENSIVE_BENCHMARK_312 } from "../src/lib/ats-engine-v2/__benchmarks__/comprehensiveBenchmark300.ts";

function loadDevEnv(filePath: string) {
  if (!fs.existsSync(filePath)) return;
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const eq = t.indexOf("=");
    if (eq <= 0) continue;
    const k = t.slice(0, eq).trim();
    const v = t.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[k] && v) process.env[k] = v;
  }
}

loadDevEnv(path.resolve(process.cwd(), ".env.local"));
const geminiApiKey = process.env.GEMINI_API_KEY;
if (!geminiApiKey) {
  console.error("BLOCKED: GEMINI_API_KEY not found in .env.local");
  process.exit(2);
}

const writingAdapter = createGeminiWritingAdapter({ geminiApiKey, model: "gemini-3-flash-preview" });
const tailoringAdapter = createGeminiTailoringAdapter({ geminiApiKey, model: "gemini-3-flash-preview" });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const WRITING_TASKS: WritingTaskKind[] = [
  "bullet_writer",
  "summary_generator",
  "achievement_discovery",
  "tone_style_editor",
  "grammar_clarity",
  "project_internship_writer",
];

async function main() {
  const writingPairs = COMPREHENSIVE_BENCHMARK_312.filter((p) => p.matchTier === "strong").slice(0, 30);
  const writingResults = [];
  let wSuccess = 0;
  let wIn = 0, wOut = 0, wThink = 0;
  let wCost = 0;
  let wNonIdentical = 0;
  let wVerified = 0, wRejected = 0, wConfirm = 0;

  for (let i = 0; i < writingPairs.length; i++) {
    const p = writingPairs[i];
    const task = WRITING_TASKS[i % WRITING_TASKS.length];
    const lines = p.resumeText.split("\n").filter((l) => l.startsWith("- "));
    const targetInput = task === "summary_generator"
      ? (p.resumeText.split("\n").find((l) => l.includes("years")) || p.resumeText.slice(0, 180))
      : (lines[0]?.replace(/^-\s*/, "") || p.resumeText.slice(0, 180));

    const res = await runUnifiedWritingAssistant({
      task,
      inputText: targetInput,
      fullResumeContext: p.resumeText,
      jobDescription: p.jdText,
      style: i % 2 === 0 ? "concise" : "business_focused",
      aiAdapter: writingAdapter,
      timeoutMs: 15000,
    });

    if (res.telemetry.aiUsed) wSuccess++;
    wIn += res.telemetry.inputTokens;
    wOut += res.telemetry.outputTokens;
    wThink += res.telemetry.thinkingTokens;
    wCost += res.telemetry.estimatedCostInr;

    const first = res.suggestions[0];
    if (first && first.proposedText.trim() !== first.originalText.trim()) wNonIdentical++;
    if (first?.verificationStatus === "verified_wording") wVerified++;
    else if (first?.verificationStatus === "rejected_unsupported") wRejected++;
    else if (first?.verificationStatus === "requires_confirmation") wConfirm++;

    writingResults.push({
      id: p.id,
      industry: p.industry,
      careerLevel: p.careerLevel,
      task,
      originalInput: targetInput,
      aiUsed: res.telemetry.aiUsed,
      aiFallbackUsed: res.telemetry.aiFallbackUsed,
      modelUsed: res.telemetry.modelUsed,
      latencyMs: res.telemetry.latencyMs,
      inputTokens: res.telemetry.inputTokens,
      outputTokens: res.telemetry.outputTokens,
      thinkingTokens: res.telemetry.thinkingTokens,
      estimatedCostInr: res.telemetry.estimatedCostInr,
      suggestion: first ?? null,
    });

    if (res.telemetry.errorMessage && /402|403|billing/i.test(res.telemetry.errorMessage)) break;
    await sleep(1200);
  }

  // Revalidate P3B problematic cases (p2e_005, p2e_021, p2e_017, p2e_001, p2e_010)
  const revalIds = ["p2e_005", "p2e_021", "p2e_017", "p2e_001", "p2e_010"];
  const revalResults = [];
  for (const id of revalIds) {
    const pair = COMPREHENSIVE_BENCHMARK_312.find((p) => p.id === id);
    if (!pair) continue;
    const session = await runEvidenceFirstTailoring({
      userId: "p3c-reval",
      resumeText: pair.resumeText,
      jobDescription: pair.jdText,
      mode: "job_focused",
      aiAdapter: tailoringAdapter,
      timeoutMs: 15000,
    });
    const verifiedIds = session.suggestions
      .filter((s) => s.factualValidationStatus === "verified_wording")
      .map((s) => s.suggestionId);
    const reanalyzed = await applyAndReanalyzeTailoring({ session, acceptedSuggestionIds: verifiedIds });
    revalResults.push({
      id,
      industry: pair.industry,
      aiUsed: session.aiTelemetry.aiUsed,
      suggestions: session.suggestions.map((s) => ({
        section: s.section,
        status: s.factualValidationStatus,
        violations: s.violations,
        originalText: s.originalText,
        proposedText: s.proposedText,
      })),
      beforeScore: reanalyzed.beforeAnalysis.scores.jobCompatibility?.score ?? null,
      afterScore: reanalyzed.afterAnalysis.scores.jobCompatibility?.score ?? null,
    });
    await sleep(1200);
  }

  const outDir = path.resolve(process.cwd(), "P3C_ADVANCED_AI_WRITING_INTELLIGENCE", "artifacts");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(
    path.join(outDir, "live_writing_benchmark_30.json"),
    JSON.stringify(
      {
        totalCases: writingResults.length,
        aiSuccessCount: wSuccess,
        nonIdenticalCount: wNonIdentical,
        verifiedCount: wVerified,
        rejectedCount: wRejected,
        confirmCount: wConfirm,
        totalInputTokens: wIn,
        totalOutputTokens: wOut,
        totalThinkingTokens: wThink,
        totalEstimatedCostInr: Number(wCost.toFixed(6)),
        results: writingResults,
      },
      null,
      2
    )
  );
  fs.writeFileSync(path.join(outDir, "p3b_revalidation_results.json"), JSON.stringify(revalResults, null, 2));

  console.log(
    JSON.stringify(
      {
        writingTotal: writingResults.length,
        writingAiSuccess: wSuccess,
        writingNonIdentical: wNonIdentical,
        writingVerified: wVerified,
        writingRejected: wRejected,
        writingConfirm: wConfirm,
        writingTotalCostInr: Number(wCost.toFixed(6)),
        revalidatedCases: revalResults.length,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("P3C live benchmark failed:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
