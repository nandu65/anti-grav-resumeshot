import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { runAtsEngineV2 } from "@/lib/ats-engine-v2";
import {
  buildV2KeywordMapping,
  buildV2RecruiterSummary,
  compareResumeVersionsV2,
  groupV2SkillGaps,
  runLocalAtsV2Preview,
} from "@/lib/atsService";
import { AtsResultsDashboardV2, DocumentDiagnosticsPanel } from "@/components/ats-v2";

const TECH_SCREENSHOT_RESUME = `Aarav Sharma
aarav@example.com | +91 9876543210 | Bengaluru, India
SUMMARY
Senior Backend Engineer with 6 years building distributed APIs on Amazon Web Services.
EXPERIENCE
Senior Software Engineer | CloudScale | Jan 2021 - Present
- Architected microservices in Python and TypeScript serving 2M+ requests daily.
- Deployed containerized workloads on AWS ECS and Kubernetes with CI/CD pipelines, cutting deployment time by 45%.
- Led a team of 5 engineers to migrate PostgreSQL databases with zero downtime.
EDUCATION
B.Tech in Computer Science | IIT Madras | 2015 - 2019
SKILLS
Python, TypeScript, PostgreSQL, Docker, Kubernetes, Amazon Web Services, CI/CD`;

const TECH_SCREENSHOT_JD = `Senior Backend Engineer
Required:
- 4+ years of experience in Python and TypeScript
- Hands-on experience with AWS and PostgreSQL
- Experience with Docker and Kubernetes
Preferred:
- CI/CD automation experience`;

describe("ATS Engine 2.0 — P2D Targeted Bug Fixes & Cross-Tool Consistency", () => {
  it("fixes screenshot contradiction: partial mandatory Docker+Kubernetes is missing_mandatory (not Eligible) and recognizes both skills", async () => {
    const res = await runAtsEngineV2({
      userId: "p2d-tech",
      input: { kind: "text", text: TECH_SCREENSHOT_RESUME },
      jobDescription: TECH_SCREENSHOT_JD,
      bypassCache: true,
    });

    expect(res.mandatoryEligibilityStatus).toBe("missing_mandatory");
    const dkMatch = res.requirementMatches.find((m) =>
      m.requirement.originalText.includes("Docker and Kubernetes")
    );
    expect(dkMatch).toBeDefined();
    expect(dkMatch?.classification).toBe("partially_matched");
    expect(dkMatch?.explanation).toContain("Recognized 2/2 concept(s)");
    expect(dkMatch?.explanation).toContain("Kubernetes");
    expect(dkMatch?.explanation).toContain("Docker");
  });

  it("recognizes K/M/B, percentages with trailing periods, team sizes, and zero downtime in writing intelligence", async () => {
    const res = await runAtsEngineV2({
      userId: "p2d-writing",
      input: { kind: "text", text: TECH_SCREENSHOT_RESUME },
      jobDescription: TECH_SCREENSHOT_JD,
      bypassCache: true,
    });

    expect(res.writingAnalysis.strongActionVerbRatio).toBe(1);
    expect(res.writingAnalysis.quantifiedOrQualitativeImpactRatio).toBe(1);
    expect(res.writingAnalysis.bulletFeedback.length).toBe(0);
  });

  it("eliminates false-positive table detection on pipe-separated headers while catching real Markdown tables", async () => {
    const plainPipe = await runAtsEngineV2({
      userId: "p2d-pipe",
      input: { kind: "text", text: TECH_SCREENSHOT_RESUME },
      bypassCache: true,
    });
    expect(plainPipe.documentDiagnostics.complexTablesDetected).toBe(false);

    const mdTable = await runAtsEngineV2({
      userId: "p2d-mdtable",
      input: {
        kind: "text",
        text: `${TECH_SCREENSHOT_RESUME}\n\n| Skill | Years |\n| --- | --- |\n| Python | 6 |\n| TypeScript | 5 |`,
      },
      bypassCache: true,
    });
    expect(mdTable.documentDiagnostics.complexTablesDetected).toBe(true);
  });

  it("sets Job Compatibility, Recruiter Quality, and Reading Order to null (unavailable) on unreadable CID documents without contradicting passed checks", async () => {
    const res = await runAtsEngineV2({
      userId: "p2d-cid",
      input: { kind: "text", text: "(cid:12) (cid:45) (cid:99) (cid:102) (cid:11) (cid:88)" },
      jobDescription: TECH_SCREENSHOT_JD,
      bypassCache: true,
    });

    expect(res.documentDiagnostics.status).toBe("unreadable");
    expect(res.documentDiagnostics.readingOrderConfidence).toBeNull();
    expect(res.scores.jobCompatibility).toBeNull();
    expect(res.scores.recruiterQuality).toBeNull();
    expect(res.isConfidenceCalibrated).toBe(false);

    render(<DocumentDiagnosticsPanel result={res} />);
    expect(screen.queryByText(/parsed without font or structure corruption/i)).toBeNull();
    expect(screen.getByText(/Passed Checks \(0\)/i)).toBeInTheDocument();
  });

  it("delivers consistent analysis across Unified Service, Skill Gap, Keyword Mapping, Compare, and Recruiter Summary", async () => {
    const fpaResume = `Priya Nair
priya@example.com | +91 9811122233 | Mumbai, India
EXPERIENCE
Financial Analyst | FinCorp | Mar 2021 - Present
- Owned Financial Planning and Analysis (FP&A) for a ₹120 Cr business unit.
- Built automated variance dashboards in Microsoft Excel and Power BI, saving 12 hours weekly.
EDUCATION
MBA Finance | NMIMS Mumbai | 2019 - 2021
SKILLS
Financial Planning and Analysis, Microsoft Excel, Power BI, GAAP`;
    const fpaJd = `FP&A Manager\nRequired:\n- 3+ years in FP&A\n- Proficiency in MS Excel and Power BI\n- CA or MBA Finance`;

    const base = await runLocalAtsV2Preview({ userId: "p2d-svc", resumeText: fpaResume, jobDescription: fpaJd });
    const gaps = groupV2SkillGaps(base);
    const kwRows = buildV2KeywordMapping(base);
    const recSummary = buildV2RecruiterSummary(base);
    const cmp = await compareResumeVersionsV2(fpaResume, TECH_SCREENSHOT_RESUME, fpaJd);

    // FP&A and MS Excel are recognized via equivalence — NEVER placed in missing training gaps
    expect(gaps.missingEvidence.length).toBe(0);
    expect(gaps.equivalentSkills.length).toBeGreaterThanOrEqual(2);

    // Literal frequency stays distinct from semantic classification
    const excelRow = kwRows.find((r) => r.requirementText.includes("MS Excel"));
    expect(excelRow).toBeDefined();
    expect(recSummary.recruiterQualityScore).toBe(base.scores.recruiterQuality?.score);
    expect(cmp.versionA.scores.jobCompatibility?.score).toBe(base.scores.jobCompatibility?.score);

    // Renders dashboard cleanly with null-safe cards
    render(
      <MemoryRouter>
        <AtsResultsDashboardV2 result={base} status="success" />
      </MemoryRouter>
    );
    expect(screen.getAllByText(/uncalibrated/i).length).toBeGreaterThanOrEqual(1);
  });
});
