/**
 * P3B Live 30-Case Evidence-Based Tailoring Benchmark (Gemini 3 Flash Preview)
 * Loads GEMINI_API_KEY from .env.local (never logged) and saves sanitized results
 * to P3B_ADVANCED_RESUME_TAILORING/artifacts/live_tailoring_benchmark_30.json.
 */
import fs from "node:fs";
import path from "node:path";
import { COMPREHENSIVE_BENCHMARK_312 } from "../src/lib/ats-engine-v2/__benchmarks__/comprehensiveBenchmark300.ts";
import {
  applyAndReanalyzeTailoring,
  createGeminiTailoringAdapter,
  runEvidenceFirstTailoring,
} from "../src/lib/ats-engine-v2/index.ts";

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

const adapter = createGeminiTailoringAdapter({ geminiApiKey, model: "gemini-3-flash-preview" });

// Select 30 diverse pairs (strong & moderate) spanning industries and career levels
const TARGET_IND = new Set([
  "Finance & Accounting",
  "Banking Operations",
  "Investment Banking",
  "Consulting",
  "Marketing",
  "Sales",
  "HR",
  "Operations",
  "Supply Chain",
  "Software Engineering",
  "Data Science",
  "Business Analytics",
  "Healthcare",
  "Legal",
]);

const selected = COMPREHENSIVE_BENCHMARK_312.filter(
  (p) => (p.matchTier === "strong" || p.matchTier === "moderate") && TARGET_IND.has(p.industry)
).slice(0, 30);

async function main() {
  const results = [];
  let totalIn = 0;
  let totalOut = 0;
  let totalThink = 0;
  let totalCostInr = 0;
  let totalVerified = 0;
  let totalConfirm = 0;
  let totalRejected = 0;
  let aiSuccessCount = 0;

  for (let i = 0; i < selected.length; i++) {
    const pair = selected[i];
    const t0 = Date.now();
    const session = await runEvidenceFirstTailoring({
      userId: "p3b-live-bench",
      resumeText: pair.resumeText,
      jobDescription: pair.jdText,
      mode: i % 3 === 0 ? "light" : i % 3 === 1 ? "job_focused" : "comprehensive",
      aiAdapter: adapter,
      timeoutMs: 12000,
    });

    if (session.aiTelemetry.aiUsed) aiSuccessCount++;
    totalIn += session.aiTelemetry.inputTokens;
    totalOut += session.aiTelemetry.outputTokens;
    totalThink += session.aiTelemetry.thinkingTokens;
    totalCostInr += session.aiTelemetry.estimatedCostInr;

    const verifiedIds = session.suggestions
      .filter((s) => s.factualValidationStatus === "verified_wording")
      .map((s) => s.suggestionId);
    const confirmCount = session.suggestions.filter((s) => s.factualValidationStatus === "requires_confirmation").length;
    const rejectedCount = session.suggestions.filter((s) => s.factualValidationStatus === "rejected_unsupported").length;
    totalVerified += verifiedIds.length;
    totalConfirm += confirmCount;
    totalRejected += rejectedCount;

    const reanalyzed = await applyAndReanalyzeTailoring({
      session,
      acceptedSuggestionIds: verifiedIds,
      userId: "p3b-live-bench",
    });

    results.push({
      id: pair.id,
      industry: pair.industry,
      careerLevel: pair.careerLevel,
      matchTier: pair.matchTier,
      mode: session.mode,
      endToEndMs: Date.now() - t0,
      aiLatencyMs: session.aiTelemetry.latencyMs,
      aiUsed: session.aiTelemetry.aiUsed,
      aiFallbackUsed: session.aiTelemetry.aiFallbackUsed,
      modelUsed: session.aiTelemetry.modelUsed,
      inputTokens: session.aiTelemetry.inputTokens,
      outputTokens: session.aiTelemetry.outputTokens,
      thinkingTokens: session.aiTelemetry.thinkingTokens,
      estimatedCostInr: session.aiTelemetry.estimatedCostInr,
      suggestionCount: session.suggestions.length,
      verifiedCount: verifiedIds.length,
      confirmCount,
      rejectedCount,
      beforeScore: reanalyzed.beforeAnalysis.scores.jobCompatibility?.score ?? null,
      afterScore: reanalyzed.afterAnalysis.scores.jobCompatibility?.score ?? null,
      beforeRq: reanalyzed.beforeAnalysis.scores.recruiterQuality?.score ?? null,
      afterRq: reanalyzed.afterAnalysis.scores.recruiterQuality?.score ?? null,
      suggestions: session.suggestions.map((s) => ({
        id: s.suggestionId,
        section: s.section,
        originalText: s.originalText,
        proposedText: s.proposedText,
        status: s.factualValidationStatus,
        violations: s.violations,
      })),
    });

    // Stop early on unexpected quota/billing errors
    if (session.aiTelemetry.errorMessage && /402|403|billing|quota/i.test(session.aiTelemetry.errorMessage)) {
      console.error("Stopping benchmark due to quota/billing error:", session.aiTelemetry.errorMessage);
      break;
    }
  }

  const outDir = path.resolve(process.cwd(), "P3B_ADVANCED_RESUME_TAILORING", "artifacts");
  fs.mkdirSync(outDir, { recursive: true });
  const summary = {
    totalCases: results.length,
    aiSuccessCount,
    totalInputTokens: totalIn,
    totalOutputTokens: totalOut,
    totalThinkingTokens: totalThink,
    totalEstimatedCostInr: Number(totalCostInr.toFixed(6)),
    totalSuggestions: totalVerified + totalConfirm + totalRejected,
    verifiedWordingCount: totalVerified,
    requiresConfirmationCount: totalConfirm,
    rejectedUnsupportedCount: totalRejected,
    results,
  };
  fs.writeFileSync(path.join(outDir, "live_tailoring_benchmark_30.json"), JSON.stringify(summary, null, 2));
  console.log(
    JSON.stringify(
      {
        totalCases: summary.totalCases,
        aiSuccessCount: summary.aiSuccessCount,
        totalInputTokens: summary.totalInputTokens,
        totalOutputTokens: summary.totalOutputTokens,
        totalThinkingTokens: summary.totalThinkingTokens,
        totalEstimatedCostInr: summary.totalEstimatedCostInr,
        totalSuggestions: summary.totalSuggestions,
        verifiedWordingCount: summary.verifiedWordingCount,
        requiresConfirmationCount: summary.requiresConfirmationCount,
        rejectedUnsupportedCount: summary.rejectedUnsupportedCount,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("Benchmark failed:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
