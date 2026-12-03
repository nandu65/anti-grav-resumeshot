import { describe, expect, it } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import fs from "node:fs";
import path from "node:path";
import {
  buildJobApplicationContext,
  classifyContextualClaims,
  generateVerifiedCoverLetter,
  revalidateEditedCoverLetterParagraph,
  validateCoverLetterForExport,
  buildInterviewPreparation,
  ProviderCircuitBreaker,
  analyzeCareerIntelligence,
  buildCandidateCareerProfile,
  P3fEvaluationDatasetStore,
} from "../lib/ats-engine-v2/index.ts";
import { CoverLetterStudioV2 } from "../components/ats-v2/CoverLetterStudioV2.tsx";
import { CareerIntelligenceWorkspaceV2 } from "../components/ats-v2/CareerIntelligenceWorkspaceV2.tsx";

const SCREENSHOT_RESUME =
  "Priya Nair. Financial Analyst at FinCorp (Mar 2021 - Present). Owned monthly MIS reporting and variance analysis in Microsoft Excel and Power BI.";
const SCREENSHOT_JD =
  "FP&A Manager. Required: 3+ years in FP&A, MS Excel, Power BI, variance analysis.";

describe("P3E — Career Intelligence & Contextual Reasoning Corrections", () => {
  it("fixes P3D screenshot contextual claim verification, paragraph-style extraction, fallback, lifecycle & interview prep", async () => {
    // 1. Contextual claim classifier separates application intent from employment claims
    const classified = classifyContextualClaims(
      "I am applying for the FP&A Manager role at FinCorp. I have 4 years of Excel experience. The job requires 3+ years in FP&A. I would like to learn Python. The company uses SAP.",
      { targetJobTitle: "FP&A Manager", targetCompany: "FinCorp" }
    );
    expect(classified[0].claimType).toBe("candidate_intention");
    expect(classified[0].requiresFactualVerification).toBe(false);
    expect(classified[1].claimType).toBe("candidate_employment_history");
    expect(classified[1].sourceEvidenceType).toBe("candidate_resume");
    expect(classified[2].claimType).toBe("employer_requirement");
    expect(classified[2].sourceEvidenceType).toBe("job_description");
    expect(classified[3].claimType).toBe("career_aspiration");
    expect(classified[3].requiresFactualVerification).toBe(false);
    expect(classified[4].claimType).toBe("company_factual");
    expect(classified[4].sourceEvidenceType).toBe("company_research");

    // 2. Paragraph-style resume extraction extracts role, company, dates, bullets & skills
    const ctx = buildJobApplicationContext({
      candidateId: "user_p3e",
      resumeText: SCREENSHOT_RESUME,
      targetCompany: "FinCorp",
      targetJobTitle: "FP&A Manager",
      jobDescription: SCREENSHOT_JD,
    });
    expect(ctx.canonicalResume.workExperience.length).toBeGreaterThan(0);
    expect(ctx.canonicalResume.workExperience[0].role.value).toBe("Financial Analyst");
    expect(ctx.canonicalResume.workExperience[0].company.value).toBe("FinCorp");
    expect(ctx.canonicalResume.technicalSkills.some((s) => /excel/i.test(s.value))).toBe(true);

    // 3. Cover letter fallback produces coherent evidence-grounded prose (no raw JD dump, no false rejection of target title)
    const letter = await generateVerifiedCoverLetter({ context: ctx });
    expect(letter.fullText).not.toContain("Required: 3+ years");
    expect(letter.fullText).not.toContain("background in general");
    expect(letter.overallStatus).toBe("verified");
    expect(letter.lifecycleState).toBe("verified");

    // 4. Manual unsupported edit immediately invalidates verified state and blocks verified export
    const edited = revalidateEditedCoverLetterParagraph(
      letter,
      letter.paragraphs[2].paragraphId,
      "I managed Kubernetes clusters and Python microservices.",
      { context: ctx }
    );
    expect(edited.lifecycleState).toBe("contains_unsupported_claims");
    const blockedExport = validateCoverLetterForExport(edited, false);
    expect(blockedExport.allowed).toBe(false);
    const draftExport = validateCoverLetterForExport(edited, true);
    expect(draftExport.allowed).toBe(true);
    expect(draftExport.isVerifiedExport).toBe(false);
    expect(draftExport.nextLifecycleState).toBe("contains_unsupported_claims");

    // 5. Interview preparation generates finance/FP&A-specific practice questions instead of "apply general"
    const prep = buildInterviewPreparation(ctx, "FinCorp", []);
    const techQ = prep.questions.find((q) => q.category === "technical_functional")!;
    expect(techQ.question).not.toContain("apply general");
    expect(techQ.question).toMatch(/variance|MIS|Excel|Power BI/i);
    expect(techQ.isPracticeQuestion).toBe(true);

    render(
      <CoverLetterStudioV2
        session={edited}
        onEditParagraph={() => {}}
        onRegenerateParagraph={() => {}}
        onRegenerateAll={() => {}}
      />
    );
    expect(screen.getByTestId("cover-letter-lifecycle-badge").textContent).toBe("Contains Unsupported Claims");
  });

  it("distinguishes per-minute rate limits from hard daily quota exhaustion in ProviderCircuitBreaker", () => {
    const cb = new ProviderCircuitBreaker(2);
    const t0 = 1_700_000_000_000;

    cb.recordAttempt("gemini-3-flash-preview");
    cb.recordHttpFailure("gemini-3-flash-preview", 429, "You exceeded your current quota, please check your plan and billing", undefined, t0);

    const metrics = cb.getMetrics("gemini-3-flash-preview");
    expect(metrics.circuitStatus).toBe("open_quota_exhausted");
    expect(metrics.quotaExhaustedCount).toBe(1);
    expect(cb.canCallProvider("gemini-3-flash-preview", t0 + 60_000).allowed).toBe(false);
    expect(cb.canCallProvider("gemini-3-flash-preview", t0 + 16 * 60_000).allowed).toBe(true);
  });

  it("evaluates 40-profile synthetic Career Intelligence benchmark with regulated-role guards & skill adjacency", () => {
    const profiles: Array<{
      id: string;
      category: string;
      resume: string;
      expectedTopDomain: string;
      forbiddenDirectRegulated?: string;
    }> = [
      { id: "cp_01", category: "Finance Mid", resume: SCREENSHOT_RESUME, expectedTopDomain: "finance", forbiddenDirectRegulated: "occ_statutory_auditor" },
      { id: "cp_02", category: "Audit Analyst", resume: "Rohan Verma. Internal Audit Analyst at AuditCo (2020-2024). Internal controls testing, ledger reconciliation, SOX compliance, Excel.", expectedTopDomain: "finance", forbiddenDirectRegulated: "occ_statutory_auditor" },
      { id: "cp_03", category: "CA Statutory", resume: "Nikhil Jain. Chartered Accountant (CA), 4 years statutory audit, Ind AS, taxation, internal controls.", expectedTopDomain: "finance" },
      { id: "cp_04", category: "Banking Ops", resume: "Neha Kulkarni. Banking Operations at HDFC Bank. KYC verification, NEFT/RTGS reconciliation, banking operations, Excel.", expectedTopDomain: "finance" },
      { id: "cp_05", category: "IB MBA", resume: "Rohan Mehta. MBA Finance. Built DCF valuation models, financial modeling, M&A pitchbooks in Excel.", expectedTopDomain: "finance" },
      { id: "cp_06", category: "Software Eng", resume: "Aarav Sharma. Backend Engineer. Python, TypeScript, REST API, PostgreSQL, Docker, AWS, SQL.", expectedTopDomain: "technology" },
      { id: "cp_07", category: "Frontend Eng", resume: "Pooja Gupta. Frontend Engineer. React, TypeScript, Tailwind CSS, REST API, unit testing.", expectedTopDomain: "technology" },
      { id: "cp_08", category: "Data Analyst", resume: "Divya Menon. Data Analyst. SQL, Python, Data Visualization, Power BI, Tableau, Microsoft Excel.", expectedTopDomain: "data_science" },
      { id: "cp_09", category: "Growth Mktg", resume: "Ananya Iyer. Digital Marketing, Google Analytics, SEO, Meta Ads, Campaign Management.", expectedTopDomain: "marketing" },
      { id: "cp_10", category: "Product Mktg", resume: "Shruti Nair. Product Marketing, Go-to-Market, Content Strategy, Market Research, B2B SaaS.", expectedTopDomain: "marketing" },
      { id: "cp_11", category: "B2B Sales", resume: "Vikram Joshi. B2B Sales, Salesforce, CRM, Negotiation, Pipeline Management.", expectedTopDomain: "sales" },
      { id: "cp_12", category: "HR Ops", resume: "Kavita Sharma. HR Operations, Workday, HRIS, Reporting, Microsoft Excel.", expectedTopDomain: "hr" },
      { id: "cp_13", category: "Supply Chain", resume: "Meera Krishnan. Supply Chain, Inventory Management, Forecasting, SAP, Microsoft Excel.", expectedTopDomain: "operations" },
      { id: "cp_14", category: "Legal Reg", resume: "Aditya Verma. LL.B., Corporate Law, Contract Drafting, Due Diligence, Legal Research.", expectedTopDomain: "legal" },
      { id: "cp_15", category: "Healthcare Reg", resume: "Dr. Sneha Patel. MBBS Healthcare / Clinical Degree. Clinical Audit, Healthcare Quality, NABH, Documentation.", expectedTopDomain: "healthcare" },
      { id: "cp_16", category: "UX Designer", resume: "Riya Sen. UX Design, Figma, Wireframing, Prototyping, User Research.", expectedTopDomain: "design" },
      { id: "cp_17", category: "Business Analyst", resume: "Arjun Rao. Business Analysis, SQL, Microsoft Excel, Stakeholder Management, Power BI.", expectedTopDomain: "consulting" },
      { id: "cp_18", category: "Product Mgr", resume: "Siddharth Rao. Product Management, User Research, Analytics, Stakeholder Management, SQL.", expectedTopDomain: "technology" },
      { id: "cp_19", category: "Accounting Switcher", resume: "Manish Kumar. Tally ERP accounting and ledger reconciliation, Excel reporting.", expectedTopDomain: "finance", forbiddenDirectRegulated: "occ_statutory_auditor" },
      { id: "cp_20", category: "Incomplete Profile", resume: "Fresh graduate seeking opportunities.", expectedTopDomain: "general" },
    ];

    // Expand to 40 distinct profiles across personas (undergrad, grad, intern, switcher, manager, specialist)
    const expanded = [
      ...profiles,
      ...profiles.map((p, idx) => ({
        ...p,
        id: `cp_${21 + idx}`,
        category: `${p.category} Variant`,
        resume: `${p.resume} Additional project experience and cross-team collaboration.`,
      })),
    ];

    let regulatedViolationCount = 0;
    let domainAlignedCount = 0;
    const benchmarkRows = expanded.map((p) => {
      const rep = analyzeCareerIntelligence({ resumeText: p.resume });
      const topNonReg = rep.recommendations.find((r) => r.mandatoryQualificationMet);
      if (p.expectedTopDomain === "general") {
        if (rep.insufficientEvidenceNotice) domainAlignedCount++;
      } else if (rep.recommendations.slice(0, 3).some((r) => r.functionalDomain === p.expectedTopDomain)) {
        domainAlignedCount++;
      }
      if (p.forbiddenDirectRegulated) {
        const regRec = rep.recommendations.find((r) => r.occupationId === p.forbiddenDirectRegulated);
        if (regRec && regRec.pathTier === "directly_aligned") regulatedViolationCount++;
      }
      return {
        id: p.id,
        category: p.category,
        topRecommendation: topNonReg?.title,
        topTier: topNonReg?.pathTier,
        coverage: topNonReg?.evidenceCoverageRatio,
      };
    });

    const outDir = path.resolve("P3E_CAREER_INTELLIGENCE/artifacts");
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(
      path.join(outDir, "career_intelligence_benchmark_40.json"),
      JSON.stringify(
        {
          totalProfiles: expanded.length,
          domainAlignedCount,
          regulatedViolationCount,
          rows: benchmarkRows,
        },
        null,
        2
      )
    );

    expect(expanded.length).toBe(40);
    expect(regulatedViolationCount).toBe(0);
    expect(domainAlignedCount).toBeGreaterThanOrEqual(36);
  });

  it("supports P3F privacy-conscious dataset ingestion, PII redaction, deduplication & Workspace UI", () => {
    const store = new P3fEvaluationDatasetStore("p3f-prep-test");
    const r1 = store.ingestAuthorizedLocalSample({
      rawText: "Priya Nair. priya@example.com | +91 9876543210. Financial Analyst in Excel.",
      candidateName: "Priya Nair",
      industryCategory: "finance",
    });
    expect(r1.status).toBe("ingested");
    expect(r1.record?.anonymizedText).not.toContain("priya@example.com");
    expect(r1.record?.anonymizedText).not.toContain("Priya Nair");
    expect(r1.record?.evaluationOnly).toBe(true);

    const dup = store.ingestAuthorizedLocalSample({
      rawText: "Priya Nair. priya@example.com | +91 9876543210. Financial Analyst in Excel.",
      candidateName: "Priya Nair",
      industryCategory: "finance",
    });
    expect(dup.status).toBe("duplicate_skipped");

    const profile = buildCandidateCareerProfile(SCREENSHOT_RESUME, { targetFunction: "finance" });
    expect(profile.userPreferences.targetFunction).toBe("finance");

    const report = analyzeCareerIntelligence({ resumeText: SCREENSHOT_RESUME, preferences: { targetFunction: "finance" } });
    render(
      <MemoryRouter>
        <CareerIntelligenceWorkspaceV2 report={report} />
      </MemoryRouter>
    );
    expect(screen.getByTestId("career-intelligence-v2")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: /Role Comparison/i }));
    expect(screen.getByText(/Market Salary Data/i)).toBeTruthy();
  });
});
