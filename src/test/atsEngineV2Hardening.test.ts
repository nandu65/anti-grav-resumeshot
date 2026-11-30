import { describe, it, expect } from "vitest";
import {
  runAtsEngineV2,
  SKILL_TAXONOMY,
  extractUnseenSkillsFromJd,
  createGeminiEnrichmentProvider,
  computeGeminiCostInr,
} from "@/lib/ats-engine-v2";

interface HeldOutCase {
  id: string;
  label: string;
  resume: string;
  jd: string;
  expectedEligibility: "eligible" | "missing_mandatory" | "unconfirmed" | "not_applicable";
  expectedMinScore: number;
  expectedMaxScore: number;
  mustExtractUnseen?: string[];
}

const HELD_OUT_CASES: HeldOutCase[] = [
  {
    id: "ho_01",
    label: "Unseen technical skills (FastAPI, LangGraph) + strong match",
    resume: `Dev Patel\ndev@example.com | +91 9811111111\nEXPERIENCE\nAI Engineer | SynthLab | Jan 2022 - Present\n- Built production RAG services with FastAPI, LangGraph, and Python.\n- Deployed containers on AWS and PostgreSQL.\nEDUCATION\nB.Tech CS | NIT Surat | 2017 - 2021\nSKILLS\nPython, FastAPI, LangGraph, Amazon Web Services, PostgreSQL`,
    jd: `Senior AI Backend Engineer\nRequired:\n- Proficiency in FastAPI and LangGraph\n- 2+ years Python and AWS`,
    expectedEligibility: "eligible",
    expectedMinScore: 70,
    expectedMaxScore: 100,
    mustExtractUnseen: ["FastAPI", "LangGraph"],
  },
  {
    id: "ho_02",
    label: "Ambiguous acronym & unseen standard (ISO 27001, SOX 404)",
    resume: `Ritika Sen\nritika@example.com | +91 9822222222\nEXPERIENCE\nIT Risk Auditor | FinSecure | Feb 2020 - Present\n- Led ISO 27001 and SOX 404 compliance audits across cloud systems.\n- Automated controls reporting in Microsoft Excel.\nEDUCATION\nB.Com | Calcutta University | 2016 - 2019\nSKILLS\nAuditing, Microsoft Excel, ISO 27001, SOX 404`,
    jd: `IT Audit & Compliance Lead\nRequired:\n- 3+ years Auditing experience\n- Experience with ISO 27001 and SOX 404`,
    expectedEligibility: "eligible",
    expectedMinScore: 70,
    expectedMaxScore: 100,
    mustExtractUnseen: ["ISO 27001", "SOX 404"],
  },
  {
    id: "ho_03",
    label: "Incomplete dates (year-only) + non-technical Legal role",
    resume: `Siddharth Rao\nsiddharth@example.com | +91 9833333333\nEXPERIENCE\nCorporate Counsel | LexPartners | 2020 - Present\n- Drafted and negotiated commercial SaaS agreements and GDPR DPAs.\nEDUCATION\nLL.B. | NLSIU | 2015 - 2020\nSKILLS\nContract Review, Corporate Law, GDPR`,
    jd: `Commercial Legal Counsel\nRequired:\n- 3+ years Contract Review and GDPR compliance\n- Law degree`,
    expectedEligibility: "eligible",
    expectedMinScore: 70,
    expectedMaxScore: 100,
  },
  {
    id: "ho_04",
    label: "Explicit work authorization unconfirmed",
    resume: `Kunal Bose\nkunal@example.com | +91 9844444444\nEXPERIENCE\nData Analyst | MetricsCo | Jan 2021 - Present\n- Built SQL and Tableau dashboards.\nEDUCATION\nB.Sc | 2017 - 2020\nSKILLS\nSQL, Tableau`,
    jd: `Data Analyst\nRequired:\n- SQL and Tableau\n- Must have US work authorization`,
    expectedEligibility: "unconfirmed",
    expectedMinScore: 45,
    expectedMaxScore: 95,
  },
];

describe("ATS Engine 2.0 — P2B.1 Hardening & Validation", () => {
  it("expands curated canonical taxonomy to 80+ unique canonical skills with structured skillIds", () => {
    const ids = new Set(SKILL_TAXONOMY.map((s) => s.skillId));
    expect(SKILL_TAXONOMY.length).toBeGreaterThanOrEqual(80);
    expect(ids.size).toBe(SKILL_TAXONOMY.length);
  });

  it("returns null (not 0) for jobCompatibility on unreadable / CID-corrupted documents", async () => {
    const res = await runAtsEngineV2({
      userId: "hardening-user",
      input: { kind: "text", text: "(cid:10) (cid:22) (cid:33) (cid:44) (cid:55)" },
      jobDescription: "Required: Python, SQL",
      bypassCache: true,
    });
    expect(res.documentDiagnostics.status).toBe("unreadable");
    expect(res.scores.jobCompatibility).toBeNull();
    expect(res.mandatoryEligibilityStatus).toBe("not_applicable");
  });

  it("reconciles every score with the sum of its applicable subcomponents", async () => {
    const res = await runAtsEngineV2({
      userId: "hardening-user",
      input: { kind: "text", text: HELD_OUT_CASES[0].resume },
      jobDescription: HELD_OUT_CASES[0].jd,
      bypassCache: true,
    });
    for (const s of [res.scores.jobCompatibility!, res.scores.atsReadiness, res.scores.recruiterQuality]) {
      const sum = Math.round(s.subcomponents.reduce((acc, c) => acc + c.earned, 0));
      expect(s.score).toBe(sum);
    }
  });

  it("evaluates held-out unseen skills, incomplete dates, eligibility status, and deterministic consistency", async () => {
    for (const c of HELD_OUT_CASES) {
      if (c.mustExtractUnseen) {
        const unseen = extractUnseenSkillsFromJd(c.jd).map((u) => u.name);
        for (const term of c.mustExtractUnseen) {
          expect(unseen).toContain(term);
        }
      }

      const r1 = await runAtsEngineV2({
        userId: "ho-user",
        input: { kind: "text", text: c.resume },
        jobDescription: c.jd,
        bypassCache: true,
      });
      const r2 = await runAtsEngineV2({
        userId: "ho-user",
        input: { kind: "text", text: c.resume },
        jobDescription: c.jd,
        bypassCache: true,
      });

      // Deterministic consistency
      expect(r1.scores.jobCompatibility?.score).toBe(r2.scores.jobCompatibility?.score);
      expect(r1.scores.atsReadiness.score).toBe(r2.scores.atsReadiness.score);
      expect(r1.scores.recruiterQuality.score).toBe(r2.scores.recruiterQuality.score);

      expect(r1.mandatoryEligibilityStatus).toBe(c.expectedEligibility);
      const scoreA = r1.scores.jobCompatibility?.score ?? -1;
      expect(scoreA).toBeGreaterThanOrEqual(c.expectedMinScore);
      expect(scoreA).toBeLessThanOrEqual(c.expectedMaxScore);
    }
  });

  it("validates real GeminiEnrichmentProvider structured output, token/cost calculation, and PII redaction", async () => {
    let capturedBody = "";
    const provider = createGeminiEnrichmentProvider({
      geminiApiKey: "test-key",
      model: "gemini-2.5-flash",
      fetchImpl: (async (_url, init) => {
        capturedBody = String(init?.body ?? "");
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        unseenSkillsExtracted: ["FastAPI"],
                        complexQualificationNotes: ["Meets degree requirement"],
                        contextualEvidenceNotes: ["Production RAG experience verified"],
                        negationOrAmbiguityFlags: [],
                        groundedRecommendations: ["Highlight FastAPI throughput metrics"],
                      }),
                    },
                  ],
                },
              },
            ],
            usageMetadata: { promptTokenCount: 400, candidatesTokenCount: 120 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as typeof fetch,
    });

    const res = await runAtsEngineV2({
      userId: "ai-test",
      input: { kind: "text", text: HELD_OUT_CASES[0].resume },
      jobDescription: HELD_OUT_CASES[0].jd,
      aiProvider: provider,
      bypassCache: true,
    });

    expect(res.performance.aiUsed).toBe(true);
    expect(res.performance.aiFallbackUsed).toBe(false);
    expect(res.performance.inputTokens).toBe(400);
    expect(res.performance.outputTokens).toBe(120);
    expect(res.performance.estimatedCostInr).toBe(computeGeminiCostInr("gemini-2.5-flash", 400, 120));
    expect(capturedBody).toContain("[EMAIL_REDACTED]");
    expect(capturedBody).not.toContain("dev@example.com");
  });
});
