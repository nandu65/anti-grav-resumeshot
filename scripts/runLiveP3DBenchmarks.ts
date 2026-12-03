/**
 * Live P3D Benchmark Runner:
 * - 30 Live Cover Letter Writing Tasks (gemini-3-flash-preview)
 * - 12 Live Company Research Cases (gemini-3-flash-preview + Google Search Grounding)
 *
 * Loads GEMINI_API_KEY strictly from .env.local (never logged or committed).
 */
import fs from "node:fs";
import path from "node:path";
import {
  buildJobApplicationContext,
  createGeminiCompanyResearchAdapter,
  createGeminiCoverLetterAdapter,
  generateVerifiedCoverLetter,
  runCompanyIntelligence,
  CompanyResearchCache,
  type CoverLetterCareerPersona,
  type CoverLetterWritingMode,
} from "../src/lib/ats-engine-v2/index.ts";

function loadEnvLocal(): string | undefined {
  const envPath = path.resolve(".env.local");
  if (!fs.existsSync(envPath)) return process.env.GEMINI_API_KEY;
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (k === "GEMINI_API_KEY" && v) return v;
  }
  return process.env.GEMINI_API_KEY;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const COVER_LETTER_CASES: Array<{
  id: string;
  domain: string;
  persona: CoverLetterCareerPersona;
  mode: CoverLetterWritingMode;
  company: string;
  role: string;
  resume: string;
  jd: string;
}> = [
  { id: "cl_live_01", domain: "Finance & Accounting", persona: "experienced", mode: "professional", company: "Deloitte India", role: "FP&A Senior Analyst", resume: "Priya Nair. 4 years in FP&A, monthly MIS reporting, variance analysis in Excel and Power BI at FinCorp.", jd: "FP&A Senior Analyst: 3+ years FP&A, Excel, Power BI, variance analysis." },
  { id: "cl_live_02", domain: "Investment Banking", persona: "mba_student", mode: "formal", company: "Kotak Mahindra Capital", role: "Investment Banking Associate", resume: "Rohan Mehta. MBA Finance, summer intern at boutique M&A advisory, built DCF and comparable company valuation models in Excel.", jd: "IB Associate: Financial modeling, DCF, M&A execution support, Excel." },
  { id: "cl_live_03", domain: "Banking Operations", persona: "experienced", mode: "concise", company: "HDFC Bank", role: "Operations Manager", resume: "Neha Kulkarni. 5 years in retail banking operations, KYC verification, NEFT/RTGS reconciliation, and branch audit compliance.", jd: "Operations Manager: Banking reconciliation, KYC/AML compliance, audit readiness." },
  { id: "cl_live_04", domain: "Consulting", persona: "experienced", mode: "achievement_focused", company: "McKinsey & Company", role: "Business Analyst", resume: "Arjun Rao. 3 years management consulting, led market sizing and cost-optimization workstreams for manufacturing clients.", jd: "Business Analyst: Problem solving, market sizing, stakeholder decks, client delivery." },
  { id: "cl_live_05", domain: "Marketing", persona: "fresh_graduate", mode: "entry_level", company: "Zomato", role: "Growth Marketing Analyst", resume: "Ananya Iyer. BBA Marketing, interned at D2C brand managing Meta Ads campaigns, Google Analytics reporting, and social copy.", jd: "Growth Marketing Analyst: Performance marketing, Google Analytics, campaign reporting." },
  { id: "cl_live_06", domain: "HR", persona: "experienced", mode: "professional", company: "Wipro", role: "HR Business Partner", resume: "Kavita Sharma. 4 years in HRBP, employee relations, onboarding workflows, and HRIS reporting using Workday.", jd: "HRBP: Employee relations, Workday HRIS, stakeholder partnering." },
  { id: "cl_live_07", domain: "Sales", persona: "experienced", mode: "achievement_focused", company: "Freshworks", role: "Account Executive", resume: "Vikram Joshi. 5 years B2B SaaS sales, managed outbound pipeline in Salesforce, closed mid-market accounts.", jd: "Account Executive: B2B SaaS sales, Salesforce CRM, quota attainment." },
  { id: "cl_live_08", domain: "Operations", persona: "manager", mode: "formal", company: "Flipkart", role: "Hub Operations Manager", resume: "Suresh Babu. 6 years e-commerce warehouse operations, SLA adherence, shift rostering, and inventory accuracy.", jd: "Hub Operations Manager: Warehouse SLA, inventory management, team leadership." },
  { id: "cl_live_09", domain: "Supply Chain", persona: "experienced", mode: "professional", company: "Hindustan Unilever", role: "Supply Chain Planner", resume: "Meera Krishnan. 3 years demand planning, SAP APO forecasting, vendor coordination, and safety stock optimization.", jd: "Supply Chain Planner: Demand forecasting, SAP, vendor management." },
  { id: "cl_live_10", domain: "Technology", persona: "senior_specialist", mode: "concise", company: "Infosys", role: "Senior Backend Engineer", resume: "Aarav Sharma. 6 years backend engineering in Python, TypeScript, AWS, PostgreSQL, Docker, and Kubernetes.", jd: "Senior Backend Engineer: Python, TypeScript, AWS, PostgreSQL, microservices." },
  { id: "cl_live_11", domain: "Data Analytics", persona: "experienced", mode: "professional", company: "Swiggy", role: "Senior Data Analyst", resume: "Divya Menon. 4 years SQL, Python, Tableau dashboards, cohort retention analysis, and A/B testing.", jd: "Senior Data Analyst: SQL, Python, Tableau, experimentation." },
  { id: "cl_live_12", domain: "Healthcare", persona: "experienced", mode: "formal", company: "Apollo Hospitals", role: "Clinical Quality Coordinator", resume: "Dr. Sneha Patel. 4 years hospital quality assurance, NABH audit preparation, and patient safety reporting.", jd: "Clinical Quality Coordinator: NABH standards, clinical audit, healthcare compliance." },
  { id: "cl_live_13", domain: "Legal", persona: "experienced", mode: "formal", company: "Cyril Amarchand Mangaldas", role: "Corporate Legal Associate", resume: "Aditya Verma. LL.B., 3 years drafting commercial contracts, NDAs, and M&A due diligence memos.", jd: "Corporate Legal Associate: Contract drafting, due diligence, corporate compliance." },
  { id: "cl_live_14", domain: "Fresh Graduate", persona: "fresh_graduate", mode: "entry_level", company: "TCS", role: "Graduate Software Trainee", resume: "Karthik R. B.Tech CSE 2025, built REST API in Java Spring Boot and React capstone project, 2-month web dev internship.", jd: "Graduate Trainee: Java, web development, SQL fundamentals." },
  { id: "cl_live_15", domain: "MBA Internship", persona: "internship", mode: "internship", company: "Bain & Company", role: "Summer Associate Intern", resume: "Rhea Kapoor. MBA Candidate IIM, pre-MBA 2 years business analyst in fintech payments and SQL reporting.", jd: "Summer Associate Intern: Structured problem solving, quantitative analysis." },
  { id: "cl_live_16", domain: "Career Switcher", persona: "career_switcher", mode: "career_transition", company: "Razorpay", role: "Product Analyst", resume: "Manish Tiwari. 4 years operations analyst at logistics firm using SQL and Excel; completed product analytics capstone.", jd: "Product Analyst: SQL, funnel analysis, stakeholder communication." },
  { id: "cl_live_17", domain: "Technology", persona: "experienced", mode: "professional", company: "Zoho", role: "Frontend Engineer", resume: "Pooja Gupta. 3 years React, TypeScript, Tailwind CSS, accessibility, and Vitest testing.", jd: "Frontend Engineer: React, TypeScript, CSS, unit testing." },
  { id: "cl_live_18", domain: "Finance & Accounting", persona: "experienced", mode: "formal", company: "EY India", role: "Statutory Audit Senior", resume: "Nikhil Jain. CA, 3 years statutory audit under Ind AS, financial statement review, and internal controls testing.", jd: "Audit Senior: Ind AS, statutory audit, internal controls." },
  { id: "cl_live_19", domain: "Data Analytics", persona: "fresh_graduate", mode: "entry_level", company: "Mu Sigma", role: "Trainee Decision Scientist", resume: "Tanvi Deshmukh. B.Sc Statistics, Python pandas, SQL queries, and university regression modeling project.", jd: "Trainee Decision Scientist: Statistics, Python, SQL." },
  { id: "cl_live_20", domain: "Marketing", persona: "manager", mode: "achievement_focused", company: "Nykaa", role: "Brand Marketing Manager", resume: "Shruti Nair. 6 years FMCG & beauty brand management, product launches, agency management, and retail campaigns.", jd: "Brand Marketing Manager: Product launches, brand campaigns, P&L ownership." },
  { id: "cl_live_21", domain: "Technology", persona: "executive", mode: "executive", company: "Persistent Systems", role: "VP Engineering", resume: "Rajeev Menon. 15 years leading distributed cloud engineering teams across AWS and microservices platforms.", jd: "VP Engineering: Engineering leadership, cloud architecture, delivery governance." },
  { id: "cl_live_22", domain: "HR", persona: "fresh_graduate", mode: "entry_level", company: "Accenture", role: "Talent Acquisition Associate", resume: "Isha Malhotra. MBA HR, internship in campus recruiting, ATS screening, and interview scheduling.", jd: "TA Associate: Sourcing, interview coordination, ATS tracking." },
  { id: "cl_live_23", domain: "Sales", persona: "career_switcher", mode: "career_transition", company: "Zoho", role: "Solutions Consultant", resume: "Deepak Bhat. 4 years customer support lead handling SaaS onboarding and technical product demos.", jd: "Solutions Consultant: Product demos, customer discovery, SaaS workflows." },
  { id: "cl_live_24", domain: "Operations", persona: "experienced", mode: "concise", company: "Delhivery", role: "Process Excellence Lead", resume: "Gaurav Singh. 5 years Lean Six Sigma Green Belt, last-mile hub throughput improvement, and SOP standardization.", jd: "Process Excellence Lead: Lean Six Sigma, SOPs, logistics metrics." },
  { id: "cl_live_25", domain: "Supply Chain", persona: "manager", mode: "formal", company: "Asian Paints", role: "Procurement Manager", resume: "Amitabh Roy. 7 years strategic sourcing, vendor negotiation, SAP MM, and raw material cost tracking.", jd: "Procurement Manager: Vendor negotiation, SAP MM, sourcing." },
  { id: "cl_live_26", domain: "Banking Operations", persona: "fresh_graduate", mode: "entry_level", company: "ICICI Bank", role: "Probationary Officer", resume: "Snehal Joshi. B.Com, NISM certification, internship in retail branch customer service and documentation.", jd: "Probationary Officer: Customer service, banking operations, compliance." },
  { id: "cl_live_27", domain: "Consulting", persona: "mba_student", mode: "professional", company: "BCG", role: "Consultant", resume: "Siddharth Kulkarni. MBA, 3 years pre-MBA corporate strategy in telecom pricing and Excel modeling.", jd: "Consultant: Strategy, financial modeling, executive communication." },
  { id: "cl_live_28", domain: "Legal", persona: "fresh_graduate", mode: "entry_level", company: "Khaitan & Co", role: "Junior Legal Associate", resume: "Ritika Sen. B.A. LL.B. 2025, legal research internships in corporate law and contract review.", jd: "Junior Associate: Legal research, contract drafting." },
  { id: "cl_live_29", domain: "Healthcare", persona: "experienced", mode: "professional", company: "Dr. Reddy's Laboratories", role: "Regulatory Affairs Specialist", resume: "Pranav Kulkarni. M.Pharm, 4 years regulatory dossier submissions, GMP documentation, and CDSCO filings.", jd: "Regulatory Affairs Specialist: Dossier preparation, GMP, regulatory filings." },
  { id: "cl_live_30", domain: "Technology", persona: "undergraduate", mode: "internship", company: "Microsoft India", role: "SWE Intern", resume: "Rohan Das. B.Tech CSE 3rd year, C++, Python, Git, open-source CLI tool project.", jd: "SWE Intern: Data structures, algorithms, Python/C++." },
];

const COMPANY_CASES: Array<{
  id: string;
  category: string;
  companyName: string;
  officialWebsite?: string;
  location?: string;
  role: string;
}> = [
  { id: "co_01_indian_listed", category: "Indian Listed", companyName: "Tata Consultancy Services", officialWebsite: "https://www.tcs.com", role: "Senior Backend Engineer" },
  { id: "co_02_indian_listed", category: "Indian Listed", companyName: "Infosys", officialWebsite: "https://www.infosys.com", role: "FP&A Manager" },
  { id: "co_03_indian_bank", category: "Indian Bank", companyName: "HDFC Bank", officialWebsite: "https://www.hdfcbank.com", role: "Operations Manager" },
  { id: "co_04_indian_private", category: "Indian Private", companyName: "Zerodha", officialWebsite: "https://zerodha.com", role: "Backend Engineer" },
  { id: "co_05_indian_private", category: "Indian Private/Startup", companyName: "Razorpay", officialWebsite: "https://razorpay.com", role: "Product Analyst" },
  { id: "co_06_mnc", category: "Multinational", companyName: "Stripe", officialWebsite: "https://stripe.com", role: "Software Engineer" },
  { id: "co_07_consulting", category: "Consulting Firm", companyName: "McKinsey & Company", officialWebsite: "https://www.mckinsey.com", role: "Business Analyst" },
  { id: "co_08_tech", category: "Technology Company", companyName: "Microsoft", officialWebsite: "https://www.microsoft.com", role: "SWE Intern" },
  { id: "co_09_mfg", category: "Manufacturing", companyName: "Tata Motors", officialWebsite: "https://www.tatamotors.com", role: "Supply Chain Manager" },
  { id: "co_10_startup", category: "Startup", companyName: "Zepto", officialWebsite: "https://www.zeptonow.com", role: "Operations Manager" },
  { id: "co_11_ambiguous", category: "Similar / Ambiguous Name", companyName: "Apollo", role: "Financial Analyst" },
  { id: "co_12_limited", category: "Limited Public Info", companyName: "Nandu Precision Components Pvt Ltd", location: "Pune, India", role: "Quality Engineer" },
];

async function main() {
  const apiKey = loadEnvLocal();
  if (!apiKey) {
    console.error("GEMINI_API_KEY not found in .env.local");
    process.exit(1);
  }

  const outDir = path.resolve("P3D_COVER_LETTER_COMPANY_INTELLIGENCE/artifacts");
  fs.mkdirSync(outDir, { recursive: true });

  // 1) Run 30 Live Cover Letter Cases
  const clAdapter = createGeminiCoverLetterAdapter({ apiKey, model: "gemini-3-flash-preview", timeoutMs: 25_000 });
  const clResults: unknown[] = [];
  let clAiSuccess = 0;
  let clFallback = 0;
  let clVerified = 0;
  let clInputTokens = 0;
  let clOutputTokens = 0;
  let clThinkingTokens = 0;
  let clCostInr = 0;

  for (const c of COVER_LETTER_CASES) {
    const ctx = buildJobApplicationContext({
      candidateId: "bench_user",
      resumeText: c.resume,
      targetCompany: c.company,
      targetJobTitle: c.role,
      jobDescription: c.jd,
    });
    const res = await generateVerifiedCoverLetter(
      { context: ctx, writingMode: c.mode, careerPersona: c.persona },
      clAdapter
    );
    if (res.source === "ai_live") clAiSuccess++;
    else clFallback++;
    if (res.overallStatus === "verified") clVerified++;
    clInputTokens += res.aiUsage?.inputTokens ?? 0;
    clOutputTokens += res.aiUsage?.outputTokens ?? 0;
    clThinkingTokens += res.aiUsage?.thinkingTokens ?? 0;
    clCostInr += res.aiUsage?.estimatedCostInr ?? 0;

    clResults.push({
      id: c.id,
      domain: c.domain,
      persona: c.persona,
      mode: c.mode,
      company: c.company,
      role: c.role,
      source: res.source,
      modelUsed: res.modelUsed,
      overallStatus: res.overallStatus,
      paragraphCount: res.paragraphs.length,
      paragraphs: res.paragraphs.map((p) => ({
        paragraphId: p.paragraphId,
        paragraphType: p.paragraphType,
        verificationStatus: p.verificationStatus,
        text: p.text,
      })),
      aiUsage: res.aiUsage,
    });
    await sleep(1400);
  }

  const clSummary = {
    totalCases: COVER_LETTER_CASES.length,
    aiSuccessCount: clAiSuccess,
    fallbackCount: clFallback,
    verifiedCount: clVerified,
    totalInputTokens: clInputTokens,
    totalOutputTokens: clOutputTokens,
    totalThinkingTokens: clThinkingTokens,
    totalEstimatedCostInr: Number(clCostInr.toFixed(6)),
    results: clResults,
  };
  fs.writeFileSync(path.join(outDir, "live_cover_letter_benchmark_30.json"), JSON.stringify(clSummary, null, 2));

  // 2) Run 12 Live Company Research Cases
  const coAdapter = createGeminiCompanyResearchAdapter({
    apiKey,
    model: "gemini-3-flash-preview",
    timeoutMs: 25_000,
    enableGoogleSearchGrounding: true,
  });
  const cache = new CompanyResearchCache();
  const coResults: unknown[] = [];
  let coLiveGrounded = 0;
  let coAmbiguousCaught = 0;
  let coInputTokens = 0;
  let coOutputTokens = 0;
  let coThinkingTokens = 0;
  let coCostInr = 0;

  for (const co of COMPANY_CASES) {
    const report = await runCompanyIntelligence(
      {
        companyName: co.companyName,
        officialWebsite: co.officialWebsite,
        location: co.location,
        forceRefresh: true,
      },
      coAdapter,
      cache
    );
    if (report.researchMode === "live_web_grounded") coLiveGrounded++;
    if (report.identity.status === "ambiguous") coAmbiguousCaught++;
    coInputTokens += report.aiUsage?.inputTokens ?? 0;
    coOutputTokens += report.aiUsage?.outputTokens ?? 0;
    coThinkingTokens += report.aiUsage?.thinkingTokens ?? 0;
    coCostInr += report.aiUsage?.estimatedCostInr ?? 0;

    coResults.push({
      id: co.id,
      category: co.category,
      companyName: co.companyName,
      identityStatus: report.identity.status,
      researchMode: report.researchMode,
      sourceCount: report.sources.length,
      sourceUrls: report.sources.map((s) => s.url),
      claimCount: report.claims.length,
      financialAvailable: report.financialIntelligence.available,
      aiUsage: report.aiUsage,
    });
    await sleep(1600);
  }

  const coSummary = {
    totalCases: COMPANY_CASES.length,
    liveWebGroundedCount: coLiveGrounded,
    ambiguousDisambiguatedCount: coAmbiguousCaught,
    totalInputTokens: coInputTokens,
    totalOutputTokens: coOutputTokens,
    totalThinkingTokens: coThinkingTokens,
    totalEstimatedCostInr: Number(coCostInr.toFixed(6)),
    results: coResults,
  };
  fs.writeFileSync(path.join(outDir, "live_company_research_benchmark_12.json"), JSON.stringify(coSummary, null, 2));

  console.log(
    JSON.stringify(
      {
        coverLetter: {
          totalCases: clSummary.totalCases,
          aiSuccessCount: clSummary.aiSuccessCount,
          fallbackCount: clSummary.fallbackCount,
          verifiedCount: clSummary.verifiedCount,
          totalEstimatedCostInr: clSummary.totalEstimatedCostInr,
        },
        companyResearch: {
          totalCases: coSummary.totalCases,
          liveWebGroundedCount: coSummary.liveWebGroundedCount,
          ambiguousDisambiguatedCount: coSummary.ambiguousDisambiguatedCount,
          totalEstimatedCostInr: coSummary.totalEstimatedCostInr,
        },
      },
      null,
      2
    )
  );
}

main();
