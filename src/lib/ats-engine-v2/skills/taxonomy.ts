export interface TaxonomySkill {
  skillId: string;
  canonical: string;
  category: "technical" | "functional" | "soft" | "tool" | "certification";
  industries: string[];
  aliases: string[];
  acronyms: string[];
  relatedButNotEquivalent: string[];
  shortToken?: boolean;
}

const RAW_TAXONOMY: Omit<TaxonomySkill, "skillId">[] = [
  // Technology & Software (28)
  { canonical: "Python", category: "technical", industries: ["Technology", "Data Analytics"], aliases: ["python3", "python programming"], acronyms: [], relatedButNotEquivalent: ["R", "Java"] },
  { canonical: "JavaScript", category: "technical", industries: ["Technology", "Design"], aliases: ["ecmascript", "es6"], acronyms: ["JS"], relatedButNotEquivalent: ["Java", "TypeScript"] },
  { canonical: "TypeScript", category: "technical", industries: ["Technology"], aliases: ["ts"], acronyms: ["TS"], relatedButNotEquivalent: ["JavaScript"] },
  { canonical: "Java", category: "technical", industries: ["Technology"], aliases: ["jdk", "jvm", "java se", "java ee"], acronyms: [], relatedButNotEquivalent: ["JavaScript", "Kotlin"] },
  { canonical: "C", category: "technical", industries: ["Technology"], aliases: ["c programming", "ansi c"], acronyms: [], relatedButNotEquivalent: ["C++", "C#"], shortToken: true },
  { canonical: "C++", category: "technical", industries: ["Technology"], aliases: ["cpp"], acronyms: [], relatedButNotEquivalent: ["C", "C#"] },
  { canonical: "C#", category: "technical", industries: ["Technology"], aliases: ["csharp", "c sharp", ".net c#"], acronyms: [], relatedButNotEquivalent: ["C", "C++"] },
  { canonical: "Go", category: "technical", industries: ["Technology"], aliases: ["golang", "go programming"], acronyms: [], relatedButNotEquivalent: ["Rust"], shortToken: true },
  { canonical: "Rust", category: "technical", industries: ["Technology"], aliases: ["rustlang"], acronyms: [], relatedButNotEquivalent: ["C++", "Go"] },
  { canonical: "R", category: "technical", industries: ["Data Analytics", "Research"], aliases: ["r programming", "rstudio", "r language"], acronyms: [], relatedButNotEquivalent: ["Python"], shortToken: true },
  { canonical: "SQL", category: "technical", industries: ["Technology", "Data Analytics", "Finance & Accounting"], aliases: ["structured query language", "t-sql", "pl/sql"], acronyms: ["SQL"], relatedButNotEquivalent: ["NoSQL", "PostgreSQL", "MySQL"] },
  { canonical: "NoSQL", category: "technical", industries: ["Technology", "Data Analytics"], aliases: ["non-relational databases"], acronyms: [], relatedButNotEquivalent: ["SQL", "MongoDB"] },
  { canonical: "PostgreSQL", category: "tool", industries: ["Technology", "Data Analytics"], aliases: ["postgres", "psql"], acronyms: [], relatedButNotEquivalent: ["SQL", "MySQL"] },
  { canonical: "MySQL", category: "tool", industries: ["Technology"], aliases: ["mariadb"], acronyms: [], relatedButNotEquivalent: ["SQL", "PostgreSQL"] },
  { canonical: "MongoDB", category: "tool", industries: ["Technology"], aliases: ["mongo"], acronyms: [], relatedButNotEquivalent: ["NoSQL"] },
  { canonical: "Redis", category: "tool", industries: ["Technology"], aliases: ["redis cache"], acronyms: [], relatedButNotEquivalent: ["NoSQL"] },
  { canonical: "React", category: "technical", industries: ["Technology"], aliases: ["reactjs", "react.js"], acronyms: [], relatedButNotEquivalent: ["Angular", "Vue.js"] },
  { canonical: "Angular", category: "technical", industries: ["Technology"], aliases: ["angularjs"], acronyms: [], relatedButNotEquivalent: ["React", "Vue.js"] },
  { canonical: "Vue.js", category: "technical", industries: ["Technology"], aliases: ["vuejs", "vue"], acronyms: [], relatedButNotEquivalent: ["React", "Angular"] },
  { canonical: "Node.js", category: "technical", industries: ["Technology"], aliases: ["nodejs", "node"], acronyms: [], relatedButNotEquivalent: ["Express.js"] },
  { canonical: "GraphQL", category: "technical", industries: ["Technology"], aliases: ["gql"], acronyms: [], relatedButNotEquivalent: ["REST API"] },
  { canonical: "REST API", category: "technical", industries: ["Technology"], aliases: ["restful api", "restful services", "rest"], acronyms: ["REST"], relatedButNotEquivalent: ["GraphQL"] },
  { canonical: "Amazon Web Services", category: "tool", industries: ["Technology", "Data Analytics"], aliases: ["aws cloud", "aws ecs", "aws lambda", "aws s3", "aws ec2"], acronyms: ["AWS"], relatedButNotEquivalent: ["Microsoft Azure", "Google Cloud Platform"] },
  { canonical: "Microsoft Azure", category: "tool", industries: ["Technology"], aliases: ["azure", "azure cloud"], acronyms: [], relatedButNotEquivalent: ["Amazon Web Services", "Google Cloud Platform"] },
  { canonical: "Google Cloud Platform", category: "tool", industries: ["Technology", "Data Analytics"], aliases: ["google cloud"], acronyms: ["GCP"], relatedButNotEquivalent: ["Amazon Web Services", "Microsoft Azure"] },
  { canonical: "Docker", category: "tool", industries: ["Technology"], aliases: ["docker containers", "dockerfile"], acronyms: [], relatedButNotEquivalent: ["Containerization", "Kubernetes"] },
  { canonical: "Containerization", category: "technical", industries: ["Technology"], aliases: ["containers", "container orchestration"], acronyms: [], relatedButNotEquivalent: ["Docker", "Kubernetes"] },
  { canonical: "Kubernetes", category: "tool", industries: ["Technology"], aliases: ["k8s"], acronyms: ["K8s"], relatedButNotEquivalent: ["Docker", "Containerization"] },
  { canonical: "Terraform", category: "tool", industries: ["Technology"], aliases: ["infrastructure as code", "iac"], acronyms: ["IaC"], relatedButNotEquivalent: ["Kubernetes"] },
  { canonical: "CI/CD", category: "technical", industries: ["Technology"], aliases: ["continuous integration", "continuous deployment", "continuous delivery", "github actions", "jenkins"], acronyms: ["CI/CD"], relatedButNotEquivalent: ["DevOps"] },
  { canonical: "Linux", category: "technical", industries: ["Technology"], aliases: ["ubuntu", "rhel", "bash scripting"], acronyms: [], relatedButNotEquivalent: [] },
  { canonical: "Git", category: "tool", industries: ["Technology"], aliases: ["github", "gitlab", "version control"], acronyms: [], relatedButNotEquivalent: [] },

  // Data Analytics & AI (11)
  { canonical: "Machine Learning", category: "technical", industries: ["Data Analytics", "Technology", "Research"], aliases: ["predictive modeling", "scikit-learn"], acronyms: ["ML"], relatedButNotEquivalent: ["Artificial Intelligence", "Deep Learning"], shortToken: true },
  { canonical: "Deep Learning", category: "technical", industries: ["Data Analytics", "Technology"], aliases: ["neural networks", "pytorch", "tensorflow"], acronyms: ["DL"], relatedButNotEquivalent: ["Machine Learning"], shortToken: true },
  { canonical: "Artificial Intelligence", category: "technical", industries: ["Technology", "Data Analytics"], aliases: ["generative ai", "llm", "large language models"], acronyms: ["AI"], relatedButNotEquivalent: ["Machine Learning"], shortToken: true },
  { canonical: "Natural Language Processing", category: "technical", industries: ["Data Analytics", "Technology"], aliases: ["text mining", "named entity recognition"], acronyms: ["NLP"], relatedButNotEquivalent: ["Machine Learning"] },
  { canonical: "Data Warehousing", category: "technical", industries: ["Data Analytics", "Technology"], aliases: ["etl", "elt", "data modeling"], acronyms: ["ETL"], relatedButNotEquivalent: ["SQL", "Snowflake"] },
  { canonical: "Snowflake", category: "tool", industries: ["Data Analytics"], aliases: ["snowflake db"], acronyms: [], relatedButNotEquivalent: ["Data Warehousing", "dbt"] },
  { canonical: "dbt", category: "tool", industries: ["Data Analytics"], aliases: ["data build tool"], acronyms: [], relatedButNotEquivalent: ["Data Warehousing"] },
  { canonical: "Apache Spark", category: "tool", industries: ["Data Analytics", "Technology"], aliases: ["pyspark", "spark"], acronyms: [], relatedButNotEquivalent: ["Hadoop"] },
  { canonical: "Power BI", category: "tool", industries: ["Data Analytics", "Finance & Accounting"], aliases: ["powerbi", "dax"], acronyms: [], relatedButNotEquivalent: ["Tableau", "Microsoft Excel"] },
  { canonical: "Tableau", category: "tool", industries: ["Data Analytics", "Marketing"], aliases: ["tableau desktop", "tableau server"], acronyms: [], relatedButNotEquivalent: ["Power BI"] },
  { canonical: "Statistical Analysis", category: "functional", industries: ["Data Analytics", "Research"], aliases: ["hypothesis testing", "a/b testing", "regression analysis"], acronyms: [], relatedButNotEquivalent: ["Machine Learning"] },

  // Finance, Accounting & Banking (21)
  { canonical: "Financial Planning and Analysis", category: "functional", industries: ["Finance & Accounting", "Consulting"], aliases: ["fpa", "budgeting and forecasting"], acronyms: ["FP&A"], relatedButNotEquivalent: ["Financial Modeling", "Accounting"] },
  { canonical: "Financial Modeling", category: "functional", industries: ["Finance & Accounting", "Banking", "Consulting"], aliases: ["financial modelling", "dcf modeling", "3-statement model"], acronyms: ["DCF"], relatedButNotEquivalent: ["Financial Analysis", "Financial Planning and Analysis"] },
  { canonical: "Financial Analysis", category: "functional", industries: ["Finance & Accounting", "Banking"], aliases: ["financial statement analysis", "variance analysis"], acronyms: [], relatedButNotEquivalent: ["Financial Modeling"] },
  { canonical: "Accounting", category: "functional", industries: ["Finance & Accounting"], aliases: ["general ledger", "accounts payable", "accounts receivable", "bookkeeping", "reconciliation"], acronyms: [], relatedButNotEquivalent: ["Investment Banking", "Auditing"] },
  { canonical: "Auditing", category: "functional", industries: ["Finance & Accounting"], aliases: ["audit", "audits", "internal audit", "external audit", "statutory audit", "sox audit", "compliance audits"], acronyms: [], relatedButNotEquivalent: ["Accounting", "General Compliance"] },
  { canonical: "Tax Compliance", category: "functional", industries: ["Finance & Accounting"], aliases: ["corporate tax", "gst", "direct tax", "indirect tax", "taxation"], acronyms: [], relatedButNotEquivalent: ["Accounting"] },
  { canonical: "Cost Accounting", category: "functional", industries: ["Finance & Accounting", "Manufacturing"], aliases: ["cost management", "costing"], acronyms: [], relatedButNotEquivalent: ["Accounting"] },
  { canonical: "Valuation", category: "functional", industries: ["Finance & Accounting", "Banking"], aliases: ["company valuation", "comparable company analysis", "lbo modeling"], acronyms: ["LBO"], relatedButNotEquivalent: ["Financial Modeling"] },
  { canonical: "GAAP", category: "functional", industries: ["Finance & Accounting"], aliases: ["us gaap", "generally accepted accounting principles"], acronyms: ["GAAP"], relatedButNotEquivalent: ["IFRS"] },
  { canonical: "IFRS", category: "functional", industries: ["Finance & Accounting"], aliases: ["international financial reporting standards"], acronyms: ["IFRS"], relatedButNotEquivalent: ["GAAP"] },
  { canonical: "Investment Banking", category: "functional", industries: ["Banking", "Finance & Accounting"], aliases: ["m&a advisory", "mergers and acquisitions", "capital markets"], acronyms: ["IB"], relatedButNotEquivalent: ["Accounting", "Commercial Banking"] },
  { canonical: "Commercial Banking", category: "functional", industries: ["Banking"], aliases: ["corporate banking", "credit underwriting"], acronyms: [], relatedButNotEquivalent: ["Investment Banking"] },
  { canonical: "Credit Risk", category: "functional", industries: ["Banking", "Finance & Accounting"], aliases: ["credit analysis", "default risk", "basel iii"], acronyms: [], relatedButNotEquivalent: ["Risk Management"] },
  { canonical: "Wealth Management", category: "functional", industries: ["Banking", "Finance & Accounting"], aliases: ["portfolio management", "private banking"], acronyms: [], relatedButNotEquivalent: ["Investment Banking"] },
  { canonical: "Treasury Management", category: "functional", industries: ["Banking", "Finance & Accounting"], aliases: ["cash management", "liquidity management"], acronyms: [], relatedButNotEquivalent: ["Financial Planning and Analysis"] },
  { canonical: "Anti-Money Laundering", category: "functional", industries: ["Banking", "Legal"], aliases: ["aml compliance", "transaction monitoring"], acronyms: ["AML"], relatedButNotEquivalent: ["General Compliance", "Know Your Customer"] },
  { canonical: "Know Your Customer", category: "functional", industries: ["Banking"], aliases: ["customer due diligence"], acronyms: ["KYC"], relatedButNotEquivalent: ["Anti-Money Laundering"] },
  { canonical: "Microsoft Excel", category: "tool", industries: ["Finance & Accounting", "Data Analytics", "Operations & Supply Chain", "Consulting"], aliases: ["ms excel", "excel", "pivot tables", "vlookup", "xlookup"], acronyms: [], relatedButNotEquivalent: ["Google Sheets", "Power BI"] },
  { canonical: "Bloomberg Terminal", category: "tool", industries: ["Banking", "Finance & Accounting"], aliases: ["bloomberg"], acronyms: [], relatedButNotEquivalent: ["Financial Analysis"] },
  { canonical: "QuickBooks", category: "tool", industries: ["Finance & Accounting"], aliases: ["quickbooks online"], acronyms: [], relatedButNotEquivalent: ["Accounting"] },
  { canonical: "NetSuite", category: "tool", industries: ["Finance & Accounting", "Operations & Supply Chain"], aliases: ["oracle netsuite"], acronyms: [], relatedButNotEquivalent: ["SAP"] },

  // Marketing & Sales (13)
  { canonical: "Search Engine Optimization", category: "functional", industries: ["Marketing"], aliases: ["on-page seo", "technical seo"], acronyms: ["SEO"], relatedButNotEquivalent: ["Search Engine Marketing"] },
  { canonical: "Search Engine Marketing", category: "functional", industries: ["Marketing"], aliases: ["paid search", "google ads", "ppc"], acronyms: ["SEM", "PPC"], relatedButNotEquivalent: ["Search Engine Optimization"] },
  { canonical: "Content Marketing", category: "functional", industries: ["Marketing"], aliases: ["copywriting", "content strategy", "editorial"], acronyms: [], relatedButNotEquivalent: ["Brand Strategy"] },
  { canonical: "Demand Generation", category: "functional", industries: ["Marketing"], aliases: ["growth marketing", "funnel optimization", "lead nurturing"], acronyms: [], relatedButNotEquivalent: ["Lead Generation"] },
  { canonical: "Google Analytics", category: "tool", industries: ["Marketing", "Data Analytics"], aliases: ["ga4"], acronyms: ["GA4"], relatedButNotEquivalent: ["Tableau"] },
  { canonical: "HubSpot", category: "tool", industries: ["Marketing", "Sales"], aliases: ["hubspot crm"], acronyms: [], relatedButNotEquivalent: ["Salesforce", "Customer Relationship Management"] },
  { canonical: "Brand Strategy", category: "functional", industries: ["Marketing"], aliases: ["brand management", "brand positioning"], acronyms: [], relatedButNotEquivalent: ["Content Marketing"] },
  { canonical: "Product Marketing", category: "functional", industries: ["Marketing"], aliases: ["go-to-market", "gtm strategy", "product positioning"], acronyms: ["GTM"], relatedButNotEquivalent: ["Brand Strategy"] },
  { canonical: "B2B Sales", category: "functional", industries: ["Sales"], aliases: ["enterprise sales", "saas sales", "solution selling"], acronyms: [], relatedButNotEquivalent: ["Account Management"] },
  { canonical: "Account Management", category: "functional", industries: ["Sales"], aliases: ["client retention", "upselling", "customer success"], acronyms: [], relatedButNotEquivalent: ["B2B Sales"] },
  { canonical: "Pipeline Management", category: "functional", industries: ["Sales"], aliases: ["sales forecasting", "quota attainment"], acronyms: [], relatedButNotEquivalent: ["B2B Sales"] },
  { canonical: "Salesforce", category: "tool", industries: ["Sales", "Marketing"], aliases: ["salesforce crm"], acronyms: ["SFDC"], relatedButNotEquivalent: ["HubSpot", "Customer Relationship Management"] },
  { canonical: "Customer Relationship Management", category: "functional", industries: ["Sales", "Marketing"], aliases: ["client database"], acronyms: ["CRM"], relatedButNotEquivalent: ["Salesforce", "HubSpot"] },

  // Human Resources (8)
  { canonical: "Talent Acquisition", category: "functional", industries: ["Human Resources"], aliases: ["recruiting", "recruitment", "full-cycle recruiting", "candidate sourcing"], acronyms: ["TA"], relatedButNotEquivalent: ["HR Business Partnering"] },
  { canonical: "HR Business Partnering", category: "functional", industries: ["Human Resources"], aliases: ["hrbp", "people partnering"], acronyms: ["HRBP"], relatedButNotEquivalent: ["Talent Acquisition"] },
  { canonical: "Payroll Management", category: "functional", industries: ["Human Resources", "Finance & Accounting"], aliases: ["payroll processing", "payroll administration"], acronyms: [], relatedButNotEquivalent: ["Compensation and Benefits"] },
  { canonical: "Compensation and Benefits", category: "functional", industries: ["Human Resources"], aliases: ["total rewards", "comp & ben"], acronyms: [], relatedButNotEquivalent: ["Payroll Management"] },
  { canonical: "Employee Relations", category: "functional", industries: ["Human Resources"], aliases: ["workplace investigations", "conflict mediation"], acronyms: [], relatedButNotEquivalent: ["HR Business Partnering"] },
  { canonical: "Performance Management", category: "functional", industries: ["Human Resources"], aliases: ["performance appraisals", "okr tracking"], acronyms: [], relatedButNotEquivalent: ["Employee Relations"] },
  { canonical: "Onboarding", category: "functional", industries: ["Human Resources"], aliases: ["employee onboarding", "induction"], acronyms: [], relatedButNotEquivalent: ["Talent Acquisition"] },
  { canonical: "Workday", category: "tool", industries: ["Human Resources"], aliases: ["workday hcm", "workday hr"], acronyms: ["HRIS"], relatedButNotEquivalent: ["SAP"] },

  // Operations, Supply Chain & Consulting (10)
  { canonical: "Supply Chain Management", category: "functional", industries: ["Operations & Supply Chain", "Manufacturing"], aliases: ["supply chain", "logistics", "procurement"], acronyms: ["SCM"], relatedButNotEquivalent: ["Inventory Management"] },
  { canonical: "Inventory Management", category: "functional", industries: ["Operations & Supply Chain", "Manufacturing"], aliases: ["stock control", "demand planning"], acronyms: [], relatedButNotEquivalent: ["Supply Chain Management"] },
  { canonical: "Procurement", category: "functional", industries: ["Operations & Supply Chain"], aliases: ["strategic sourcing", "vendor negotiation", "purchasing"], acronyms: [], relatedButNotEquivalent: ["Supply Chain Management"] },
  { canonical: "Vendor Management", category: "functional", industries: ["Operations & Supply Chain", "Consulting"], aliases: ["supplier management", "sla management"], acronyms: [], relatedButNotEquivalent: ["Procurement"] },
  { canonical: "Lean Six Sigma", category: "functional", industries: ["Operations & Supply Chain", "Manufacturing"], aliases: ["six sigma", "lean manufacturing", "kaizen", "process improvement"], acronyms: [], relatedButNotEquivalent: ["Quality Assurance"] },
  { canonical: "Quality Assurance", category: "functional", industries: ["Operations & Supply Chain", "Manufacturing", "Technology"], aliases: ["quality control", "qa testing"], acronyms: ["QA"], relatedButNotEquivalent: ["Lean Six Sigma"] },
  { canonical: "SAP", category: "tool", industries: ["Operations & Supply Chain", "Finance & Accounting", "Manufacturing"], aliases: ["sap erp", "sap s/4hana"], acronyms: ["SAP"], relatedButNotEquivalent: ["NetSuite"] },
  { canonical: "Management Consulting", category: "functional", industries: ["Consulting"], aliases: ["strategy consulting", "advisory", "client engagement"], acronyms: [], relatedButNotEquivalent: ["Business Analysis"] },
  { canonical: "Business Analysis", category: "functional", industries: ["Consulting", "Technology"], aliases: ["requirements gathering", "process mapping"], acronyms: ["BA"], relatedButNotEquivalent: ["Management Consulting"] },
  { canonical: "Change Management", category: "functional", industries: ["Consulting", "Human Resources"], aliases: ["organizational change", "prosci"], acronyms: [], relatedButNotEquivalent: ["Project Management"] },

  // Healthcare (6)
  { canonical: "HIPAA", category: "functional", industries: ["Healthcare"], aliases: ["hipaa compliance", "patient privacy"], acronyms: ["HIPAA"], relatedButNotEquivalent: ["General Compliance"] },
  { canonical: "Patient Care", category: "functional", industries: ["Healthcare"], aliases: ["clinical care", "patient scheduling", "clinical operations"], acronyms: [], relatedButNotEquivalent: [] },
  { canonical: "Electronic Health Records", category: "tool", industries: ["Healthcare"], aliases: ["electronic medical records", "epic ehr"], acronyms: ["EHR", "EMR"], relatedButNotEquivalent: [] },
  { canonical: "Clinical Trials", category: "functional", industries: ["Healthcare", "Research"], aliases: ["clinical research", "gcp"], acronyms: [], relatedButNotEquivalent: ["Patient Care"] },
  { canonical: "Medical Coding", category: "functional", industries: ["Healthcare"], aliases: ["icd-10", "cpt coding", "medical billing"], acronyms: [], relatedButNotEquivalent: ["Electronic Health Records"] },
  { canonical: "Healthcare Compliance", category: "functional", industries: ["Healthcare", "Legal"], aliases: ["clinical compliance", "joint commission"], acronyms: [], relatedButNotEquivalent: ["HIPAA", "General Compliance"] },

  // Legal & Compliance (6)
  { canonical: "GDPR", category: "functional", industries: ["Legal", "Technology"], aliases: ["data privacy", "gdpr compliance"], acronyms: ["GDPR"], relatedButNotEquivalent: ["General Compliance"] },
  { canonical: "General Compliance", category: "functional", industries: ["Legal", "Banking", "Healthcare"], aliases: ["regulatory compliance", "general compliance"], acronyms: [], relatedButNotEquivalent: ["Anti-Money Laundering", "Healthcare Compliance"] },
  { canonical: "Contract Review", category: "functional", industries: ["Legal"], aliases: ["contract drafting", "contract negotiation", "msa review", "commercial agreements", "saas agreements"], acronyms: [], relatedButNotEquivalent: ["Corporate Law"] },
  { canonical: "Corporate Law", category: "functional", industries: ["Legal"], aliases: ["corporate governance", "entity formation"], acronyms: [], relatedButNotEquivalent: ["Contract Review"] },
  { canonical: "Intellectual Property", category: "functional", industries: ["Legal"], aliases: ["patent law", "trademark", "ip protection"], acronyms: ["IP"], relatedButNotEquivalent: ["Corporate Law"] },
  { canonical: "Legal Research", category: "functional", industries: ["Legal"], aliases: ["westlaw", "lexisnexis", "case law research"], acronyms: [], relatedButNotEquivalent: ["Contract Review"] },

  // Design & Education (4)
  { canonical: "Figma", category: "tool", industries: ["Design", "Technology"], aliases: ["figma design", "prototyping in figma"], acronyms: [], relatedButNotEquivalent: ["UI/UX Design"] },
  { canonical: "UI/UX Design", category: "functional", industries: ["Design", "Technology"], aliases: ["ux design", "ui design", "product design", "user experience", "wireframing"], acronyms: [], relatedButNotEquivalent: ["Figma"] },
  { canonical: "Curriculum Development", category: "functional", industries: ["Education"], aliases: ["instructional design", "lesson planning"], acronyms: [], relatedButNotEquivalent: [] },
  { canonical: "Pedagogy", category: "functional", industries: ["Education"], aliases: ["classroom instruction", "student assessment"], acronyms: [], relatedButNotEquivalent: ["Curriculum Development"] },

  // Soft & Cross-Functional Skills (6)
  { canonical: "Leadership", category: "soft", industries: ["General"], aliases: ["team leadership", "led a team", "leading teams", "people management", "mentoring"], acronyms: [], relatedButNotEquivalent: ["Project Management"] },
  { canonical: "Communication", category: "soft", industries: ["General"], aliases: ["written communication", "verbal communication", "stakeholder communication", "presentation skills"], acronyms: [], relatedButNotEquivalent: ["Stakeholder Management"] },
  { canonical: "Stakeholder Management", category: "soft", industries: ["Consulting", "Technology", "Finance & Accounting"], aliases: ["cross-functional collaboration", "client management", "executive communication"], acronyms: [], relatedButNotEquivalent: ["Communication"] },
  { canonical: "Problem Solving", category: "soft", industries: ["General"], aliases: ["problem-solving", "analytical problem solving", "root cause analysis"], acronyms: [], relatedButNotEquivalent: ["Critical Thinking"] },
  { canonical: "Negotiation", category: "soft", industries: ["Sales", "Procurement", "Legal"], aliases: ["contract negotiation", "commercial negotiation"], acronyms: [], relatedButNotEquivalent: ["Communication"] },
  { canonical: "Project Management", category: "functional", industries: ["General", "Technology", "Consulting"], aliases: ["agile", "scrum", "kanban", "pmp", "program management"], acronyms: [], relatedButNotEquivalent: ["Leadership"] },
];

export const SKILL_TAXONOMY: TaxonomySkill[] = RAW_TAXONOMY.map((s) => ({
  ...s,
  skillId: `esco_curated:${s.canonical
    .toLowerCase()
    .replace(/\+/g, "_plus")
    .replace(/#/g, "_sharp")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")}`,
}));

export const RELATED_NON_EQUIVALENT_PAIRS: [string, string][] = [
  ["financial analysis", "financial modeling"],
  ["docker", "containerization"],
  ["general compliance", "anti-money laundering"],
  ["accounting", "investment banking"],
  ["java", "javascript"],
  ["search engine optimization", "search engine marketing"],
  ["c", "c++"],
  ["c", "c#"],
];
