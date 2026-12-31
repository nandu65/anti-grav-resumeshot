import { describe, expect, it } from "vitest";
import { applyImportToBuilderDocument, runUnifiedDocumentImport } from "@/lib/ats-engine-v2/import/importReconciliation";
import { extractCanonicalResume } from "@/lib/ats-engine-v2/extraction/resumeExtractor";
import { canonicalResumeToBuilderV2, canonicalV2ToLegacyResumeData } from "@/lib/builder/builderSchemaV2";
import { parseResumeTextLocally } from "@/lib/resumeParser";

const PLACEHOLDER = /^(?:unspecified .*|untitled.*|professional|previous employer|company|role|organization|member|institution|\(not stated\))$/i;

function importJobs(section: string, heading = "EXPERIENCE") {
  const rawText = `Priya Verma\npriya@example.com\n${heading}\n${section}\nSKILLS\nSQL, Python`;
  const doc = canonicalResumeToBuilderV2(extractCanonicalResume({ rawText, metadata: {} } as never));
  return [...doc.content.experience, ...doc.content.internships].map((e) => ({
    role: e.role, company: e.company, location: e.location, start: e.start, end: e.end, bullets: e.bullets.map((b) => b.text),
  }));
}

const LUMEN = { role: "Product Analyst", company: "Lumen Shop", location: "", start: "Jan 2022", end: "Present", bullets: ["Built dashboards", "Cut reporting time", "Trained 5 joiners"] };
const KITE = { role: "Data Analyst", company: "Kite Foods", location: "", start: "Jun 2019", end: "Dec 2021", bullets: ["Cleaned sales data"] };
const PUNE = [{ ...LUMEN, location: "Pune" }, { ...KITE, location: "Mumbai" }];
const A = "- Built dashboards\n- Cut reporting time\n- Trained 5 joiners";
const B = "- Cleaned sales data";

const REPORTED = `Product Analyst, Lumen Shop\nJan 2022 - Present\n${A}\nData Analyst, Kite Foods\nJun 2019 - Dec 2021\n${B}`;

describe("reading jobs from an uploaded resume", () => {
  it.each([
    ["dates on their own line", REPORTED],
    ["dates in brackets on their own line", `Product Analyst, Lumen Shop\n(Jan 2022 – Present)\n${A}\nData Analyst, Kite Foods\n(Jun 2019 – Dec 2021)\n${B}`],
    ["dates with a length of time", `Product Analyst | Lumen Shop\nJan 2022 - Present · 4 yrs 2 mos\n${A}\nData Analyst | Kite Foods\nJun 2019 - Dec 2021 (2 years 7 months)\n${B}`],
    ["title, company and dates on three lines", `Product Analyst\nLumen Shop\nJan 2022 - Present\n${A}\nData Analyst\nKite Foods\nJun 2019 - Dec 2021\n${B}`],
    ["company, title and dates on three lines", `Lumen Shop\nProduct Analyst\nJan 2022 - Present\n${A}\nKite Foods\nData Analyst\nJun 2019 - Dec 2021\n${B}`],
    ["company, then title with dates", `Lumen Shop\nProduct Analyst  Jan 2022 - Present\n${A}\nKite Foods\nData Analyst  Jun 2019 - Dec 2021\n${B}`],
    ["title, then company with dates", `Product Analyst\nLumen Shop  Jan 2022 - Present\n${A}\nData Analyst\nKite Foods  Jun 2019 - Dec 2021\n${B}`],
    ["title with dates, then company", `Product Analyst  Jan 2022 - Present\nLumen Shop\n${A}\nData Analyst  Jun 2019 - Dec 2021\nKite Foods\n${B}`],
    ["company with dates, then title", `Lumen Shop  Jan 2022 - Present\nProduct Analyst\n${A}\nKite Foods  Jun 2019 - Dec 2021\nData Analyst\n${B}`],
    ["dates above the title", `Jan 2022 - Present\nProduct Analyst, Lumen Shop\n${A}\nJun 2019 - Dec 2021\nData Analyst, Kite Foods\n${B}`],
    ["dates above title and company", `Jan 2022 - Present\nProduct Analyst\nLumen Shop\n${A}\nJun 2019 - Dec 2021\nData Analyst\nKite Foods\n${B}`],
    ["one line with commas", `Product Analyst, Lumen Shop  Jan 2022 - Present\n${A}\nData Analyst, Kite Foods  Jun 2019 - Dec 2021\n${B}`],
    ["one line with pipes", `Product Analyst | Lumen Shop | Jan 2022 - Present\n${A}\nData Analyst | Kite Foods | Jun 2019 - Dec 2021\n${B}`],
    ["one line with dashes, company first", `Lumen Shop — Product Analyst (Jan 2022 – Present)\n${A}\nKite Foods — Data Analyst (Jun 2019 – Dec 2021)\n${B}`],
    ["one line with 'at'", `Product Analyst at Lumen Shop  Jan 2022 - Present\n${A}\nData Analyst at Kite Foods  Jun 2019 - Dec 2021\n${B}`],
    ["text without bullet marks", REPORTED.replace(/^- /gm, "")],
  ])("%s", (_, section) => {
    expect(importJobs(section)).toEqual([LUMEN, KITE]);
  });

  it.each([
    ["on the job line", `Product Analyst, Lumen Shop, Pune\nJan 2022 - Present\n${A}\nData Analyst, Kite Foods, Mumbai\nJun 2019 - Dec 2021\n${B}`],
    ["beside the dates", `Product Analyst, Lumen Shop\nPune | Jan 2022 - Present\n${A}\nData Analyst, Kite Foods\nMumbai | Jun 2019 - Dec 2021\n${B}`],
    ["beside the company", `Product Analyst\nLumen Shop, Pune\nJan 2022 - Present\n${A}\nData Analyst\nKite Foods, Mumbai\nJun 2019 - Dec 2021\n${B}`],
    ["on a line of its own", `Product Analyst\nLumen Shop\nPune\nJan 2022 - Present\n${A}\nData Analyst\nKite Foods\nMumbai\nJun 2019 - Dec 2021\n${B}`],
  ])("keeps the place when it is %s", (_, section) => {
    expect(importJobs(section)).toEqual(PUNE);
  });

  it.each([
    ["company, title, dates", `LUMEN SHOP\nProduct Analyst\nJan 2022 - Present\n${A}\nKITE FOODS\nData Analyst\nJun 2019 - Dec 2021\n${B}`],
    ["company, then title with dates", `LUMEN SHOP\nProduct Analyst  Jan 2022 - Present\n${A}\nKITE FOODS\nData Analyst  Jun 2019 - Dec 2021\n${B}`],
    ["title with dates, then company", `Product Analyst  Jan 2022 - Present\nLUMEN SHOP\n${A}\nData Analyst  Jun 2019 - Dec 2021\nKITE FOODS\n${B}`],
    ["title, company, dates, all in capitals", `PRODUCT ANALYST\nLUMEN SHOP\nJan 2022 - Present\n${A}\nDATA ANALYST\nKITE FOODS\nJun 2019 - Dec 2021\n${B}`],
    ["dates first", `Jan 2022 - Present\nLUMEN SHOP\nProduct Analyst\n${A}\nJun 2019 - Dec 2021\nKITE FOODS\nData Analyst\n${B}`],
  ])("keeps names in capitals in the job: %s", (_, section) => {
    const lower = (jobs: ReturnType<typeof importJobs>) => jobs.map((j) => ({ ...j, role: j.role.toLowerCase(), company: j.company.toLowerCase() }));
    expect(lower(importJobs(section))).toEqual(lower([LUMEN, KITE]));
  });

  it.each([
    ["with bullets", "HOBBIES\n- Chess"],
    ["with dates", "WORKSHOPS\nDesign Week  Jan 2020 - Feb 2020"],
    ["with an unusual name", "FUN FACTS\n- Ran a marathon"],
    ["right before education", "FUN FACTS\nEDUCATION\nB.Com, Fergusson College  2017 - 2020"],
  ])("still ends the jobs at another section in capitals %s", (_, extra) => {
    expect(importJobs(`${REPORTED}\n${extra}`)).toEqual([LUMEN, KITE]);
  });

  it("reads internships and jobs without bullets", () => {
    expect(importJobs("Marketing Intern, Lumen Shop\nMay 2021 - Jul 2021\nSales Intern, Kite Foods\nMay 2020 - Jul 2020", "INTERNSHIPS")).toMatchObject([
      { role: "Marketing Intern", company: "Lumen Shop", start: "May 2021", end: "Jul 2021", bullets: [] },
      { role: "Sales Intern", company: "Kite Foods", start: "May 2020", end: "Jul 2020", bullets: [] },
    ]);
  });

  it("reads a single date on its own line", () => {
    expect(importJobs("Marketing Intern, Lumen Shop\nJune 2021\n- Ran a survey")).toMatchObject([{ role: "Marketing Intern", company: "Lumen Shop", start: "", end: "June 2021", bullets: ["Ran a survey"] }]);
  });

  it("does not take the rest of a wrapped bullet for a job", () => {
    const jobs = importJobs(`Product Analyst, Lumen Shop\nJan 2022 - Present\n- Built dashboards used by\nStore managers\n- Grew online sales\nfrom 2019 - 2021 by 5% using SQL\nrunning at scale\nData Analyst, Kite Foods\nJun 2019 - Dec 2021\n${B}`);
    expect(jobs).toEqual([
      { ...LUMEN, bullets: ["Built dashboards used by", "Store managers", "Grew online sales", "from 2019 - 2021 by 5% using SQL", "running at scale"] },
      KITE,
    ]);
  });

  it("leaves out the company of a second job at the same place, and never guesses it", () => {
    expect(importJobs(`Lumen Shop\nSenior Analyst\nJan 2022 - Present\n${A}\nAnalyst\nJun 2019 - Dec 2021\n${B}`)).toMatchObject([
      { role: "Senior Analyst", company: "Lumen Shop" },
      { role: "Analyst", company: "", start: "Jun 2019", bullets: ["Cleaned sales data"] },
    ]);
  });

  it("agrees with the reader used for tailored resumes", () => {
    const parsed = parseResumeTextLocally(`Priya Verma\nEXPERIENCE\n${REPORTED}`);
    expect(parsed.experience).toEqual([LUMEN, KITE]);
  });
});

describe("missing titles and names", () => {
  it.each([
    ["only bullets", "- Built dashboards"],
    ["only dates", "Jan 2022 - Present\n- Built dashboards"],
    ["only a title", "Freelance Designer\n- Built dashboards"],
  ])("stay empty with %s", (_, section) => {
    const parsed = parseResumeTextLocally(`Priya Verma\nEXPERIENCE\n${section}\nLEADERSHIP\n${section}`);
    const jobs = [...importJobs(section), ...parsed.experience, ...(parsed.leadership ?? []).map((l) => ({ ...l, company: l.organization }))];
    expect(jobs.length).toBeGreaterThan(1);
    for (const job of jobs) {
      expect(job.role).not.toMatch(PLACEHOLDER);
      expect(job.company).not.toMatch(PLACEHOLDER);
      expect(job.bullets).toEqual(["Built dashboards"]);
    }
  });

  it("are pointed out in the import review and never printed", async () => {
    const staged = await runUnifiedDocumentImport({ kind: "text", fileName: "p.txt", text: `Priya Verma\nEXPERIENCE\n- Built dashboards\nEDUCATION\nB.Com  2017 - 2020` });
    expect(staged.ambiguousFields.map((f) => f.id)).toEqual(expect.arrayContaining(["amb_exp_heading", "amb_edu_school"]));
    const data = canonicalV2ToLegacyResumeData(staged.stagedDocument);
    expect(data.experience).toMatchObject([{ role: "", company: "", bullets: ["Built dashboards"] }]);
    expect(data.education).toMatchObject([{ degree: "B.Com", school: "" }]);
    // Two untitled jobs are not duplicates of each other.
    expect(applyImportToBuilderDocument(staged.stagedDocument, staged, "merge_selected").content.experience).toHaveLength(2);
  });

  it("leaves nothing of the reported resume unassigned", async () => {
    const staged = await runUnifiedDocumentImport({ kind: "text", fileName: "p.txt", text: `Priya Verma\nExperience\n${REPORTED}` });
    expect(staged.unassignedLines).toEqual([]);
    expect(staged.ambiguousFields).toEqual([]);
    expect(staged.summaryCounts.experienceCount).toBe(2);
  });
});

describe("reading the top of a resume and education dates", () => {
  const read = (contact: string) => canonicalResumeToBuilderV2(extractCanonicalResume({
    rawText: `Kavya Menon\n${contact}\nEDUCATION\nB.Com, Christ University\n2016 - 2019\nSKILLS\nSQL`, metadata: {},
  } as never));

  it.each(["Bengaluru | +91 98765 43210 | kavya@example.com", "Pune, Maharashtra\nkavya@example.com"])("keeps a city out of the job title: %s", (contact) => {
    const data = canonicalV2ToLegacyResumeData(read(contact));
    expect(data.title ?? "").toBe("");
    expect(data.location).toMatch(/^(Bengaluru|Pune, Maharashtra)$/);
    expect(parseResumeTextLocally(`Kavya Menon\n${contact.split(" | ").join("\n")}\nSKILLS\nSQL`).title).toBe("");
  });

  it("still reads a real job title", () => {
    expect(canonicalV2ToLegacyResumeData(read("Data Analyst | Bengaluru")).title).toBe("Data Analyst");
  });

  it("shows education dates once", () => {
    const [school] = canonicalV2ToLegacyResumeData(read("kavya@example.com")).education;
    expect([school.start, school.end]).toEqual(["2016", "2019"]);
    expect(`${(school as { gpa?: string }).gpa ?? ""}${school.details ?? ""}`).toBe("");
  });
});
