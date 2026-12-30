import { describe, expect, it } from "vitest";
import { checkRewrite, keywordCounts, realMissingKeywords, supportedSentences, truthfulBullets } from "../../supabase/functions/_shared/factCheck";
import { describeError, UserError } from "../../supabase/functions/_shared/aiErrors";
import { computeAtsScore } from "@/lib/atsScore";
import { tidyBullet, tidyParagraph } from "@/lib/tidyText";
import { splitEducationLine, splitProjectLine, splitRoleLine } from "@/lib/resumeLines";
import { parseResumeTextLocally } from "@/lib/resumeParser";
import { extractCanonicalResume } from "@/lib/ats-engine-v2/extraction/resumeExtractor";
import { canonicalResumeToBuilderV2, canonicalV2ToLegacyResumeData } from "@/lib/builder/builderSchemaV2";

const RESUME = `Priya Verma
Product Analyst
priya.verma@example.com | +91 90000 11111 | Pune, India
SUMMARY
Product analyst with 4 years of experience in R&D and customer analytics.
EXPERIENCE
Product Analyst, Bluefin Retail  Jan 2023 – Present
- Built Q&A dashboards used by 40 store managers
- Cut weekly reporting time from 6 hours to 2 hours
Data Associate, Northwind Foods  Jul 2020 – Dec 2022
- Cleaned sales data for 12 regions using SQL
- Trained 5 new joiners on Excel reporting
EDUCATION
B.Com, Fergusson College, Pune  2017 – 2020
CGPA: 8.4/10
PROJECTS
Churn Predictor (Python, scikit-learn)  2022
- Predicted customer churn on 20,000 records
SKILLS
Analytics: SQL, Python, Excel, Power BI
Languages: English, Hindi, Marathi
CERTIFICATIONS
- Google Data Analytics Certificate`;

const JOB = "Lumen Shop is hiring a Senior Product Analyst. Required: SQL, Tableau, A/B testing, stakeholder management and predictive models.";

describe("AI rewrites", () => {
  it("accepts the same statement in clearer words", () => {
    expect(checkRewrite("Was responsible for cleaning sales data for 12 regions using SQL", "Cleaned sales data for 12 regions using SQL").ok).toBe(true);
    expect(checkRewrite("Made weekly reports in Excel for the finance team", "Prepared weekly Excel reports for the finance team").ok).toBe(true);
  });

  it.each([
    ["an invented number", "Cleaned sales data for 12 regions using SQL", "Cleaned sales data for 12 regions using SQL, cutting errors by 30%"],
    ["a changed number", "Trained 5 new joiners on Excel reporting", "Trained 15 new joiners on Excel reporting"],
    ["a dropped number", "Trained 5 new joiners on Excel reporting", "Trained new joiners on Excel reporting"],
    ["a new tool", "Cleaned sales data for 12 regions using SQL", "Cleaned sales data for 12 regions using SQL and Tableau"],
    ["a bigger role", "Built Q&A dashboards used by 40 store managers", "Led Q&A dashboards used by 40 store managers"],
    ["an invented outcome", "Built Q&A dashboards used by 40 store managers", "Built Q&A dashboards used by 40 store managers, improving efficiency"],
    ["words from the job advert", "Predicted customer churn on 20,000 records", "Predicted customer churn on 20,000 records for stakeholder management"],
    ["a number written as a word", "Built dashboards", "Built three dashboards"],
  ])("rejects %s", (_, original, rewrite) => {
    expect(checkRewrite(original, rewrite, JOB).ok).toBe(false);
  });

  it("offers only rewrites of bullets that are in the resume", () => {
    expect(truthfulBullets([
      { original: "Cleaned sales data for 12 regions using SQL", improved: "Used SQL to clean sales data for 12 regions" },
      { original: "Managed a budget of 2 crore", improved: "Managed a 2 crore budget" },
      { original: "Trained 5 new joiners on Excel reporting", improved: "Trained 5 new joiners on Excel reporting." },
    ], RESUME, JOB)).toEqual([{ original: "Cleaned sales data for 12 regions using SQL", improved: "Used SQL to clean sales data for 12 regions" }]);
  });

  it("keeps only the summary sentences the resume supports", () => {
    const summary = "Product analyst with 4 years of experience in customer analytics. Expert in Tableau and predictive models. Built dashboards used by 40 store managers.";
    expect(supportedSentences(summary, RESUME, JOB)).toBe("Product analyst with 4 years of experience in customer analytics. Built dashboards used by 40 store managers.");
  });
});

describe("job keywords", () => {
  it("drops filler, the company's name and what the resume already has", () => {
    expect(realMissingKeywords(["required", "Senior", "Lumen", "Tableau", "SQL", "A/B testing", "tableau", "Kubernetes"], RESUME, JOB, "Lumen Shop"))
      .toEqual(["Tableau", "A/B testing"]);
  });

  it("counts keywords itself", () => {
    expect(keywordCounts([{ keyword: "SQL", jd_count: 99, resume_count: 0, importance: "high" }], RESUME, JOB))
      .toEqual([{ keyword: "SQL", jd_count: 1, resume_count: 2, importance: "high" }]);
  });

  it("scores without punctuation, filler or years", () => {
    const result = computeAtsScore(RESUME, JOB, "Lumen Shop");
    const shown = [...result.matched_keywords, ...result.missing_top_keywords];
    expect(shown.filter((k) => /[.,:]$|^(required|senior|hiring|lumen|shop)$/.test(k))).toEqual([]);
    // 40, 6, 2, 12, 5 and 20,000: not the phone number, the years or the CGPA.
    expect(result.breakdown.find((b) => b.key === "impact")?.detail).toBe("6 quantified results detected");
  });

  it("reads experience, verbs and plurals as a person would", () => {
    const resume = ["EXPERIENCE", "Analyst, A | Jan 2020 - Dec 2021", "- Wrote reports", "Lead, B | Jul 2021 - Dec 2022", "- Cleaned data", "- Train staff",
      "EDUCATION", "B.Com | 2014 - 2017", "- Detailed notes"].join("\n");
    const result = computeAtsScore(resume, "Needs 4+ years and a report", "", ["Tableau"]);
    const detail = (key: string) => result.breakdown.find((b) => b.key === key)?.detail;
    expect(detail("experience")).toContain("3 years worked, 4 asked for");
    expect(detail("readability")).toBe("4 bullets, 75% verb-led");
    expect(result.matched_keywords).toContain("report");
    const tips = computeAtsScore("Cook", "Bengaluru. Tableau, dbt, better decisions", "", ["Tableau", "dbt"]).recommendations.join(" ");
    expect(tips).toContain("mention: Tableau, dbt");
  });

  it("keeps the tense of a rewritten line", () => {
    expect(checkRewrite("Cleaned sales data for 12 regions", "Clean sales data for 12 regions").ok).toBe(false);
    expect(checkRewrite("Was responsible for cleaning sales data", "Cleaned sales data").ok).toBe(true);
    expect(checkRewrite("Helped to write weekly reports", "Wrote weekly reports").ok).toBe(true);
  });

  it("matches whole words", () => {
    const skills = computeAtsScore("I maintain digital interest rapidly", "We need AI, Git, REST and API knowledge").breakdown.find((b) => b.key === "skills");
    expect(skills?.detail).toBe("0/4 JD skills present");
  });
});

describe("tidy wording buttons", () => {
  it("never adds anything", () => {
    expect(tidyBullet("- responsible for managing  stock records")).toBe("Managed stock records");
    expect(tidyBullet("I built a sales tracker ,used daily")).toBe("Built a sales tracker,used daily");
    expect(tidyBullet("Worked on payroll")).toBe("Worked on payroll");
    expect(tidyBullet("iOS app testing")).toBe("iOS app testing");
    expect(tidyParagraph("analyst  who likes data")).toBe("Analyst who likes data.");
  });
});

describe("reading resume headings", () => {
  it("splits roles, degrees and projects", () => {
    expect(splitRoleLine("Bluefin Retail Pvt, Ltd, Product Analyst")).toEqual({ role: "Product Analyst", org: "Bluefin Retail Pvt, Ltd", location: "" });
    expect(splitEducationLine("B.Tech, Computer Science, IIT Delhi, New Delhi")).toEqual({ degree: "B.Tech, Computer Science", school: "IIT Delhi", location: "New Delhi" });
    expect(splitProjectLine("Churn Predictor - scikit-learn")).toEqual({ name: "Churn Predictor", tech: "scikit-learn" });
  });

  const expected = {
    experience: [
      { role: "Product Analyst", company: "Bluefin Retail" },
      { role: "Data Associate", company: "Northwind Foods" },
    ],
    education: [{ degree: "B.Com", school: "Fergusson College", location: "Pune" }],
    projects: [{ name: "Churn Predictor", tech: "Python, scikit-learn" }],
  };

  it("opens a tailored resume in the builder with every part in its place", () => {
    const parsed = parseResumeTextLocally(RESUME);
    expect(parsed).toMatchObject(expected);
    expect(parsed.education).toHaveLength(1);
    expect(parsed.education[0].details).toBe("CGPA: 8.4/10");
  });

  it("imports an uploaded resume with every part in its place", () => {
    const canonical = extractCanonicalResume({ rawText: RESUME, metadata: { fileName: "a.txt" } } as never);
    const data = canonicalV2ToLegacyResumeData(canonicalResumeToBuilderV2(canonical));
    expect(data).toMatchObject(expected);
    expect(data.skills.map((s) => s.category)).toEqual(["Analytics", "Languages"]);
    expect(data.skills[0].items).toEqual(["SQL", "Python", "Excel", "Power BI"]);
  });
});

describe("AI errors", () => {
  it("speaks to the user, not the developer", () => {
    expect(describeError({ category: "rate_limited", message: "Gemini rate limit (429)" })).toEqual({ message: "Our AI is very busy right now. Please try again in a minute.", status: 429 });
    expect(describeError(new UserError("Add a summary first."))).toEqual({ message: "Add a summary first.", status: 400 });
    expect(describeError(new Error("column x does not exist")).message).toBe("Something went wrong. Please try again.");
  });
});

describe("import review", () => {
  it("lists only lines that were really left out", async () => {
    const { runUnifiedDocumentImport } = await import("@/lib/ats-engine-v2/import/importReconciliation");
    const staged = await runUnifiedDocumentImport({ kind: "text", fileName: "p.txt", text: [
      "Priya Verma", "Product Analyst", "priya@example.com", "Notice period: thirty days", "EXPERIENCE",
      "Product Analyst, Bluefin Retail  Jan 2023 – Present", "- Built weekly sales dashboards",
      "SKILLS", "Analytics: SQL, Python, Excel",
    ].join("\n") });
    expect(staged.unassignedLines.map((l) => l.text)).toEqual(["Notice period: thirty days"]);
  });
});
