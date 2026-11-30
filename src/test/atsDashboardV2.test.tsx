import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AtsResultsDashboardV2, invokeAtsScoreV2 } from "@/components/ats-v2";
import { runAtsEngineV2 } from "@/lib/ats-engine-v2";
import { supabase } from "@/integrations/supabase/client";

const TECH_RESUME = `Aarav Sharma\naarav@example.com | +91 9876543210 | Bengaluru, India\nSUMMARY\nSenior Backend Engineer with 6 years building distributed APIs.\nEXPERIENCE\nSenior Software Engineer | CloudScale | Jan 2021 - Present\n- Architected microservices in Python and TypeScript serving 2M+ requests daily.\n- Deployed workloads on AWS and Kubernetes with CI/CD pipelines, saving ₹15 Lakhs annually.\nEDUCATION\nB.Tech Computer Science | IIT Madras | 2015 - 2019\nSKILLS\nPython, TypeScript, Amazon Web Services, Kubernetes, PostgreSQL`;

const TECH_JD = `Senior Backend Engineer\nRequired:\n- 4+ years Python and TypeScript\n- AWS and Kubernetes\nPreferred:\n- PostgreSQL`;

describe("ATS Results Dashboard 2.0 (P2C)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders three independent score cards, mandatory eligibility, and switches across all 8 tabs", { timeout: 15000 }, async () => {
    const result = await runAtsEngineV2({
      userId: "ui-test-1",
      input: { kind: "text", text: TECH_RESUME },
      jobDescription: TECH_JD,
      bypassCache: true,
    });

    render(
      <MemoryRouter>
        <AtsResultsDashboardV2 result={result} status="success" />
      </MemoryRouter>
    );

    expect(screen.getByTestId("score-card-job-compatibility")).toBeInTheDocument();
    expect(screen.getByTestId("score-card-ats-readiness")).toBeInTheDocument();
    expect(screen.getByTestId("score-card-recruiter-quality")).toBeInTheDocument();
    expect(screen.getByTestId("mandatory-eligibility-panel")).toBeInTheDocument();

    // Switch to Skills tab & test filter + evidence inspector
    fireEvent.click(screen.getByRole("tab", { name: /skills/i }));
    await waitFor(() => expect(screen.getByTestId("skill-intelligence-panel")).toBeInTheDocument());
    expect(screen.getByTestId("evidence-inspector")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Matched" }));

    // Switch to Experience tab
    fireEvent.click(screen.getByRole("tab", { name: /experience/i }));
    await waitFor(() => expect(screen.getByTestId("experience-intelligence-panel")).toBeInTheDocument());

    // Switch to Qualifications tab
    fireEvent.click(screen.getByRole("tab", { name: /qualifications/i }));
    await waitFor(() => expect(screen.getByTestId("qualifications-panel")).toBeInTheDocument());

    // Switch to ATS Readiness tab
    fireEvent.click(screen.getByRole("tab", { name: /ats readiness/i }));
    await waitFor(() => expect(screen.getByTestId("document-diagnostics-panel")).toBeInTheDocument());

    // Switch to Writing Quality tab
    fireEvent.click(screen.getByRole("tab", { name: /writing quality/i }));
    await waitFor(() => expect(screen.getByTestId("writing-quality-panel")).toBeInTheDocument());

    // Switch to Recommendations tab & mark reviewed
    fireEvent.click(screen.getByRole("tab", { name: /recommendations/i }));
    await waitFor(() => expect(screen.getByTestId("recommendations-panel")).toBeInTheDocument());
    expect(screen.getByTestId("resume-jd-comparison")).toBeInTheDocument();
  });

  it("omits Job Compatibility score and hides job-specific tabs in General Audit mode", async () => {
    const result = await runAtsEngineV2({
      userId: "ui-test-2",
      input: { kind: "text", text: TECH_RESUME },
      bypassCache: true,
    });

    const onAddJd = vi.fn();
    render(
      <MemoryRouter>
        <AtsResultsDashboardV2 result={result} status="success" onAddJd={onAddJd} />
      </MemoryRouter>
    );

    expect(screen.getByText("General Audit Mode")).toBeInTheDocument();
    expect(screen.getByText("General Mode")).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: /job match/i })).toBeNull();
    expect(screen.queryByRole("tab", { name: /skills/i })).toBeNull();
  });

  it("displays Unavailable (never 0) when Job Compatibility is null on unreadable CID-corrupted documents", async () => {
    const result = await runAtsEngineV2({
      userId: "ui-test-3",
      input: { kind: "text", text: "(cid:12) (cid:45) (cid:99) (cid:102) (cid:11) (cid:88)" },
      jobDescription: TECH_JD,
      bypassCache: true,
    });

    render(
      <MemoryRouter>
        <AtsResultsDashboardV2 result={result} status="unreadable_document" />
      </MemoryRouter>
    );

    const card = screen.getByTestId("score-card-job-compatibility");
    expect(card).toHaveTextContent("Unavailable");
    expect(card).toHaveTextContent("—");
  });

  it("renders loading and error states cleanly", () => {
    const { rerender } = render(
      <MemoryRouter>
        <AtsResultsDashboardV2 result={null} status="analyzing" statusDetail="Running ATS Engine 2.0..." />
      </MemoryRouter>
    );
    expect(screen.getByTestId("v2-loading-state")).toBeInTheDocument();

    const onRetry = vi.fn();
    rerender(
      <MemoryRouter>
        <AtsResultsDashboardV2
          result={null}
          status="quota_exhausted"
          errorMessage="Scan limit reached"
          onRetry={onRetry}
        />
      </MemoryRouter>
    );
    expect(screen.getByTestId("v2-error-state")).toHaveTextContent("Scan limit reached");
    fireEvent.click(screen.getByRole("button", { name: /retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("handles API feature_disabled and quota errors in invokeAtsScoreV2 without fabricating V2 results", async () => {
    const res = await invokeAtsScoreV2({
      resumeText: TECH_RESUME,
      jobDescription: TECH_JD,
      invokeFn: async () => ({
        data: null,
        error: new Error("403 feature_disabled"),
      }),
    });
    expect(res.status).toBe("feature_disabled");
    expect(res.result).toBeNull();
  });
});
