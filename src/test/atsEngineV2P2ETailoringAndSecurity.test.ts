import { describe, it, expect } from "vitest";
import {
  buildV2KeywordMapping,
  buildV2RecruiterSummary,
  compareResumeVersionsV2,
  groupV2SkillGaps,
  runLocalAtsV2Preview,
  verifyTruthfulTailoring,
} from "@/lib/atsService";
import { runAtsEngineV2, UserIsolatedAnalysisCache } from "@/lib/ats-engine-v2";
import { ATS_ENGINE_V2_VERSION } from "@/lib/ats-engine-v2/types/canonical";
import { SCORING_CONFIG_VERSION } from "@/lib/ats-engine-v2/scoring/scoringConfig";

const BASE_RESUME = `Aarav Sharma
aarav.sharma@example.com | +91 9876543210 | Bengaluru, India
SUMMARY
Backend Engineer with 4 years building Python and PostgreSQL APIs.
EXPERIENCE
Software Engineer | CloudScale | Jan 2021 - Present
- Built REST APIs in Python and PostgreSQL serving 500K+ daily requests.
- Reduced query latency by 25% using composite indexes.
EDUCATION
B.Tech Computer Science | NIT Trichy | 2016 - 2020
CERTIFICATIONS
AWS Certified Developer
SKILLS
Python, PostgreSQL, REST APIs, Git`;

const TARGET_JD = `Senior Backend Engineer
Required:
- 3+ years of experience in Python and PostgreSQL
- REST APIs
Preferred:
- AWS Certified Developer`;

describe("ATS Engine 2.0 — P2E Tailoring, Cross-Tool Consistency, Versioning, Security & Performance", () => {
  it("validates 15 representative truthful tailoring cases (6 honest refinements + 9 factual violations)", async () => {
    const cases: Array<{ name: string; tailored: string; expectedTruthful: boolean; expectedViolation?: string }> = [
      // 6 Truthful cases
      {
        name: "1. Honest active-verb phrasing refinement",
        tailored: BASE_RESUME.replace("Built REST APIs in Python", "Engineered REST APIs in Python"),
        expectedTruthful: true,
      },
      {
        name: "2. Reordering existing skills to match JD order",
        tailored: BASE_RESUME.replace("Python, PostgreSQL, REST APIs, Git", "PostgreSQL, Python, REST APIs, Git"),
        expectedTruthful: true,
      },
      {
        name: "3. Clarifying summary without adding unverified facts",
        tailored: BASE_RESUME.replace("Backend Engineer with 4 years building Python and PostgreSQL APIs.", "Backend Engineer with 4 years delivering Python and PostgreSQL REST APIs."),
        expectedTruthful: true,
      },
      {
        name: "4. Keeping exact 500K+ and 25% metrics intact",
        tailored: BASE_RESUME.replace("Reduced query latency by 25% using composite indexes.", "Cut PostgreSQL query latency by 25% via composite indexing."),
        expectedTruthful: true,
      },
      {
        name: "5. Preserving AWS certification verbatim",
        tailored: BASE_RESUME.replace("Git", "Git, SQL"),
        expectedTruthful: true,
      },
      {
        name: "6. Identical text round-trip",
        tailored: BASE_RESUME,
        expectedTruthful: true,
      },
      // 9 Fabricated / Untruthful cases
      {
        name: "7. Fabricated percentage metric (99.99%)",
        tailored: BASE_RESUME.replace("Built REST APIs", "Built 99.99% uptime REST APIs"),
        expectedTruthful: false,
        expectedViolation: "metric_fabricated",
      },
      {
        name: "8. Fabricated revenue metric (₹10 Cr)",
        tailored: BASE_RESUME.replace("using composite indexes.", "using composite indexes, saving ₹10 Cr."),
        expectedTruthful: false,
        expectedViolation: "metric_fabricated",
      },
      {
        name: "9. Changed candidate name",
        tailored: BASE_RESUME.replace("Aarav Sharma", "Rohan Verma"),
        expectedTruthful: false,
        expectedViolation: "identity_changed",
      },
      {
        name: "10. Changed candidate email",
        tailored: BASE_RESUME.replace("aarav.sharma@example.com", "fake@example.com"),
        expectedTruthful: false,
        expectedViolation: "identity_changed",
      },
      {
        name: "11. Altered employer name",
        tailored: BASE_RESUME.replace("CloudScale", "Google India"),
        expectedTruthful: false,
        expectedViolation: "employer_changed",
      },
      {
        name: "12. Backdated employment start date",
        tailored: BASE_RESUME.replace("Jan 2021 - Present", "Jan 2018 - Present"),
        expectedTruthful: false,
        expectedViolation: "date_changed",
      },
      {
        name: "13. Inflated job title",
        tailored: BASE_RESUME.replace("Software Engineer | CloudScale", "Principal Staff Architect | CloudScale"),
        expectedTruthful: false,
        expectedViolation: "title_changed",
      },
      {
        name: "14. Upgraded B.Tech to M.Tech",
        tailored: BASE_RESUME.replace("B.Tech Computer Science", "M.Tech Artificial Intelligence"),
        expectedTruthful: false,
        expectedViolation: "education_changed",
      },
      {
        name: "15. Fabricated CKA certification",
        tailored: BASE_RESUME.replace("AWS Certified Developer", "AWS Certified Developer\nCertified Kubernetes Administrator (CKA)"),
        expectedTruthful: false,
        expectedViolation: "certification_fabricated",
      },
    ];

    expect(cases.length).toBe(15);
    for (const c of cases) {
      const audit = verifyTruthfulTailoring(BASE_RESUME, c.tailored);
      expect(audit.isTruthful, c.name).toBe(c.expectedTruthful);
      if (c.expectedViolation) {
        expect(audit.violations.some((v) => v.type === c.expectedViolation), c.name).toBe(true);
      }
    }

    // Verify identical engine/config versions when comparing original vs truthful tailored score
    const origAnalysis = await runLocalAtsV2Preview({ userId: "p2e-tailor", resumeText: BASE_RESUME, jobDescription: TARGET_JD });
    const tailoredAnalysis = await runLocalAtsV2Preview({
      userId: "p2e-tailor",
      resumeText: BASE_RESUME.replace("Built REST APIs in Python", "Engineered REST APIs in Python"),
      jobDescription: TARGET_JD,
    });
    expect(origAnalysis.engineVersion).toBe(tailoredAnalysis.engineVersion);
    expect(origAnalysis.scores.atsReadiness.configVersion).toBe(tailoredAnalysis.scores.atsReadiness.configVersion);
  });

  it("verifies cross-tool consistency, versioning (2.1.0), AI config cache invalidation, and latency percentiles", async () => {
    const unified = await runLocalAtsV2Preview({ userId: "p2e-tools", resumeText: BASE_RESUME, jobDescription: TARGET_JD });
    const gaps = groupV2SkillGaps(unified);
    const mapping = buildV2KeywordMapping(unified);
    const recruiter = buildV2RecruiterSummary(unified);
    const cmp = await compareResumeVersionsV2(
      BASE_RESUME,
      BASE_RESUME + "\n- Built Docker containers.",
      TARGET_JD
    );

    expect(unified.engineVersion).toBe(ATS_ENGINE_V2_VERSION);
    expect(unified.scores.atsReadiness.configVersion).toBe(SCORING_CONFIG_VERSION);
    expect(gaps.missingEvidence.length).toBe(0);
    expect(mapping.length).toBe(unified.requirementMatches.length);
    expect(recruiter.recruiterQualityScore).toBe(unified.scores.recruiterQuality?.score ?? null);
    expect(cmp.versionA.scores.jobCompatibility?.score).toBe(unified.scores.jobCompatibility?.score);

    // AI config change invalidates cache key
    const cache = new UserIsolatedAnalysisCache();
    const r1 = await runAtsEngineV2({
      userId: "u-ver",
      input: { kind: "text", text: BASE_RESUME },
      jobDescription: TARGET_JD,
      aiConfigVersion: "deterministic_only",
      cache,
    });
    const r2 = await runAtsEngineV2({
      userId: "u-ver",
      input: { kind: "text", text: BASE_RESUME },
      jobDescription: TARGET_JD,
      aiConfigVersion: "gemini_2_5_flash_v1",
      cache,
    });
    expect(r1.performance.cacheHit).toBe(false);
    expect(r2.performance.cacheHit).toBe(false);

    // Measure median and p95 latency across 20 runs
    const latencies: number[] = [];
    for (let i = 0; i < 20; i++) {
      const t0 = performance.now();
      await runAtsEngineV2({
        userId: "u-perf",
        input: { kind: "text", text: BASE_RESUME },
        jobDescription: TARGET_JD,
        bypassCache: true,
      });
      latencies.push(performance.now() - t0);
    }
    latencies.sort((a, b) => a - b);
    const p50 = latencies[Math.floor(latencies.length * 0.5)];
    const p95 = latencies[Math.floor(latencies.length * 0.95)];
    expect(p50).toBeLessThan(25);
    expect(p95).toBeLessThan(60);
  });
});
