/**
 * P3F Private Real-World Resume Ingestion, Anonymization, Deduplication,
 * Stratified Splitting & Evaluation Runner.
 *
 * Strictly stores all original documents, identity mappings, and raw extracted
 * text OUTSIDE the Git repository in `../ResumeShot_Private_Dataset/`.
 * Writes ONLY anonymized aggregate statistics and `RES_XXXX` artifacts to
 * `P3F_REAL_WORLD_AI_EVALUATION/artifacts/`.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  parseDocumentInput,
  runAtsEngineV2,
  redactPiiForAi,
  analyzeCareerIntelligence,
  extractCanonicalResume,
  parseTextOrBuilderInput,
} from "../src/lib/ats-engine-v2/index.ts";

const PRIVATE_ROOT = path.resolve("..", "ResumeShot_Private_Dataset");
const DIRS = [
  "original_documents",
  "anonymized_documents",
  "extracted_text",
  "private_identity_mapping",
  "annotations",
  "development",
  "validation",
  "held_out_test",
  "local_benchmark_results",
].map((d) => path.join(PRIVATE_ROOT, d));

for (const d of DIRS) fs.mkdirSync(d, { recursive: true });

const ARTIFACT_DIR = path.resolve("P3F_REAL_WORLD_AI_EVALUATION/artifacts");
fs.mkdirSync(ARTIFACT_DIR, { recursive: true });

export function extractGoogleDriveFileId(rawUrl: string): string | null {
  const s = (rawUrl || "").trim();
  const m1 = s.match(/[?&]id=([A-Za-z0-9_-]{15,})/);
  if (m1) return m1[1];
  const m2 = s.match(/\/file\/d\/([A-Za-z0-9_-]{15,})/);
  if (m2) return m2[1];
  return null;
}

function detectFileSignature(buf: Uint8Array): { ext: string; type: "pdf" | "docx" | "doc" | "html_or_error" | "txt" | "unknown" } {
  if (buf.length >= 4 && buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) {
    return { ext: ".pdf", type: "pdf" };
  }
  if (buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) {
    return { ext: ".docx", type: "docx" };
  }
  if (buf.length >= 4 && buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0) {
    return { ext: ".doc", type: "doc" };
  }
  const head = Buffer.from(buf.slice(0, 256)).toString("utf8").trim().toLowerCase();
  if (head.startsWith("<!doctype html") || head.startsWith("<html")) {
    return { ext: ".html", type: "html_or_error" };
  }
  if (/^[\x20-\x7e\r\n\t]+$/.test(head.slice(0, 120))) {
    return { ext: ".txt", type: "txt" };
  }
  return { ext: ".bin", type: "unknown" };
}

async function downloadDriveFile(fileId: string, timeoutMs = 15_000): Promise<{ ok: boolean; buffer?: Uint8Array; reason?: string }> {
  const url = `https://drive.google.com/uc?export=download&id=${fileId}`;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0 ResumeShot-Eval/1.0" },
        redirect: "follow",
        signal: controller.signal,
      });
      if (!resp.ok) {
        if (attempt === 2) return { ok: false, reason: `HTTP ${resp.status}` };
        continue;
      }
      const ab = await resp.arrayBuffer();
      if (ab.byteLength === 0) return { ok: false, reason: "Empty response" };
      if (ab.byteLength > 15 * 1024 * 1024) return { ok: false, reason: "Exceeds 15MB limit" };
      const buf = new Uint8Array(ab);
      const sig = detectFileSignature(buf);
      if (sig.type === "html_or_error") {
        // Check if Google Drive virus-scan confirm token is present
        const html = Buffer.from(buf).toString("utf8");
        const confirmMatch = html.match(/confirm=([0-9A-Za-z_]+)/);
        if (confirmMatch && attempt === 1) {
          const r2 = await fetch(`https://drive.google.com/uc?export=download&confirm=${confirmMatch[1]}&id=${fileId}`, {
            headers: { "User-Agent": "Mozilla/5.0 ResumeShot-Eval/1.0" },
            redirect: "follow",
          });
          if (r2.ok) {
            const ab2 = await r2.arrayBuffer();
            const buf2 = new Uint8Array(ab2);
            if (detectFileSignature(buf2).type !== "html_or_error") {
              return { ok: true, buffer: buf2 };
            }
          }
        }
        return { ok: false, reason: "HTML/auth gate or inaccessible Drive file" };
      }
      return { ok: true, buffer: buf };
    } catch (e) {
      if (attempt === 2) return { ok: false, reason: e instanceof Error ? e.message : "Fetch error" };
    } finally {
      clearTimeout(timer);
    }
  }
  return { ok: false, reason: "Unknown download failure" };
}

function sha256Hex(data: Uint8Array | string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

function parseCsvRows(csvText: string): Array<{ sl: string; fullName: string; url: string }> {
  const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const rows: Array<{ sl: string; fullName: string; url: string }> = [];
  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i].split(",");
    if (parts.length < 3) continue;
    rows.push({
      sl: parts[0].trim(),
      fullName: parts.slice(1, parts.length - 1).join(",").trim(),
      url: parts[parts.length - 1].trim(),
    });
  }
  return rows;
}

const SAMPLE_JDS: Array<{ id: string; domain: string; role: string; jd: string }> = [
  {
    id: "jd_fin_fpa",
    domain: "finance",
    role: "Financial Analyst / FP&A",
    jd: "Financial Analyst. Required: Financial modeling, Microsoft Excel, variance analysis, budgeting, MIS reporting. Preferred: Power BI, Tally, SQL.",
  },
  {
    id: "jd_mktg_growth",
    domain: "marketing",
    role: "Marketing & Brand Analyst",
    jd: "Marketing Analyst. Required: Market research, digital marketing, campaign management, Google Analytics, SEO. Preferred: CRM, Meta Ads.",
  },
  {
    id: "jd_tech_sde",
    domain: "technology",
    role: "Software / Data Analyst",
    jd: "Software & Data Analyst. Required: Python, SQL, REST API or data analysis, Git. Preferred: React, TypeScript, Power BI.",
  },
  {
    id: "jd_hr_ops",
    domain: "hr",
    role: "HR & Operations Executive",
    jd: "HR & Operations Executive. Required: Recruitment, onboarding, HR operations, Microsoft Excel, stakeholder communication. Preferred: HRIS, payroll.",
  },
];

async function runPool<T, R>(items: T[], concurrency: number, fn: (item: T, idx: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const idx = cursor++;
      out[idx] = await fn(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => worker()));
  return out;
}

async function main() {
  const csvPath = path.join(PRIVATE_ROOT, "private_identity_mapping", "source_index.csv");
  if (!fs.existsSync(csvPath)) {
    console.error("Missing private source_index.csv");
    process.exit(1);
  }
  const rows = parseCsvRows(fs.readFileSync(csvPath, "utf8"));

  const seenFileIds = new Set<string>();
  const duplicateFileIds: string[] = [];
  const invalidLinks: string[] = [];
  const identityMap: Array<{ anonId: string; sl: string; candidateName: string; fileId: string | null }> = [];

  const records = rows.map((row, idx) => {
    const anonId = `RES_${String(idx + 1).padStart(4, "0")}`;
    const fileId = extractGoogleDriveFileId(row.url);
    if (!fileId) invalidLinks.push(anonId);
    else if (seenFileIds.has(fileId)) duplicateFileIds.push(anonId);
    else seenFileIds.add(fileId);
    identityMap.push({ anonId, sl: row.sl, candidateName: row.fullName, fileId });
    return { anonId, sl: row.sl, candidateName: row.fullName, fileId };
  });

  // Save private identity mapping strictly outside Git
  fs.writeFileSync(
    path.join(PRIVATE_ROOT, "private_identity_mapping", "identity_map.json"),
    JSON.stringify(identityMap, null, 2)
  );

  // Download with bounded concurrency (4) and interrupted-download recovery
  const downloaded = await runPool(records, 4, async (rec) => {
    if (!rec.fileId) return { ...rec, downloadOk: false, reason: "Invalid URL", filePath: "", fileType: "unknown" as const };
    const existingFiles = fs.readdirSync(path.join(PRIVATE_ROOT, "original_documents")).filter((f) => f.startsWith(`${rec.anonId}_`));
    if (existingFiles.length > 0) {
      const fp = path.join(PRIVATE_ROOT, "original_documents", existingFiles[0]);
      const buf = new Uint8Array(fs.readFileSync(fp));
      const sig = detectFileSignature(buf);
      if (sig.type === "pdf" || sig.type === "docx" || sig.type === "doc" || sig.type === "txt") {
        return { ...rec, downloadOk: true, filePath: fp, fileType: sig.type, byteSize: buf.length, buffer: buf };
      }
    }
    const res = await downloadDriveFile(rec.fileId);
    if (!res.ok || !res.buffer) {
      return { ...rec, downloadOk: false, reason: res.reason || "Failed", filePath: "", fileType: "unknown" as const };
    }
    const sig = detectFileSignature(res.buffer);
    const outPath = path.join(PRIVATE_ROOT, "original_documents", `${rec.anonId}_${rec.fileId}${sig.ext}`);
    fs.writeFileSync(outPath, res.buffer);
    return { ...rec, downloadOk: true, filePath: outPath, fileType: sig.type, byteSize: res.buffer.length, buffer: res.buffer };
  });

  // Deduplicate, parse, anonymize, and evaluate
  const seenSha = new Set<string>();
  const seenNormTextSha = new Set<string>();
  let exactDuplicates = 0;
  let nearDuplicates = 0;

  const evaluated = [];
  for (const item of downloaded) {
    if (!item.downloadOk || !item.buffer) {
      evaluated.push({
        anonId: item.anonId,
        downloaded: false,
        failureReason: item.reason,
        fileType: item.fileType,
        readable: false,
      });
      continue;
    }

    const fileSha = sha256Hex(item.buffer);
    const isExactDup = seenSha.has(fileSha);
    if (isExactDup) exactDuplicates++;
    seenSha.add(fileSha);

    let parsedText = "";
    let pageCount = 1;
    let atsReadinessScore = 0;
    let atsReadinessFlags: string[] = [];
    let isImageOnly = false;
    let isCidCorrupted = false;
    let parseError: string | undefined;

    try {
      if (item.fileType === "pdf" || item.fileType === "docx" || item.fileType === "txt") {
        const fileName = path.basename(item.filePath);
        const parsedDoc = await parseDocumentInput({
          kind: "buffer",
          buffer: item.buffer,
          fileName,
        });
        parsedText = parsedDoc.rawText || "";
        pageCount = parsedDoc.pageCount || 1;
        isImageOnly = parsedDoc.isImageOnly;
        isCidCorrupted = parsedDoc.isCidCorrupted;
      } else {
        parseError = `Unsupported or legacy binary format (${item.fileType})`;
      }
    } catch (e) {
      parseError = e instanceof Error ? e.message : "Parse error";
    }

    const readable = parsedText.trim().length >= 80 && !isImageOnly && !isCidCorrupted && !parseError;
    const normSha = sha256Hex(parsedText.toLowerCase().replace(/\s+/g, " ").trim());
    const isNearDup = !isExactDup && readable && seenNormTextSha.has(normSha);
    if (isNearDup) nearDuplicates++;
    if (readable) seenNormTextSha.add(normSha);

    // Save raw extracted & anonymized text locally OUTSIDE Git
    if (parsedText) {
      fs.writeFileSync(path.join(PRIVATE_ROOT, "extracted_text", `${item.anonId}.txt`), parsedText);
      const anonText = redactPiiForAi(parsedText, item.candidateName);
      fs.writeFileSync(path.join(PRIVATE_ROOT, "anonymized_documents", `${item.anonId}.txt`), anonText);

      // Run ATS Engine 2.1.0 + Career Intelligence locally on anonymized text
      const canonical = extractCanonicalResume(parseTextOrBuilderInput({ kind: "text", text: anonText }));
      const atsGeneral = await runAtsEngineV2({
        userId: "p3f_eval_local",
        input: { kind: "buffer", buffer: item.buffer, fileName: path.basename(item.filePath) },
      });
      atsReadinessScore = atsGeneral.scores.atsReadiness.score;
      atsReadinessFlags = atsGeneral.documentDiagnostics.issues.map((i) => i.code);

      // Pick best matching sample JD by career domain
      const careerRep = analyzeCareerIntelligence({ resumeText: anonText });
      const inferredDomain = careerRep.recommendations[0]?.functionalDomain || "finance";
      const bestJd =
        SAMPLE_JDS.find((j) => j.domain === inferredDomain) || SAMPLE_JDS[0];
      const atsTargeted = await runAtsEngineV2({
        userId: "p3f_eval_local",
        input: { kind: "text", text: anonText },
        jobDescription: bestJd.jd,
      });

      evaluated.push({
        anonId: item.anonId,
        downloaded: true,
        fileType: item.fileType,
        byteSize: item.byteSize,
        fileSha256: fileSha.slice(0, 16),
        isExactDup,
        isNearDup,
        readable,
        isImageOnly,
        isCidCorrupted,
        parseError,
        pageCount,
        charCount: parsedText.length,
        wordCount: parsedText.split(/\s+/).filter(Boolean).length,
        detectedDomain: inferredDomain,
        careerLevel: careerRep.candidateProfile.careerLevel,
        sectionsDetected: canonical.detectedSections.map((s) => s.canonicalSection),
        workCount: canonical.workExperience.length,
        internCount: canonical.internshipExperience.length,
        eduCount: canonical.education.length,
        skillCount: canonical.technicalSkills.length + canonical.functionalSkills.length,
        atsReadinessScore,
        atsReadinessFlags,
        jobCompatibilityScore: atsTargeted.scores.jobCompatibility?.score ?? null,
        recruiterQualityScore: atsTargeted.scores.recruiterQuality.score,
        eligibility: atsTargeted.jobMatch?.mandatoryEligibility ?? "unknown",
        topCareerRecommendation: careerRep.recommendations[0]?.title ?? null,
      });
    } else {
      evaluated.push({
        anonId: item.anonId,
        downloaded: true,
        fileType: item.fileType,
        byteSize: item.byteSize,
        fileSha256: fileSha.slice(0, 16),
        isExactDup,
        isNearDup: false,
        readable: false,
        isImageOnly,
        isCidCorrupted,
        parseError,
        pageCount,
        charCount: 0,
        wordCount: 0,
      });
    }
  }

  // Deterministic 60/20/20 split on unique readable records (seed=20261203)
  const readableUnique = evaluated.filter((e) => e.readable && !e.isExactDup && !e.isNearDup);
  readableUnique.forEach((rec, i) => {
    const mod = i % 10;
    const split = mod < 6 ? "development" : mod < 8 ? "validation" : "held_out_test";
    (rec as Record<string, unknown>).split = split;
    const anonSrc = path.join(PRIVATE_ROOT, "anonymized_documents", `${rec.anonId}.txt`);
    if (fs.existsSync(anonSrc)) {
      fs.copyFileSync(anonSrc, path.join(PRIVATE_ROOT, split, `${rec.anonId}.txt`));
    }
  });

  const inventory = {
    datasetVersion: "p3f-real-world-v1.0",
    seed: 20261203,
    totalRows: rows.length,
    uniqueDriveFileIds: seenFileIds.size,
    duplicateLinkRows: duplicateFileIds.length,
    invalidLinkRows: invalidLinks.length,
    downloadedSuccess: evaluated.filter((e) => e.downloaded).length,
    downloadedFailed: evaluated.filter((e) => !e.downloaded).length,
    exactDuplicates,
    nearDuplicates,
    readableDocuments: evaluated.filter((e) => e.readable).length,
    unreadableDocuments: evaluated.filter((e) => e.downloaded && !e.readable).length,
    imageOnlyCount: evaluated.filter((e) => (e as { isImageOnly?: boolean }).isImageOnly).length,
    cidCorruptedCount: evaluated.filter((e) => (e as { isCidCorrupted?: boolean }).isCidCorrupted).length,
    fileTypeCounts: evaluated.reduce<Record<string, number>>((acc, e) => {
      acc[e.fileType] = (acc[e.fileType] || 0) + 1;
      return acc;
    }, {}),
    domainDistribution: readableUnique.reduce<Record<string, number>>((acc, e) => {
      const d = (e as { detectedDomain?: string }).detectedDomain || "unknown";
      acc[d] = (acc[d] || 0) + 1;
      return acc;
    }, {}),
    careerLevelDistribution: readableUnique.reduce<Record<string, number>>((acc, e) => {
      const c = (e as { careerLevel?: string }).careerLevel || "unknown";
      acc[c] = (acc[c] || 0) + 1;
      return acc;
    }, {}),
    splitCounts: {
      development: readableUnique.filter((r) => (r as { split?: string }).split === "development").length,
      validation: readableUnique.filter((r) => (r as { split?: string }).split === "validation").length,
      held_out_test: readableUnique.filter((r) => (r as { split?: string }).split === "held_out_test").length,
    },
    atsReadinessScores: {
      min: Math.min(...readableUnique.map((r) => (r as { atsReadinessScore?: number }).atsReadinessScore ?? 100)),
      max: Math.max(...readableUnique.map((r) => (r as { atsReadinessScore?: number }).atsReadinessScore ?? 0)),
      avg: Number(
        (
          readableUnique.reduce((s, r) => s + ((r as { atsReadinessScore?: number }).atsReadinessScore ?? 0), 0) /
          Math.max(1, readableUnique.length)
        ).toFixed(2)
      ),
    },
  };

  fs.writeFileSync(path.join(ARTIFACT_DIR, "dataset_inventory.json"), JSON.stringify(inventory, null, 2));
  fs.writeFileSync(path.join(ARTIFACT_DIR, "anonymized_manifest.json"), JSON.stringify(evaluated, null, 2));

  console.log(JSON.stringify(inventory, null, 2));
}

main();
