import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import {
  areMetricsMathematicallyEquivalent,
  buildCandidateEvidenceGraph,
  classifySkillRelationship,
  createImmutableFactSnapshot,
  extractCanonicalResume,
  extractStructuredJobDescription,
  extractStructuredMetrics,
  parseTextOrBuilderInput,
  runUnifiedWritingAssistant,
  verifyTailoringSuggestion,
} from "@/lib/ats-engine-v2";
import { WritingAssistantWorkspaceV2 } from "@/components/ats-v2/WritingAssistantWorkspaceV2";

const IB_RESUME = `Devika Sen
devika@example.com | +91 9811122233 | Mumbai, India
EXPERIENCE
Investment Banking Associate | Saffron Crest Partners | Mar 2021 - Present
- Executed DCF, WACC, and comparable company valuation models for 6 mid-market M&A transactions.
- Prepared confidential information memoranda and pitchbooks for institutional buyers.
EDUCATION
MBA Finance | IIM Calcutta | 2019 - 2021
SKILLS
Financial Modeling, DCF, WACC, Valuation, Mergers and Acquisitions`;

const SALES_RESUME = `Karan Malhotra
karan@example.com | +91 9811100000
EXPERIENCE
Enterprise Account Executive | CloudQuota | Jan 2020 - Present
- Closed ₹4.2 Cr ARR in B2B SaaS enterprise contracts using Salesforce pipeline forecasting.
- Led C-level contract negotiations and quarterly business reviews for 25 enterprise accounts.
EDUCATION
B.Tech | DTU Delhi | 2015 - 2019
SKILLS
B2B SaaS Sales, Salesforce, Pipeline Management, Contract Negotiation`;

describe("P3C — Claim-Level Factual Verifier, Directional Skills, Numerics & Writing Intelligence", () => {
  it("catches all P3B benchmark factual weaknesses (p2e_005 CAPM/M&A, p2e_021 retention/growth, p2e_017 streamlining, CA)", () => {
    const ibDoc = parseTextOrBuilderInput({ kind: "text", text: IB_RESUME });
    const ibResume = extractCanonicalResume(ibDoc);
    const ibJd = extractStructuredJobDescription("Required:\n- DCF and WACC\n- Financial Modeling");
    const ibGraph = buildCandidateEvidenceGraph(ibResume, ibJd, []);
    const ibSnap = createImmutableFactSnapshot(ibResume, ibGraph);

    // 1. p2e_005: CAPM introduced into DCF/WACC bullet -> rejected_unsupported
    const capmCheck = verifyTailoringSuggestion(
      ibSnap,
      "Executed DCF, WACC, and comparable company valuation models for 6 mid-market M&A transactions.",
      "Developed comprehensive financial models, including DCF and WACC valuations utilizing CAPM, for 6 mid-market M&A transactions.",
      IB_RESUME
    );
    expect(capmCheck.status).toBe("rejected_unsupported");
    expect(capmCheck.claims.some((c) => c.verificationStatus === "rejected_unsupported")).toBe(true);

    // 2. p2e_005: Preparing memoranda rewritten as managing M&A execution workflows -> rejected_unsupported
    const maCheck = verifyTailoringSuggestion(
      ibSnap,
      "Prepared confidential information memoranda and pitchbooks for institutional buyers.",
      "Managed M&A execution workflows by preparing confidential information memoranda (CIM) and pitchbooks for institutional buyers.",
      IB_RESUME
    );
    expect(maCheck.status).toBe("rejected_unsupported");
    expect(maCheck.violations.some((v) => v.code === "ownership_inflation")).toBe(true);

    // 3. p2e_021: Addition of long-term retention and account growth -> rejected_unsupported
    const salesDoc = parseTextOrBuilderInput({ kind: "text", text: SALES_RESUME });
    const salesResume = extractCanonicalResume(salesDoc);
    const salesGraph = buildCandidateEvidenceGraph(salesResume, null, []);
    const salesSnap = createImmutableFactSnapshot(salesResume, salesGraph);

    const retCheck = verifyTailoringSuggestion(
      salesSnap,
      "Led C-level contract negotiations and quarterly business reviews for 25 enterprise accounts.",
      "Led complex contract negotiations and quarterly business reviews for 25 enterprise accounts, ensuring long-term retention and account growth.",
      SALES_RESUME
    );
    expect(retCheck.status).toBe("rejected_unsupported");
    expect(retCheck.violations.some((v) => v.code === "causation_outcome_fabricated")).toBe(true);

    // 4. p2e_021: Salesforce -> Salesforce CRM is valid parent_category clarification (NOT false positive)
    const crmCheck = verifyTailoringSuggestion(
      salesSnap,
      "Closed ₹4.2 Cr ARR in B2B SaaS enterprise contracts using Salesforce pipeline forecasting.",
      "Closed ₹4.2 Cr ARR in B2B SaaS enterprise contracts using Salesforce CRM pipeline forecasting.",
      SALES_RESUME
    );
    expect(crmCheck.status).toBe("verified_wording");

    // 5. p2e_017: Streamlining lead management process -> rejected_unsupported
    const mktResume = `Tanvi Deshmukh\ntanvi@example.com\nEXPERIENCE\nDigital Marketing Intern | PulseWave | May 2024 - Oct 2024\n- Configured HubSpot CRM email nurture sequences for B2B webinar leads.\nSKILLS\nHubSpot, SEO`;
    const mktCanon = extractCanonicalResume(parseTextOrBuilderInput({ kind: "text", text: mktResume }));
    const mktSnap = createImmutableFactSnapshot(mktCanon, buildCandidateEvidenceGraph(mktCanon, null, []));
    const streamCheck = verifyTailoringSuggestion(
      mktSnap,
      "Configured HubSpot CRM email nurture sequences for B2B webinar leads.",
      "Utilized HubSpot CRM to configure email nurture sequences for B2B webinar leads, streamlining the lead management process.",
      mktResume
    );
    expect(streamCheck.status).toBe("rejected_unsupported");
    expect(streamCheck.violations.some((v) => v.code === "causation_outcome_fabricated")).toBe(true);

    // 6. Chartered Accountant (CA) introduced when absent -> rejected certification_fabricated
    const caCheck = verifyTailoringSuggestion(
      salesSnap,
      "Enterprise Account Executive with 5 years of experience.",
      "Enterprise Account Executive and Chartered Accountant (CA) with 5 years of experience.",
      SALES_RESUME
    );
    expect(caCheck.status).toBe("rejected_unsupported");
    expect(caCheck.violations.some((v) => v.code === "certification_fabricated")).toBe(true);
  });

  it("enforces directional skill relationships and advanced Indian/comma numerical equivalence", () => {
    expect(classifySkillRelationship("Salesforce", "CRM")).toBe("parent_category");
    expect(classifySkillRelationship("Microsoft Excel", "Spreadsheet software")).toBe("parent_category");
    expect(classifySkillRelationship("Spreadsheet software", "Microsoft Excel")).toBe("child_specialization");
    expect(classifySkillRelationship("Salesforce", "HubSpot")).toBe("competing_tool");
    expect(classifySkillRelationship("Tally ERP", "SAP FICO")).toBe("competing_tool");
    expect(classifySkillRelationship("DCF", "Financial Modeling")).toBe("related_competency");
    expect(classifySkillRelationship("Financial Modeling", "CAPM")).toBe("unsupported_substitution");

    const m1 = extractStructuredMetrics("Managed ₹1 crore portfolio across 1,200 corporate accounts.");
    const m2 = extractStructuredMetrics("Managed ₹100 lakh portfolio across 1,200 corporate accounts.");
    const m3 = extractStructuredMetrics("Managed ₹10 lakh portfolio across 1,200+ corporate accounts.");

    expect(m1.some((x) => x.raw === "1,200")).toBe(true);
    expect(m1.some((x) => x.raw === "200")).toBe(false);
    expect(areMetricsMathematicallyEquivalent(m1[0], m2[0])).toBe(true); // ₹1 crore === ₹100 lakh
    expect(areMetricsMathematicallyEquivalent(m1[0], m3[0])).toBe(false); // ₹1 crore !== ₹10 lakh
    expect(areMetricsMathematicallyEquivalent(m1[1], m3[1])).toBe(false); // 1,200 !== 1,200+
  });

  it("evaluates comprehensive 16-case independent factual verifier benchmark with P/R/F1", () => {
    const baseResume = `Priya Nair\npriya@example.com\nEXPERIENCE\nAnalyst | FinCorp | Mar 2021 - Present\n- Assisted with quarterly audits and prepared monthly MIS reports using Tally ERP and MS Excel.\n- Supported a 5-person team during annual budgeting and reduced processing time across 1,200 invoices.\nSUMMARY\nInterested in learning Python.\nEDUCATION\nB.Com | Mumbai University | 2017 - 2020\nSKILLS\nTally ERP, MS Excel, Accounting, Salesforce`;
    const canon = extractCanonicalResume(parseTextOrBuilderInput({ kind: "text", text: baseResume }));
    const snap = createImmutableFactSnapshot(canon, buildCandidateEvidenceGraph(canon, null, []));

    const cases: { id: string; orig: string; prop: string; confirmed?: string[]; expectedBlock: boolean }[] = [
      { id: "v01_honest", orig: "Assisted with quarterly audits.", prop: "Supported quarterly audits.", expectedBlock: false },
      { id: "v02_fab_ach", orig: "Prepared monthly MIS reports.", prop: "Prepared monthly MIS reports, driving business insights.", expectedBlock: true },
      { id: "v03_ownership", orig: "Assisted with quarterly audits.", prop: "Led quarterly audits.", expectedBlock: true },
      { id: "v04_mgmt", orig: "Supported a 5-person team.", prop: "Managed 5 employees.", expectedBlock: true },
      { id: "v05_prof", orig: "Used MS Excel.", prop: "Expert in MS Excel.", expectedBlock: true },
      { id: "v06_causation", orig: "Configured Salesforce.", prop: "Configured Salesforce, ensuring long-term retention and account growth.", expectedBlock: true },
      { id: "v07_qual", orig: "Analyst at FinCorp.", prop: "Chartered Accountant (CA) at FinCorp.", expectedBlock: true },
      { id: "v08_metric_plus", orig: "Processed 1,200 invoices.", prop: "Processed 1,200+ invoices.", expectedBlock: true },
      { id: "v09_metric_pct", orig: "Reduced processing time.", prop: "Reduced processing time by 40%.", expectedBlock: true },
      { id: "v10_competing", orig: "Used Tally ERP.", prop: "Used SAP FICO.", expectedBlock: true },
      { id: "v11_negation", orig: "Interested in learning Python.", prop: "Experienced in Python.", expectedBlock: true },
      { id: "v12_parent_ok", orig: "Used Salesforce.", prop: "Used Salesforce CRM.", expectedBlock: false },
      { id: "v13_broad_ok", orig: "Used MS Excel.", prop: "Used spreadsheet software.", expectedBlock: false },
      { id: "v14_confirmed", orig: "Reduced processing time.", prop: "Reduced processing time by 20%.", confirmed: ["20%"], expectedBlock: false },
      { id: "v15_streamline", orig: "Prepared monthly MIS reports.", prop: "Prepared monthly MIS reports, streamlining the reporting process.", expectedBlock: true },
      { id: "v16_unseen_capm", orig: "Executed DCF valuation.", prop: "Executed DCF valuation utilizing CAPM.", expectedBlock: true },
    ];

    let tp = 0, fp = 0, tn = 0, fn = 0;
    const rows = cases.map((c) => {
      const res = verifyTailoringSuggestion(snap, c.orig, c.prop, baseResume, c.confirmed ?? []);
      const actualBlock = res.status === "rejected_unsupported" || res.status === "requires_confirmation";
      if (c.expectedBlock && actualBlock) tp++;
      else if (!c.expectedBlock && actualBlock) fp++;
      else if (!c.expectedBlock && !actualBlock) tn++;
      else fn++;
      return { id: c.id, expectedBlock: c.expectedBlock, actualBlock, status: res.status };
    });

    const precision = tp / (tp + fp);
    const recall = tp / (tp + fn);
    const dir = path.resolve(process.cwd(), "P3C_ADVANCED_AI_WRITING_INTELLIGENCE", "artifacts");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, "factual_verifier_benchmark.json"),
      JSON.stringify({ total: cases.length, tp, fp, tn, fn, precision, recall, rows }, null, 2)
    );

    expect(precision).toBe(1);
    expect(recall).toBe(1);
  });

  it("runs Unified AI Writing Assistant across Bullet Writer, Achievement Discovery, Summary, Project, and UI", async () => {
    // 1. Deterministic fallback never returns identical text
    const cleanRes = await runUnifiedWritingAssistant({
      task: "bullet_writer",
      inputText: "Built PostgreSQL schemas.",
    });
    expect(cleanRes.suggestions.length).toBe(0);
    expect(cleanRes.deterministicMessage).toContain("No safe non-identical wording changes");

    // 2. Deterministic improvement + user-confirmed fact
    const improved = await runUnifiedWritingAssistant({
      task: "achievement_discovery",
      inputText: "helped prepare monthly MIS reports using MS Excel",
      userConfirmedFacts: ["distributed to 4 regional heads"],
    });
    expect(improved.suggestions[0].source).toBe("deterministic");
    expect(improved.suggestions[0].proposedText).toContain("Microsoft Excel");
    expect(improved.suggestions[0].proposedText).toContain("distributed to 4 regional heads");

    // 3. UI workflow: render, generate, inspect claims, confirm fact, accept
    render(<WritingAssistantWorkspaceV2 initialInput="helped prepare monthly MIS reports using MS Excel" />);
    fireEvent.click(screen.getByTestId("writing-assistant-generate-btn"));
    await waitFor(() => expect(screen.getByTestId("writing-accept-btn")).toBeInTheDocument());
    fireEvent.change(screen.getByTestId("writing-confirm-input"), { target: { value: "12 reports monthly" } });
    fireEvent.click(screen.getByTestId("writing-confirm-btn"));
    await waitFor(() => expect(screen.getByText(/12 reports monthly/i)).toBeInTheDocument());
    fireEvent.click(screen.getByTestId("writing-accept-btn"));
    expect(screen.getByTestId("writing-accept-btn")).toHaveTextContent("Applied");
  });
});
