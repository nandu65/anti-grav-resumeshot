export interface TaxonomySkill {
  canonical: string;
  category: "technical" | "functional" | "soft" | "tool" | "certification";
  industries: string[];
  aliases: string[];
  acronyms: string[];
  relatedButNotEquivalent: string[];
  shortToken?: boolean;
}

export const SKILL_TAXONOMY: TaxonomySkill[] = [
  // Technology & Software
  { canonical: "Python", category: "technical", industries: ["Technology", "Data Analytics"], aliases: ["python3", "python programming"], acronyms: [], relatedButNotEquivalent: ["R", "Java"] },
  { canonical: "JavaScript", category: "technical", industries: ["Technology", "Design"], aliases: ["js", "ecmascript", "es6"], acronyms: ["JS"], relatedButNotEquivalent: ["Java", "TypeScript"] },
  { canonical: "TypeScript", category: "technical", industries: ["Technology"], aliases: ["ts"], acronyms: ["TS"], relatedButNotEquivalent: ["JavaScript"] },
  { canonical: "Java", category: "technical", industries: ["Technology"], aliases: ["jdk", "jvm", "java se", "java ee"], acronyms: [], relatedButNotEquivalent: ["JavaScript", "Kotlin"] },
  { canonical: "C", category: "technical", industries: ["Technology"], aliases: ["c programming", "ansi c"], acronyms: [], relatedButNotEquivalent: ["C++", "C#"], shortToken: true },
  { canonical: "C++", category: "technical", industries: ["Technology"], aliases: ["cpp"], acronyms: [], relatedButNotEquivalent: ["C", "C#"] },
  { canonical: "C#", category: "technical", industries: ["Technology"], aliases: ["csharp", "c sharp", ".net c#"], acronyms: [], relatedButNotEquivalent: ["C", "C++"] },
  { canonical: "Go", category: "technical", industries: ["Technology"], aliases: ["golang", "go programming"], acronyms: [], relatedButNotEquivalent: ["Rust"], shortToken: true },
  { canonical: "R", category: "technical", industries: ["Data Analytics", "Research"], aliases: ["r programming", "rstudio", "r language"], acronyms: [], relatedButNotEquivalent: ["Python"], shortToken: true },
  { canonical: "SQL", category: "technical", industries: ["Technology", "Data Analytics", "Finance & Accounting"], aliases: ["structured query language", "t-sql", "pl/sql"], acronyms: ["SQL"], relatedButNotEquivalent: ["NoSQL", "PostgreSQL", "MySQL"] },
  { canonical: "PostgreSQL", category: "tool", industries: ["Technology", "Data Analytics"], aliases: ["postgres", "psql"], acronyms: [], relatedButNotEquivalent: ["SQL", "MySQL"] },
  { canonical: "React", category: "technical", industries: ["Technology"], aliases: ["reactjs", "react.js"], acronyms: [], relatedButNotEquivalent: ["Angular", "Vue"] },
  { canonical: "Node.js", category: "technical", industries: ["Technology"], aliases: ["nodejs", "node"], acronyms: [], relatedButNotEquivalent: ["Express.js"] },
  { canonical: "Amazon Web Services", category: "tool", industries: ["Technology", "Data Analytics"], aliases: ["aws", "aws cloud", "aws ecs", "aws lambda", "aws s3", "aws ec2"], acronyms: ["AWS"], relatedButNotEquivalent: ["Microsoft Azure", "Google Cloud Platform"] },
  { canonical: "Microsoft Azure", category: "tool", industries: ["Technology"], aliases: ["azure", "azure cloud"], acronyms: [], relatedButNotEquivalent: ["Amazon Web Services", "Google Cloud Platform"] },
  { canonical: "Google Cloud Platform", category: "tool", industries: ["Technology", "Data Analytics"], aliases: ["gcp", "google cloud"], acronyms: ["GCP"], relatedButNotEquivalent: ["Amazon Web Services", "Microsoft Azure"] },
  { canonical: "Docker", category: "tool", industries: ["Technology"], aliases: ["docker containers", "dockerfile"], acronyms: [], relatedButNotEquivalent: ["Containerization", "Kubernetes"] },
  { canonical: "Containerization", category: "technical", industries: ["Technology"], aliases: ["containers", "container orchestration"], acronyms: [], relatedButNotEquivalent: ["Docker", "Kubernetes"] },
  { canonical: "Kubernetes", category: "tool", industries: ["Technology"], aliases: ["k8s"], acronyms: ["K8s"], relatedButNotEquivalent: ["Docker", "Containerization"] },
  { canonical: "CI/CD", category: "technical", industries: ["Technology"], aliases: ["continuous integration", "continuous deployment", "continuous delivery", "github actions", "jenkins"], acronyms: ["CI/CD"], relatedButNotEquivalent: ["DevOps"] },
  { canonical: "Machine Learning", category: "technical", industries: ["Data Analytics", "Technology", "Research"], aliases: ["ml", "predictive modeling", "scikit-learn"], acronyms: ["ML"], relatedButNotEquivalent: ["Artificial Intelligence", "Deep Learning"], shortToken: true },
  { canonical: "Artificial Intelligence", category: "technical", industries: ["Technology", "Data Analytics"], aliases: ["ai", "generative ai", "llm"], acronyms: ["AI"], relatedButNotEquivalent: ["Machine Learning"], shortToken: true },

  // Finance, Accounting & Banking
  { canonical: "Financial Planning and Analysis", category: "functional", industries: ["Finance & Accounting", "Consulting"], aliases: ["fp&a", "fpa", "budgeting and forecasting"], acronyms: ["FP&A"], relatedButNotEquivalent: ["Financial Modeling", "Accounting"] },
  { canonical: "Financial Modeling", category: "functional", industries: ["Finance & Accounting", "Banking", "Consulting"], aliases: ["financial modelling", "dcf modeling", "3-statement model"], acronyms: [], relatedButNotEquivalent: ["Financial Analysis", "Financial Planning and Analysis"] },
  { canonical: "Financial Analysis", category: "functional", industries: ["Finance & Accounting", "Banking"], aliases: ["financial statement analysis", "variance analysis"], acronyms: [], relatedButNotEquivalent: ["Financial Modeling"] },
  { canonical: "Accounting", category: "functional", industries: ["Finance & Accounting"], aliases: ["general ledger", "accounts payable", "accounts receivable", "bookkeeping"], acronyms: [], relatedButNotEquivalent: ["Investment Banking", "Audit"] },
  { canonical: "Investment Banking", category: "functional", industries: ["Banking", "Finance & Accounting"], aliases: ["m&a advisory", "mergers and acquisitions", "capital markets"], acronyms: ["IB"], relatedButNotEquivalent: ["Accounting", "Commercial Banking"] },
  { canonical: "GAAP", category: "functional", industries: ["Finance & Accounting"], aliases: ["us gaap", "generally accepted accounting principles"], acronyms: ["GAAP"], relatedButNotEquivalent: ["IFRS"] },
  { canonical: "IFRS", category: "functional", industries: ["Finance & Accounting"], aliases: ["international financial reporting standards"], acronyms: ["IFRS"], relatedButNotEquivalent: ["GAAP"] },
  { canonical: "Anti-Money Laundering", category: "functional", industries: ["Banking", "Legal"], aliases: ["aml", "aml compliance", "transaction monitoring"], acronyms: ["AML"], relatedButNotEquivalent: ["General Compliance", "KYC"] },
  { canonical: "Know Your Customer", category: "functional", industries: ["Banking"], aliases: ["kyc", "customer due diligence"], acronyms: ["KYC"], relatedButNotEquivalent: ["Anti-Money Laundering"] },
  { canonical: "General Compliance", category: "functional", industries: ["Legal", "Banking", "Healthcare"], aliases: ["regulatory compliance", "compliance"], acronyms: [], relatedButNotEquivalent: ["Anti-Money Laundering"] },
  { canonical: "Microsoft Excel", category: "tool", industries: ["Finance & Accounting", "Data Analytics", "Operations & Supply Chain", "Consulting"], aliases: ["ms excel", "excel", "pivot tables", "vlookup", "xlookup"], acronyms: [], relatedButNotEquivalent: ["Google Sheets", "Power BI"] },
  { canonical: "Power BI", category: "tool", industries: ["Data Analytics", "Finance & Accounting"], aliases: ["powerbi", "dax"], acronyms: [], relatedButNotEquivalent: ["Tableau", "Microsoft Excel"] },
  { canonical: "Tableau", category: "tool", industries: ["Data Analytics", "Marketing"], aliases: ["tableau desktop", "tableau server"], acronyms: [], relatedButNotEquivalent: ["Power BI"] },

  // Marketing, Sales, HR, Ops, Legal, Healthcare, Design
  { canonical: "Search Engine Optimization", category: "functional", industries: ["Marketing"], aliases: ["seo", "on-page seo", "technical seo"], acronyms: ["SEO"], relatedButNotEquivalent: ["Search Engine Marketing"] },
  { canonical: "Search Engine Marketing", category: "functional", industries: ["Marketing"], aliases: ["sem", "paid search", "google ads", "ppc"], acronyms: ["SEM", "PPC"], relatedButNotEquivalent: ["Search Engine Optimization"] },
  { canonical: "Salesforce", category: "tool", industries: ["Sales", "Marketing"], aliases: ["sfdc", "salesforce crm"], acronyms: ["SFDC"], relatedButNotEquivalent: ["HubSpot", "CRM"] },
  { canonical: "Customer Relationship Management", category: "functional", industries: ["Sales", "Marketing"], aliases: ["crm"], acronyms: ["CRM"], relatedButNotEquivalent: ["Salesforce", "HubSpot"] },
  { canonical: "Talent Acquisition", category: "functional", industries: ["Human Resources"], aliases: ["recruiting", "recruitment", "full-cycle recruiting", "sourcing"], acronyms: ["TA"], relatedButNotEquivalent: ["HRBP"] },
  { canonical: "Supply Chain Management", category: "functional", industries: ["Operations & Supply Chain", "Manufacturing"], aliases: ["supply chain", "scm", "logistics", "procurement"], acronyms: ["SCM"], relatedButNotEquivalent: ["Inventory Management"] },
  { canonical: "SAP", category: "tool", industries: ["Operations & Supply Chain", "Finance & Accounting", "Manufacturing"], aliases: ["sap erp", "sap s/4hana"], acronyms: ["SAP"], relatedButNotEquivalent: ["Oracle ERP"] },
  { canonical: "HIPAA", category: "functional", industries: ["Healthcare"], aliases: ["hipaa compliance", "patient privacy"], acronyms: ["HIPAA"], relatedButNotEquivalent: ["General Compliance"] },
  { canonical: "Patient Care", category: "functional", industries: ["Healthcare"], aliases: ["clinical care", "patient scheduling", "clinical operations"], acronyms: [], relatedButNotEquivalent: [] },
  { canonical: "Electronic Health Records", category: "tool", industries: ["Healthcare"], aliases: ["ehr", "emr", "electronic medical records"], acronyms: ["EHR", "EMR"], relatedButNotEquivalent: [] },
  { canonical: "GDPR", category: "functional", industries: ["Legal", "Technology"], aliases: ["data privacy", "gdpr compliance"], acronyms: ["GDPR"], relatedButNotEquivalent: ["General Compliance"] },
  { canonical: "Figma", category: "tool", industries: ["Design", "Technology"], aliases: ["figma design", "prototyping in figma"], acronyms: [], relatedButNotEquivalent: ["UI/UX Design"] },
  { canonical: "UI/UX Design", category: "functional", industries: ["Design", "Technology"], aliases: ["ux design", "ui design", "product design", "user experience"], acronyms: [], relatedButNotEquivalent: ["Figma"] },

  // Soft Skills (with lemmatization awareness)
  { canonical: "Leadership", category: "soft", industries: ["General"], aliases: ["team leadership", "led a team", "leading teams", "people management", "mentoring"], acronyms: [], relatedButNotEquivalent: ["Project Management"] },
  { canonical: "Communication", category: "soft", industries: ["General"], aliases: ["written communication", "verbal communication", "stakeholder communication", "presentation skills"], acronyms: [], relatedButNotEquivalent: ["Stakeholder Management"] },
  { canonical: "Stakeholder Management", category: "soft", industries: ["Consulting", "Technology", "Finance & Accounting"], aliases: ["cross-functional collaboration", "client management", "executive communication"], acronyms: [], relatedButNotEquivalent: ["Communication"] },
  { canonical: "Problem Solving", category: "soft", industries: ["General"], aliases: ["problem-solving", "analytical problem solving", "root cause analysis"], acronyms: [], relatedButNotEquivalent: ["Critical Thinking"] },
  { canonical: "Project Management", category: "functional", industries: ["General", "Technology", "Consulting"], aliases: ["agile", "scrum", "kanban", "pmp", "program management"], acronyms: [], relatedButNotEquivalent: ["Leadership"] },
];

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
