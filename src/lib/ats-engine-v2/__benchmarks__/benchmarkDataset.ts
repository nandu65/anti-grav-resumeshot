export interface BenchmarkPair {
  id: string;
  split: "dev" | "eval";
  category:
    | "strong_match"
    | "moderate_match"
    | "weak_match"
    | "unrelated"
    | "missing_mandatory"
    | "synonym_match"
    | "related_non_equivalent"
    | "keyword_stuffing"
    | "negated_aspirational"
    | "fresh_graduate"
    | "career_switcher"
    | "short_token_collision";
  industry: string;
  careerLevel: "fresher" | "mid" | "senior" | "switcher";
  resumeText: string;
  jdText: string;
  expectedScoreBand: { min: number; max: number };
  expectedMustMatch?: string[];
  expectedMustNotDirectMatch?: string[];
}

interface ScenarioTemplate {
  category: BenchmarkPair["category"];
  industry: string;
  careerLevel: BenchmarkPair["careerLevel"];
  baseResume: string;
  baseJd: string;
  expectedScoreBand: { min: number; max: number };
  expectedMustMatch?: string[];
  expectedMustNotDirectMatch?: string[];
}

const SCENARIOS: ScenarioTemplate[] = [
  {
    category: "strong_match",
    industry: "Technology",
    careerLevel: "senior",
    baseResume: `Aarav Sharma\naarav@example.com | +91 9876543210 | Bengaluru, India\nSUMMARY\nSenior Backend Engineer with 6 years building distributed APIs on Amazon Web Services.\nEXPERIENCE\nSenior Software Engineer | CloudScale | Jan 2021 - Present\n- Architected microservices in Python and TypeScript serving 2M+ requests daily.\n- Deployed containerized workloads on AWS ECS and Kubernetes with CI/CD pipelines, cutting deployment time by 45%.\n- Led a team of 5 engineers to migrate PostgreSQL databases with zero downtime.\nEDUCATION\nB.Tech in Computer Science | IIT Madras | 2015 - 2019\nSKILLS\nPython, TypeScript, PostgreSQL, Docker, Kubernetes, Amazon Web Services, CI/CD`,
    baseJd: `Senior Backend Engineer\nRequired:\n- 4+ years of experience in Python and TypeScript\n- Hands-on experience with AWS and PostgreSQL\n- Experience with Docker and Kubernetes\nPreferred:\n- CI/CD automation experience`,
    expectedScoreBand: { min: 75, max: 100 },
    expectedMustMatch: ["Python", "TypeScript", "Amazon Web Services", "PostgreSQL"],
  },
  {
    category: "synonym_match",
    industry: "Finance & Accounting",
    careerLevel: "mid",
    baseResume: `Priya Nair\npriya@example.com | +91 9811122233 | Mumbai, India\nEXPERIENCE\nFinancial Analyst | FinCorp | Mar 2021 - Present\n- Owned Financial Planning and Analysis (FP&A) for a ₹120 Cr business unit.\n- Built automated variance dashboards in Microsoft Excel and Power BI, saving 12 hours weekly.\n- Ensured US GAAP compliance across quarterly close.\nEDUCATION\nMBA Finance | NMIMS Mumbai | 2019 - 2021\nSKILLS\nFinancial Planning and Analysis, Microsoft Excel, Power BI, GAAP`,
    baseJd: `FP&A Manager\nRequired:\n- 3+ years in FP&A\n- Proficiency in MS Excel and Power BI\n- CA or MBA Finance\nPreferred:\n- GAAP knowledge`,
    expectedScoreBand: { min: 70, max: 100 },
    expectedMustMatch: ["Financial Planning and Analysis", "Microsoft Excel"],
  },
  {
    category: "related_non_equivalent",
    industry: "Banking",
    careerLevel: "mid",
    baseResume: `Rohan Mehta\nrohan@example.com | +91 9822233344 | Delhi, India\nEXPERIENCE\nCompliance Associate | RetailCorp | Jan 2021 - Present\n- Managed general compliance audits and internal policy reviews.\n- Performed accounting reconciliations and general ledger reporting.\nEDUCATION\nB.Com | Delhi University | 2017 - 2020\nSKILLS\nGeneral Compliance, Accounting, Microsoft Excel`,
    baseJd: `Investment Banking & AML Specialist\nRequired:\n- Experience in Investment Banking\n- Anti-Money Laundering (AML) compliance expertise\n- Financial Modeling`,
    expectedScoreBand: { min: 0, max: 55 },
    expectedMustNotDirectMatch: ["Investment Banking", "Anti-Money Laundering", "Financial Modeling"],
  },
  {
    category: "negated_aspirational",
    industry: "Data Analytics",
    careerLevel: "fresher",
    baseResume: `Neha Gupta\nneha@example.com | +91 9833344455 | Pune, India\nSUMMARY\nOperations graduate interested in learning Python and Machine Learning.\nEXPERIENCE\nOperations Intern | LogiCo | Jun 2024 - Nov 2024\n- Coordinated vendor schedules in Microsoft Excel.\nEDUCATION\nBBA | Pune University | 2021 - 2024\nSKILLS\nMicrosoft Excel, Communication`,
    baseJd: `Data Scientist\nRequired:\n- 3+ years experience in Python and Machine Learning\n- SQL and PostgreSQL proficiency`,
    expectedScoreBand: { min: 0, max: 40 },
    expectedMustNotDirectMatch: ["Python", "Machine Learning"],
  },
  {
    category: "keyword_stuffing",
    industry: "Technology",
    careerLevel: "mid",
    baseResume: `Vikram Rao\nvikram@example.com | +91 9844455566 | Hyderabad, India\nEXPERIENCE\nSupport Executive | HelpDesk Inc | Jan 2022 - Present\n- Answered customer phone tickets and updated CRM notes.\nEDUCATION\nB.Sc | Osmania University | 2018 - 2021\nSKILLS\nKubernetes, Docker, AWS, Python, React, TypeScript, PostgreSQL, Terraform`,
    baseJd: `Senior DevOps Engineer\nRequired:\n- 4+ years experience deploying Kubernetes and Docker on AWS\n- Experience writing Python automation`,
    expectedScoreBand: { min: 15, max: 60 },
  },
  {
    category: "short_token_collision",
    industry: "Technology",
    careerLevel: "mid",
    baseResume: `Ananya Iyer\nananya@example.com | +91 9855566677 | Chennai, India\nEXPERIENCE\nFrontend Designer | WebStudio | Feb 2021 - Present\n- Built responsive CSS layouts and HTML prototypes.\n- Helped go-to-market teams launch landing pages and R&D workshops.\n- Used JavaScript for interactive UI components.\nEDUCATION\nB.E. | Anna University | 2016 - 2020\nSKILLS\nJavaScript, Figma, UI/UX Design`,
    baseJd: `Systems Programmer\nRequired:\n- Proficiency in C, Go, and R\n- Experience with Java backend systems`,
    expectedScoreBand: { min: 0, max: 35 },
    expectedMustNotDirectMatch: ["C", "Go", "R", "Java"],
  },
  {
    category: "missing_mandatory",
    industry: "Healthcare",
    careerLevel: "mid",
    baseResume: `Sonal Verma\nsonal@example.com | +91 9866677788 | Noida, India\nEXPERIENCE\nClinic Coordinator | MedCare | Jan 2021 - Present\n- Scheduled 200+ patient appointments weekly and maintained EHR records.\nEDUCATION\nB.Sc Healthcare Management | 2017 - 2020\nSKILLS\nPatient Care, EHR`,
    baseJd: `Healthcare Compliance Officer\nRequired:\n- Registered Nurse license required\n- Certified HIPAA Compliance Officer\n- 3+ years clinical experience`,
    expectedScoreBand: { min: 10, max: 55 },
  },
  {
    category: "fresh_graduate",
    industry: "Marketing",
    careerLevel: "fresher",
    baseResume: `Kabir Kapoor\nkabir@example.com | +91 9877788899 | Gurugram, India\nEXPERIENCE\nDigital Marketing Intern | GrowthLab | May 2024 - Oct 2024\n- Executed Search Engine Optimization (SEO) audits, increasing organic traffic by 28%.\n- Managed CRM email campaigns in HubSpot.\nPROJECTS\nCapstone SEO Strategy\n- Conducted keyword research and on-page optimization.\nEDUCATION\nBBA Marketing | Delhi University | 2021 - 2024\nSKILLS\nSearch Engine Optimization, CRM, Microsoft Excel`,
    baseJd: `Junior SEO Analyst\nRequired:\n- Bachelor's degree in Marketing or related field\n- Hands-on experience with SEO\nPreferred:\n- CRM familiarity`,
    expectedScoreBand: { min: 70, max: 100 },
    expectedMustMatch: ["Search Engine Optimization"],
  },
  {
    category: "career_switcher",
    industry: "Consulting",
    careerLevel: "switcher",
    baseResume: `Meera Krishnan\nmeera@example.com | +91 9888899900 | Bengaluru, India\nEXPERIENCE\nOperations Manager | RetailChain | Jan 2018 - Present\n- Led a team of 18 staff across supply chain and inventory optimization.\n- Reduced warehouse turnaround time by 30% using SAP and Microsoft Excel.\nEDUCATION\nMBA | IIM Kozhikode | 2015 - 2017\nSKILLS\nSupply Chain Management, SAP, Microsoft Excel, Leadership`,
    baseJd: `Management Consultant - Operations\nRequired:\n- MBA or equivalent experience\n- Supply Chain Management and Stakeholder Management\n- Microsoft Excel modeling`,
    expectedScoreBand: { min: 45, max: 85 },
  },
  {
    category: "unrelated",
    industry: "Hospitality",
    careerLevel: "mid",
    baseResume: `Arjun Das\narjun@example.com | +91 9899900011 | Kolkata, India\nEXPERIENCE\nSous Chef | Grand Hotel | Jan 2020 - Present\n- Managed kitchen inventory and trained 8 culinary staff.\nEDUCATION\nDiploma in Culinary Arts | 2017 - 2019\nSKILLS\nMenu Planning, Food Safety`,
    baseJd: `Senior Kubernetes Cloud Architect\nRequired:\n- 5+ years with Kubernetes, Docker, AWS, and Python\n- Bachelor's degree in Computer Science`,
    expectedScoreBand: { min: 0, max: 28 },
  },
];

const CITIES = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Pune", "Chennai", "Noida", "Gurugram", "Kolkata", "Ahmedabad"];

export function buildBenchmarkDataset(): BenchmarkPair[] {
  const dataset: BenchmarkPair[] = [];
  for (let i = 0; i < 100; i++) {
    const tmpl = SCENARIOS[i % SCENARIOS.length];
    const variantNum = Math.floor(i / SCENARIOS.length) + 1;
    const city = CITIES[i % CITIES.length];
    const split: "dev" | "eval" = i < 70 ? "dev" : "eval";

    dataset.push({
      id: `bench_${String(i + 1).padStart(3, "0")}`,
      split,
      category: tmpl.category,
      industry: tmpl.industry,
      careerLevel: tmpl.careerLevel,
      resumeText: tmpl.baseResume.replace(/Bengaluru|Mumbai|Delhi|Pune|Hyderabad|Chennai|Noida|Gurugram|Kolkata/g, city) + `\n<!-- variant ${variantNum} -->`,
      jdText: tmpl.baseJd,
      expectedScoreBand: tmpl.expectedScoreBand,
      expectedMustMatch: tmpl.expectedMustMatch,
      expectedMustNotDirectMatch: tmpl.expectedMustNotDirectMatch,
    });
  }
  return dataset;
}

export const BENCHMARK_DATASET: BenchmarkPair[] = buildBenchmarkDataset();
