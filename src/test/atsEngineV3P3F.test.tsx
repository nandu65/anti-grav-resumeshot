import { describe, expect, it } from "vitest";
import {
  extractCanonicalResume,
  parseTextOrBuilderInput,
  analyzeCareerIntelligence,
} from "../lib/ats-engine-v2/index.ts";

describe("P3F — Real-World Resume Parsing & Career Ranking Regressions", () => {
  it("collapses spaced-out PDF headings (E D U C A T I O N, P R O J E C T S, W O R K  E X P E R I E N C E)", () => {
    const resumeText = `A N A N Y A  S H A R M A
ananya@example.com
W O R K  E X P E R I E N C E
Financial Analyst | FinCorp | Mar 2022 - Present
- Owned monthly MIS reporting and variance analysis in Excel.
E D U C A T I O N
MBA Finance | Christ University | 2022
P R O J E C T S
Corporate Valuation Case Study
S K I L L S
Microsoft Excel, Power BI, Financial Modeling`;

    const canonical = extractCanonicalResume(parseTextOrBuilderInput({ kind: "text", text: resumeText }));
    expect(canonical.education.length).toBeGreaterThan(0);
    expect(canonical.workExperience.length).toBeGreaterThan(0);
    expect(canonical.projects.length).toBeGreaterThan(0);
    expect(canonical.technicalSkills.length).toBeGreaterThan(0);
  });

  it("ranks Frontend Software Engineer above Backend Software Engineer for frontend resumes", () => {
    const frontendResume = `Pooja Gupta
Frontend Engineer
EXPERIENCE
Frontend Software Engineer | WebCo | Jan 2022 - Present
- Built accessible React and TypeScript applications with Tailwind CSS and Vitest.
SKILLS
React, TypeScript, JavaScript, CSS, Tailwind CSS`;

    const report = analyzeCareerIntelligence({ resumeText: frontendResume });
    const feIdx = report.recommendations.findIndex((r) => r.occupationId === "occ_frontend_engineer");
    const beIdx = report.recommendations.findIndex((r) => r.occupationId === "occ_backend_engineer");
    expect(feIdx).toBeGreaterThanOrEqual(0);
    expect(feIdx).toBeLessThan(beIdx === -1 ? 999 : beIdx);
  });

  it("does not rank HR Operations above Financial Analyst for finance candidates with Excel", () => {
    const financeResume = `Priya Nair
Financial Analyst | FinCorp | Mar 2021 - Present
- Owned monthly MIS reporting, variance analysis, financial modeling, and budgeting in Microsoft Excel and Power BI.`;

    const report = analyzeCareerIntelligence({ resumeText: financeResume });
    const finIdx = report.recommendations.findIndex((r) => r.occupationId === "occ_financial_analyst");
    const hrIdx = report.recommendations.findIndex((r) => r.occupationId === "occ_people_analytics");
    expect(finIdx).toBe(0);
    expect(finIdx).toBeLessThan(hrIdx === -1 ? 999 : hrIdx);
  });
});
