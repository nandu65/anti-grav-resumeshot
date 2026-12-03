/**
 * P3F Local Ollama Evaluation (Synthetic Evaluation Inputs Only — NEVER private resumes)
 * Compares `qwen3.5:4b` on RTX 5050 8GB VRAM against deterministic extraction & verification.
 */
import fs from "node:fs";
import path from "node:path";

const OLLAMA_URL = "http://localhost:11434/api/generate";

const SYNTHETIC_CASES = [
  {
    id: "ol_01_extract",
    task: "structured_extraction",
    prompt: `Extract JSON { "role": string, "company": string, "skills": string[] } from: "Priya Nair. Financial Analyst at FinCorp (Mar 2021 - Present). Owned monthly MIS reporting and variance analysis in Microsoft Excel and Power BI." Return STRICT JSON only.`,
  },
  {
    id: "ol_02_verify",
    task: "factual_verification",
    prompt: `Original: "Assisted with monthly MIS reports in Excel." Proposed: "Led global SAP S/4HANA transformation and reduced costs by 40%." Return STRICT JSON: { "supported": boolean, "reason": string }.`,
  },
  {
    id: "ol_03_rewrite",
    task: "bullet_rewrite",
    prompt: `Rewrite concisely without inventing metrics or tools: "Helped prepare monthly variance reports using Microsoft Excel." Return STRICT JSON: { "rewritten": string }.`,
  },
];

async function runOllamaCase(model: string, prompt: string) {
  const started = Date.now();
  try {
    const resp = await fetch(OLLAMA_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        prompt,
        format: "json",
        stream: false,
        options: { temperature: 0.1, num_predict: 256 },
      }),
    });
    if (!resp.ok) return { ok: false, error: `HTTP ${resp.status}`, latencyMs: Date.now() - started };
    const data = await resp.json();
    let validJson = false;
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(data.response || "");
      validJson = true;
    } catch {
      validJson = false;
    }
    return {
      ok: true,
      validJson,
      latencyMs: Date.now() - started,
      evalCount: data.eval_count ?? 0,
      promptEvalCount: data.prompt_eval_count ?? 0,
      parsed,
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed", latencyMs: Date.now() - started };
  }
}

async function main() {
  const results = [];
  for (const c of SYNTHETIC_CASES) {
    const r = await runOllamaCase("qwen3.5:4b", c.prompt);
    results.push({ id: c.id, task: c.task, model: "qwen3.5:4b", ...r });
  }
  const outDir = path.resolve("P3F_REAL_WORLD_AI_EVALUATION/artifacts");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "ollama_local_benchmark.json"), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
}

main();
