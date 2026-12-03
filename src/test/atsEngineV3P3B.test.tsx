import { describe, it, expect } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import {
  applyAndReanalyzeTailoring,
  createImmutableFactSnapshot,
  buildCandidateEvidenceGraph,
  extractCanonicalResume,
  extractStructuredJobDescription,
  parseTextOrBuilderInput,
  runAtsEngineV2,
  runEvidenceFirstTailoring,
  runHybridMatching,
  verifyTailoringSuggestion,
} from "@/lib/ats-engine-v2";
import { TailoringWorkspaceV2 } from "@/components/ats-v2/TailoringWorkspaceV2";

const SAMPLE_RESUME = `Priya Nair
priya.nair@example.com | +91 9811122233 | Mumbai, India
SUMMARY
Financial Analyst with 4 years of experience in financial reporting and variance analysis.
EXPERIENCE
Financial Analyst | FinCorp Advisory | Mar 2021 - Present
- Assisted with quarterly financial audits and prepared monthly MIS reports.
- Used Excel for budget variance tracking and supported a 5-person team.
- Reviewed financial statements and reduced processing time.
EDUCATION
B.Com | Mumbai University | 2017 - 2020
SKILLS
Financial Reporting, Microsoft Excel, Tally ERP`;

const SAMPLE_JD = `Senior FP&A Analyst
Required:
- 3+ years in Financial Planning and Analysis (FP&A)
- MS Excel and SAP FICO
Preferred:
- Financial Modeling`;

describe("P3B — Evidence-Based AI Resume Tailoring & Factual Verification", () => {
  it("detects subtle semantic factual distortions and unsupported claims", () => {
    const doc = parseTextOrBuilderInput({ kind: "text", text: SAMPLE_RESUME });
    const resume = extractCanonicalResume(doc);
    const jd = extractStructuredJobDescription(SAMPLE_JD);
    const matches = runHybridMatching(resume, jd);
    const graph = buildCandidateEvidenceGraph(resume, jd, matches);
    const snapshot = createImmutableFactSnapshot(resume, graph);

    // 1. Assisted with -> Led (ownership inflation)
    const r1 = verifyTailoringSuggestion(
      snapshot,
      "Assisted with quarterly financial audits",
      "Led quarterly financial audits",
      SAMPLE_RESUME
    );
    expect(r1.status).toBe("rejected_unsupported");
    expect(r1.violations.some((v) => v.code === "ownership_inflation")).toBe(true);

    // 2. Participated in -> Owned
    const r2 = verifyTailoringSuggestion(
      snapshot,
      "Participated in annual budgeting",
      "Owned annual budgeting",
      SAMPLE_RESUME
    );
    expect(r2.status).toBe("rejected_unsupported");

    // 3. Used Excel -> Advanced Excel expert
    const r3 = verifyTailoringSuggestion(
      snapshot,
      "Used Excel for budget variance tracking",
      "Advanced Excel expert for budget variance tracking",
      SAMPLE_RESUME
    );
    expect(r3.status).toBe("rejected_unsupported");
    expect(r3.violations.some((v) => v.code === "proficiency_inflation")).toBe(true);

    // 4. Supported a 5-person team -> Managed 5 employees
    const r4 = verifyTailoringSuggestion(
      snapshot,
      "Supported a 5-person team",
      "Managed 5 employees",
      SAMPLE_RESUME
    );
    expect(r4.status).toBe("rejected_unsupported");
    expect(r4.violations.some((v) => v.code === "management_inflation")).toBe(true);

    // 5. Reviewed financial statements -> Prepared audited financial statements
    const r5 = verifyTailoringSuggestion(
      snapshot,
      "Reviewed financial statements",
      "Prepared audited financial statements",
      SAMPLE_RESUME
    );
    expect(r5.status).toBe("rejected_unsupported");
    expect(r5.violations.some((v) => v.code === "responsibility_distortion")).toBe(true);

    // 6. Invented percentage on qualitative outcome
    const r6 = verifyTailoringSuggestion(
      snapshot,
      "Reduced processing time.",
      "Reduced processing time by 35%.",
      SAMPLE_RESUME
    );
    expect(r6.status).toBe("requires_confirmation");
    expect(r6.violations.some((v) => v.code === "metric_fabricated")).toBe(true);

    // 7. Tally -> SAP FICO (related tool substitution)
    const r7 = verifyTailoringSuggestion(
      snapshot,
      "Used Tally ERP for ledger tracking",
      "Used SAP FICO for ledger tracking",
      SAMPLE_RESUME
    );
    expect(r7.status).toBe("rejected_unsupported");
    expect(r7.violations.some((v) => v.code === "related_tool_equated")).toBe(true);

    // 8. Honest wording refinement passes cleanly
    const r8 = verifyTailoringSuggestion(
      snapshot,
      "Assisted with quarterly financial audits and prepared monthly MIS reports.",
      "Supported quarterly financial audits and compiled monthly MIS reports.",
      SAMPLE_RESUME
    );
    expect(r8.status).toBe("verified_wording");
  });

  it("executes 14-step tailoring pipeline, isolates working copy, handles AI timeout fallback, and reanalyzes deterministically", async () => {
    const session = await runEvidenceFirstTailoring({
      userId: "p3b-test",
      resumeText: SAMPLE_RESUME,
      jobDescription: SAMPLE_JD,
      mode: "comprehensive",
      aiAdapter: {
        generateSuggestions: async () => {
          throw new Error("Simulated AI timeout");
        },
      },
    });

    expect(session.aiTelemetry.aiFallbackUsed).toBe(true);
    expect(session.optimizationPlan.missingQualifications.length).toBeGreaterThan(0);
    expect(session.factSnapshot.employers).toContain("FinCorp Advisory");
    expect(session.suggestions.length).toBeGreaterThan(0);

    // Deliberately inject an unsupported suggestion and confirm applyAndReanalyzeTailoring never applies it
    const badId = "sug_fake";
    session.suggestions.push({
      suggestionId: badId,
      section: "experience",
      originalText: "Used Excel for budget variance tracking and supported a 5-person team.",
      proposedText: "Used SAP FICO and Managed 5 employees.",
      changeType: "wording_improvement",
      relatedRequirementIds: [],
      supportingFactIds: [],
      originalEvidenceExcerpts: [],
      reason: "Fake",
      factualValidationStatus: "rejected_unsupported",
      violations: [{ code: "related_tool_equated", severity: "reject", detail: "SAP FICO unsupported" }],
      requiresUserConfirmation: true,
      confirmationQuestions: [],
      priority: "high",
      limitations: [],
    });

    const verifiedIds = session.suggestions
      .filter((s) => s.factualValidationStatus === "verified_wording")
      .map((s) => s.suggestionId);

    const reanalyzed = await applyAndReanalyzeTailoring({
      session,
      acceptedSuggestionIds: [...verifiedIds, badId],
    });

    expect(reanalyzed.tailoredResumeText).not.toContain("SAP FICO");
    expect(reanalyzed.tailoredResumeText).not.toContain("Managed 5 employees");
    expect(reanalyzed.beforeAnalysis.engineVersion).toBe(reanalyzed.afterAnalysis.engineVersion);
  });

  it("renders TailoringWorkspaceV2 with plan generation, accept/reject, undo/redo, and reanalysis", async () => {
    render(
      <TailoringWorkspaceV2
        resumeText={SAMPLE_RESUME}
        jobDescription={SAMPLE_JD}
      />
    );

    fireEvent.click(screen.getByTestId("generate-tailoring-plan-btn"));
    await waitFor(() => expect(screen.getByTestId("tailoring-optimization-plan")).toBeInTheDocument());

    // Accept all verified wording-only & test Undo/Redo
    fireEvent.click(screen.getByRole("button", { name: /accept all verified wording-only/i }));
    const undoBtn = screen.getByRole("button", { name: /undo/i });
    const redoBtn = screen.getByRole("button", { name: /redo/i });
    expect(undoBtn).not.toBeDisabled();
    fireEvent.click(undoBtn);
    expect(redoBtn).not.toBeDisabled();
    fireEvent.click(redoBtn);

    // Reanalyze working copy
    fireEvent.click(screen.getByTestId("reanalyze-tailored-btn"));
    await waitFor(() => expect(screen.getByTestId("tailoring-reanalysis-results")).toBeInTheDocument());
  }, 15000);
});
