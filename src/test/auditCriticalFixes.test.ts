import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { scoreTemplate, TEMPLATE_META } from "@/components/PreferenceFilterBar";
import { DEFAULT_PREFS } from "@/components/TemplatePreferencesWizard";
import { TEMPLATES } from "@/lib/resumeTemplates";
import { buildTailoredResume, hasResumeContent } from "@/lib/tailoredResume";
import { getFunctionErrorBody, getFunctionErrorMessage } from "@/lib/functionError";
import { getPricingVariant } from "@/lib/abTest";
import { FREE_TRACKED_JOBS, MAX_CHECKS, MAX_NAMES, MAX_PACK_PRICE, MAX_POLISHES, MAX_PRICE, PRO_CHECKS, PRO_NAMES, PRO_POLISHES, RESUME_POLISHES, PACK_PRICE, PRO_PRICE, RESUME_PRICE } from "@/lib/prices";
import { MONTHLY_PAISE } from "../../supabase/functions/_shared/proPlan";
import { openTailoredResumeInBuilder } from "@/lib/builder/openTailoredResume";
import { getScopedItem, setScopedItem } from "@/lib/builder/userScopedStorage";
import { isPrivateOrReservedIp } from "../../supabase/functions/_shared/safeUrl";
import { isAllowedRequest } from "../../api/export-pdf";

const RESUME = `Sample User
Product Analyst
sample@example.com | +91 98765 43210 | Bengaluru, India

EXPERIENCE
Product Analyst, Acme Ltd 2022 - Present
- Built weekly dashboards in SQL
- Reduced report turnaround from 3 days to 4 hours

EDUCATION
Example University
B.Sc. Statistics 2018 - 2021

SKILLS
SQL, Excel, Python`;

describe("template preferences", () => {
  it("has metadata for every template", () => {
    expect(TEMPLATES.filter((t) => !TEMPLATE_META[t.id]).map((t) => t.id)).toEqual([]);
  });

  it("ranks every template without throwing", () => {
    for (const prefs of [DEFAULT_PREFS, { ...DEFAULT_PREFS, style: "modern" as const, photo: "with" as const, columns: 1 as const }]) {
      expect(() => TEMPLATES.map((t) => scoreTemplate(t.id, prefs))).not.toThrow();
    }
  });
});

describe("buildTailoredResume", () => {
  const resume = buildTailoredResume({
    resume_text: RESUME,
    professional_summary: "Analyst focused on reporting.",
    improved_bullets: [{ original: "Built weekly dashboards in SQL.", improved: "Built weekly SQL dashboards for 40 stakeholders" }],
  });

  it("keeps the person's own details", () => {
    expect(resume.name).toBe("Sample User");
    expect(resume.email).toBe("sample@example.com");
    expect(resume.phone).toContain("98765");
    expect(resume.location).toBe("Bengaluru, India");
    expect(resume.experience).toHaveLength(1);
    expect(resume.education).toHaveLength(1);
  });

  it("applies rewrites and leaves other bullets alone", () => {
    expect(resume.summary).toBe("Analyst focused on reporting.");
    expect(resume.experience[0].bullets).toEqual([
      "Built weekly SQL dashboards for 40 stakeholders",
      "Reduced report turnaround from 3 days to 4 hours",
    ]);
  });

  it("never adds skills the person did not list", () => {
    const source = {
      resume_text: RESUME,
      professional_summary: null,
      improved_bullets: null,
      missing_keywords: ["Snowflake"],
      skills_to_add: ["Tableau"],
    };
    expect(buildTailoredResume(source).skills.flatMap((s) => s.items)).toEqual(["SQL", "Excel", "Python"]);
  });

  it("does not use the first job as the headline when there is none", () => {
    const data = buildTailoredResume({ resume_text: RESUME.replace("Product Analyst\n", ""), professional_summary: null, improved_bullets: null });
    expect(data.title).toBe("");
  });

  it("still reads resumes saved as builder data", () => {
    const saved = JSON.stringify({ name: "Json User", experience: [{ company: "A", role: "B", location: "", start: "", end: "", bullets: ["x"] }] });
    const data = buildTailoredResume({ resume_text: saved, professional_summary: null, improved_bullets: null });
    expect(data.name).toBe("Json User");
    expect(data.experience).toHaveLength(1);
  });

  it("reports text without recognisable sections", () => {
    const data = buildTailoredResume({ resume_text: "just some words", professional_summary: null, improved_bullets: null });
    expect(hasResumeContent(data)).toBe(false);
    expect(hasResumeContent(resume)).toBe(true);
  });
});

describe("openTailoredResumeInBuilder", () => {
  beforeEach(() => localStorage.clear());

  it("replaces the open document and keeps the old one as a version", () => {
    setScopedItem("rs-current-resume-v2", JSON.stringify({ schemaVersion: "2.0.0", content: { marker: "old" } }));
    const data = buildTailoredResume({ resume_text: RESUME, professional_summary: null, improved_bullets: null });
    openTailoredResumeInBuilder(data, "the job", "modern");

    expect(getScopedItem("rs-current-resume-v2")).toBeNull();
    expect(JSON.parse(getScopedItem("rs-current-resume")!).name).toBe("Sample User");
    const versions = JSON.parse(getScopedItem("rs-resume-versions-v2")!);
    expect(versions).toHaveLength(1);
    expect(versions[0].document.content.marker).toBe("old");
  });
});

describe("function errors", () => {
  it("shows the server's message from the response body", async () => {
    const error = {
      message: "Edge Function returned a non-2xx status code",
      context: new Response(JSON.stringify({ error: "You've used all 1 scans", code: "limit_reached" }), { status: 402 }),
    };
    expect(await getFunctionErrorMessage(error)).toBe("You've used all 1 scans");
    expect(await getFunctionErrorBody(error)).toEqual({ error: "You've used all 1 scans", code: "limit_reached" });
  });

  it("falls back when the body is not JSON", async () => {
    expect(await getFunctionErrorMessage({ message: "Bad gateway", context: new Response("<html>") })).toBe("Bad gateway");
    expect(await getFunctionErrorMessage(null, "Fallback")).toBe("Fallback");
    const ended = { context: new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 }) };
    expect(await getFunctionErrorMessage(ended)).toBe("Your sign-in has ended. Please sign in again to continue.");
  });
});

it("always shows the price the server charges", () => {
  localStorage.setItem("rs_pricing_variant_v1", "a49");
  expect(PRO_PRICE).toBe(`₹${MONTHLY_PAISE.pro / 100}`);
  expect(MAX_PRICE).toBe(`₹${MONTHLY_PAISE.max / 100}`);
  expect(getPricingVariant()).toBe("c149");
  const order = readFileSync("supabase/functions/razorpay-create-order/index.ts", "utf8");
  expect(order).toContain(`resume_pass: ${Number(RESUME_PRICE.slice(1)) * 100}`);
  expect(order).toContain(`pro_pack: ${Number(PACK_PRICE.slice(1)) * 100}, max_pack: ${Number(MAX_PACK_PRICE.slice(1)) * 100}`);
  const polish = readFileSync("supabase/functions/generate-resume/index.ts", "utf8");
  expect(polish).toContain(`PRO_POLISHES = ${PRO_POLISHES};`);
  expect(polish).toContain(`MAX_POLISHES = ${MAX_POLISHES};`);
  expect(polish).toContain(`RESUME_POLISHES = ${RESUME_POLISHES};`);
  const database = readFileSync("supabase/migrations/20270102100000_max_plan.sql", "utf8");
  expect(database).toContain(`WHEN 'max' THEN ${MAX_NAMES} ELSE ${PRO_NAMES} END`);
  expect(database).toContain(`WHEN 'max' THEN ${MAX_CHECKS} WHEN 'pro' THEN ${PRO_CHECKS}`);
  expect(database).toContain(`>= ${FREE_TRACKED_JOBS} THEN`);
});

describe("outbound address checks", () => {
  it.each(["127.0.0.1", "10.1.2.3", "169.254.169.254", "[::1]", "[::ffff:7f00:1]", "[::ffff:a9fe:a9fe]", "[fd00::1]", "[fe80::1]", "[64:ff9b::7f00:1]", "[2002:7f00:1::]"])(
    "blocks %s",
    (ip) => expect(isPrivateOrReservedIp(ip)).toBe(true),
  );
  it.each(["8.8.8.8", "[2606:4700::1111]", "example.com", "fcbarcelona.com", "fda.gov"])("allows %s", (host) =>
    expect(isPrivateOrReservedIp(host)).toBe(false),
  );
});

describe("PDF renderer requests", () => {
  const host = "app.example.com";
  it.each([
    ["https://fonts.googleapis.com/css2?family=Inter", "stylesheet"],
    ["https://fonts.gstatic.com/s/inter.woff2", "font"],
    ["https://app.example.com/assets/index.css", "stylesheet"],
    ["data:image/png;base64,AAAA", "image"],
  ])("allows %s", (url, type) => expect(isAllowedRequest(url, type, host)).toBe(true));
  it.each([
    ["http://169.254.169.254/latest/meta-data/", "image"],
    ["https://attacker.example/x.css", "stylesheet"],
    ["https://app.example.com/api/export-pdf", "image"],
    ["https://app.example.com/assets/index.js", "script"],
    ["https://fonts.gstatic.com/frame", "document"],
    ["file:///etc/passwd", "image"],
  ])("blocks %s", (url, type) => expect(isAllowedRequest(url, type, host)).toBe(false));
});

describe("the AI behind the site stays unnamed", () => {
  it.each([
    "src/pages/Index.tsx",
    "src/pages/Pricing.tsx",
    "src/pages/legal/Privacy.tsx",
    "src/pages/legal/Terms.tsx",
    "src/components/builder/IntelligentAssistantPanel.tsx",
    "src/components/ats-v2/CoverLetterStudioV2.tsx",
  ])("%s", (file) => {
    expect(readFileSync(file, "utf8")).not.toMatch(/gemini|openai|session\.modelUsed|telemetry\.modelUsed/i);
  });
});
