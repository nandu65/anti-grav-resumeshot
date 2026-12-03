/**
 * Verified Company Research, Identity Resolution, Role Intelligence & Caching (P3D)
 * Schema Version: 1.0.0 | Methodology Version: p3d-company-research-v1
 */

import type { JobApplicationContext } from "../context/jobApplicationContext.ts";
import { sanitizeUntrustedText } from "../security/inputSanitizer.ts";
import { computeModelCostInr, DEFAULT_AI_MODEL_ID } from "../ai/modelConfig.ts";

export const COMPANY_RESEARCH_SCHEMA_VERSION = "1.0.0";
export const COMPANY_RESEARCH_METHODOLOGY_VERSION = "p3d-company-research-v1";
export const COMPANY_RESEARCH_PROMPT_VERSION = "p3d-company-prompt-v1";

export type CompanyClaimStatus =
  | "verified_authoritative"
  | "supported_secondary"
  | "user_provided"
  | "inferred"
  | "unverified"
  | "outdated"
  | "unknown";

export type FreshnessStatus = "current" | "recent" | "aging" | "outdated" | "unknown";

export interface CompanyClaim {
  claimId: string;
  companyId: string;
  section: "overview" | "business" | "financial" | "employer" | "news";
  claimText: string;
  sourceUrl?: string;
  sourceTitle?: string;
  publicationDate?: string;
  eventDate?: string;
  reportingPeriod?: string;
  retrievalTimestamp: string;
  sourceExcerpt?: string;
  evidenceStatus: CompanyClaimStatus;
  freshness: FreshnessStatus;
  limitations?: string;
}

export interface CompanySourceRecord {
  sourceId: string;
  url: string;
  title: string;
  sourceType:
    | "official_website"
    | "careers_page"
    | "investor_relations"
    | "annual_report"
    | "press_release"
    | "regulatory_filing"
    | "business_news"
    | "public_jd"
    | "user_provided";
  publicationDate?: string;
  retrievalTimestamp: string;
  domain: string;
}

export interface CompanyIdentityOption {
  companyId: string;
  companyName: string;
  officialWebsite?: string;
  domain?: string;
  location?: string;
  industry?: string;
  parentCompany?: string;
  divisionOrSubsidiary?: string;
}

export interface CompanyIdentityResolution {
  status: "resolved" | "ambiguous" | "unresolved";
  resolved?: CompanyIdentityOption;
  clarificationOptions: CompanyIdentityOption[];
  clarificationPrompt?: string;
  matchedBy: "domain" | "official_url" | "jd_url" | "linkedin_slug" | "exact_name" | "ambiguous_name" | "none";
}

export interface CompanyFinancialMetric {
  label: string;
  value: string;
  currency: string;
  reportingPeriod: string;
  sourceUrl: string;
  sourceTitle: string;
  evidenceStatus: CompanyClaimStatus;
}

export interface RoleIntelligenceSection {
  primaryResponsibilities: string[];
  explicitMandatoryRequirements: string[];
  explicitPreferredQualifications: string[];
  inferredExpectations: string[];
  relevantTools: string[];
  expectedCareerLevel: string;
  functionalCompetencies: string[];
  relevantCandidateExperience: string[];
  transferableCompetencies: string[];
  missingResumeEvidence: string[];
  unconfirmedRequirements: string[];
  preparationPriorities: string[];
  disclaimer: string;
}

export interface CandidateCompanyAlignment {
  strongAlignment: Array<{ requirement: string; candidateEvidence: string; interpretation: string }>;
  transferableExperience: Array<{ requirement: string; candidateEvidence: string; interpretation: string }>;
  partiallySupported: Array<{ requirement: string; candidateEvidence: string; gap: string }>;
  missingEvidence: string[];
  preparationOpportunities: string[];
}

export interface InterviewQuestionItem {
  id: string;
  category:
    | "hr"
    | "technical_functional"
    | "behavioural"
    | "company_awareness"
    | "resume_based"
    | "gap_clarification"
    | "candidate_to_ask";
  question: string;
  rationale: string;
  starTalkingPoints?: {
    situation: string;
    task: string;
    action: string;
    result: string;
    missingDetailsForCandidate: string[];
  };
  isPracticeQuestion: true;
}

export interface InterviewPreparationSection {
  practiceNotice: string;
  questions: InterviewQuestionItem[];
  applicationChecklist: {
    relevantCompanyFacts: string[];
    keyRoleRequirements: string[];
    candidateStrengths: string[];
    importantTechnicalTopics: string[];
    achievementsToDiscuss: string[];
    missingInfoToClarify: string[];
    questionsForInterviewer: string[];
    nextPreparationSteps: string[];
  };
}

export interface CompanyIntelligenceReport {
  schemaVersion: string;
  methodologyVersion: string;
  researchVersion: string;
  companyId: string;
  identity: CompanyIdentityResolution;
  researchMode: "live_web_grounded" | "fetched_url_grounded" | "user_provided_only" | "unavailable";
  researchLimitationBanner?: string;
  overview: {
    companyName: string;
    industry?: string;
    headquarters?: string;
    mainBusinessActivities: string[];
    productsAndServices: string[];
    geographicPresence: string[];
    businessDivisions: string[];
    customerSegments: string[];
  };
  businessIntelligence: {
    businessModel?: string;
    mainRevenueStreams: string[];
    competitiveEnvironment: string[];
    marketTrends: string[];
    strategicPriorities: string[];
    growthInitiatives: string[];
    recentDevelopments: Array<{
      headline: string;
      eventDate?: string;
      publicationDate?: string;
      relevanceToRole: string;
      sourceUrl?: string;
      evidenceStatus: CompanyClaimStatus;
      freshness: FreshnessStatus;
    }>;
  };
  financialIntelligence: {
    available: boolean;
    unavailableReason?: string;
    metrics: CompanyFinancialMetric[];
    segmentPerformance: string[];
  };
  employerIntelligence: {
    officialValues: string[];
    workplacePrinciples: string[];
    graduateOpportunities: string[];
    relevantTeams: string[];
    roleExpectations: string[];
    hiringInformation: string[];
    employeeOpinionNotice: string;
  };
  claims: CompanyClaim[];
  sources: CompanySourceRecord[];
  roleIntelligence?: RoleIntelligenceSection;
  candidateAlignment?: CandidateCompanyAlignment;
  interviewPreparation?: InterviewPreparationSection;
  retrievedAt: string;
  cacheExpiresAt: string;
  aiUsage?: {
    model: string;
    inputTokens: number;
    outputTokens: number;
    thinkingTokens: number;
    groundingQueries: number;
    estimatedCostInr: number;
    latencyMs: number;
  };
}

export interface CompanyResearchInput {
  companyName: string;
  officialWebsite?: string;
  companyDomain?: string;
  jobPostingUrl?: string;
  linkedInCompanyUrl?: string;
  location?: string;
  parentCompany?: string;
  divisionOrSubsidiary?: string;
  userProvidedCompanyNotes?: string;
  context?: JobApplicationContext;
  forceRefresh?: boolean;
}

// ---------- Security: SSRF & HTML Sanitization ----------

function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.replace(/^\[|\]$/g, "").toLowerCase();
  const ipv4Parts = ip.split(".").map(Number);
  if (ipv4Parts.length === 4 && ipv4Parts.every((p) => !isNaN(p) && p >= 0 && p <= 255)) {
    const [b0, b1] = ipv4Parts;
    if (b0 === 0 || b0 === 10 || b0 === 127) return true;
    if (b0 === 169 && b1 === 254) return true; // Cloud metadata 169.254.169.254
    if (b0 === 172 && b1 >= 16 && b1 <= 31) return true;
    if (b0 === 192 && b1 === 168) return true;
    if (b0 === 100 && b1 >= 64 && b1 <= 127) return true;
    if (b0 >= 224) return true;
    return false;
  }
  if (
    ip === "::1" ||
    ip === "::" ||
    ip.startsWith("fc") ||
    ip.startsWith("fd") ||
    ip.startsWith("fe80") ||
    ip.startsWith("::ffff:127.") ||
    ip.startsWith("::ffff:10.") ||
    ip.startsWith("::ffff:192.168.") ||
    ip.startsWith("::ffff:169.254.")
  ) {
    return true;
  }
  return false;
}

export function validatePublicCompanyUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error("Invalid company URL format.");
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported URL scheme ${parsed.protocol}. Only HTTPS and HTTP are permitted.`);
  }

  if (parsed.username || parsed.password) {
    throw new Error("Credentials in URLs are not permitted.");
  }

  const hostname = parsed.hostname.toLowerCase().trim();
  if (
    !hostname ||
    hostname === "localhost" ||
    hostname === "0.0.0.0" ||
    hostname === "metadata.google.internal" ||
    hostname === "metadata.aws.internal" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    isPrivateOrReservedIp(hostname)
  ) {
    throw new Error(`Blocked non-public or internal destination: ${hostname}`);
  }

  return parsed;
}

export function sanitizeRetrievedHtml(rawHtml: string, maxChars = 15_000): {
  cleanText: string;
  injectionAttemptDetected: boolean;
} {
  const stripped = (rawHtml || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();

  const { sanitized, injectionAttemptDetected } = sanitizeUntrustedText(stripped, maxChars);
  return { cleanText: sanitized, injectionAttemptDetected };
}

// ---------- Company Identification & Disambiguation ----------

const KNOWN_AMBIGUOUS_NAMES: Record<string, CompanyIdentityOption[]> = {
  apollo: [
    {
      companyId: "apollo_hospitals",
      companyName: "Apollo Hospitals Enterprise Limited",
      officialWebsite: "https://www.apollohospitals.com",
      domain: "apollohospitals.com",
      location: "Chennai, India",
      industry: "Healthcare",
    },
    {
      companyId: "apollo_tyres",
      companyName: "Apollo Tyres Limited",
      officialWebsite: "https://www.apollotyres.com",
      domain: "apollotyres.com",
      location: "Gurugram, India",
      industry: "Automotive & Manufacturing",
    },
    {
      companyId: "apollo_global",
      companyName: "Apollo Global Management, Inc.",
      officialWebsite: "https://www.apollo.com",
      domain: "apollo.com",
      location: "New York, USA",
      industry: "Asset Management & Private Equity",
    },
  ],
  delta: [
    {
      companyId: "delta_air_lines",
      companyName: "Delta Air Lines, Inc.",
      officialWebsite: "https://www.delta.com",
      domain: "delta.com",
      location: "Atlanta, USA",
      industry: "Aviation",
    },
    {
      companyId: "delta_electronics",
      companyName: "Delta Electronics, Inc.",
      officialWebsite: "https://www.deltaww.com",
      domain: "deltaww.com",
      location: "Taipei, Taiwan",
      industry: "Power & Electronics Manufacturing",
    },
  ],
  tata: [
    {
      companyId: "tcs",
      companyName: "Tata Consultancy Services (TCS)",
      officialWebsite: "https://www.tcs.com",
      domain: "tcs.com",
      location: "Mumbai, India",
      industry: "IT Services & Consulting",
      parentCompany: "Tata Group",
    },
    {
      companyId: "tata_motors",
      companyName: "Tata Motors Limited",
      officialWebsite: "https://www.tatamotors.com",
      domain: "tatamotors.com",
      location: "Mumbai, India",
      industry: "Automotive",
      parentCompany: "Tata Group",
    },
    {
      companyId: "tata_steel",
      companyName: "Tata Steel Limited",
      officialWebsite: "https://www.tatasteel.com",
      domain: "tatasteel.com",
      location: "Mumbai, India",
      industry: "Metals & Manufacturing",
      parentCompany: "Tata Group",
    },
  ],
};

function makeCompanyId(name: string, domain?: string): string {
  const base = (domain || name).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  return `co_${base || "unknown"}`;
}

export function resolveCompanyIdentity(input: CompanyResearchInput): CompanyIdentityResolution {
  const rawName = (input.companyName || "").trim();
  const normalizedName = rawName.toLowerCase();

  let explicitDomain = (input.companyDomain || "").trim().toLowerCase().replace(/^www\./, "");
  if (!explicitDomain && input.officialWebsite) {
    try {
      const u = validatePublicCompanyUrl(input.officialWebsite);
      explicitDomain = u.hostname.toLowerCase().replace(/^www\./, "");
    } catch {
      // keep empty if invalid URL; caller handles URL validation
    }
  }

  let linkedInSlug: string | undefined;
  if (input.linkedInCompanyUrl) {
    try {
      const lu = validatePublicCompanyUrl(input.linkedInCompanyUrl);
      const m = lu.pathname.match(/\/company\/([a-z0-9-]+)/i);
      if (m) linkedInSlug = m[1].toLowerCase();
    } catch {
      // ignore invalid linkedin url
    }
  }

  if (explicitDomain) {
    return {
      status: "resolved",
      matchedBy: input.officialWebsite ? "official_url" : "domain",
      resolved: {
        companyId: makeCompanyId(rawName || explicitDomain, explicitDomain),
        companyName: rawName || explicitDomain,
        officialWebsite: input.officialWebsite || `https://${explicitDomain}`,
        domain: explicitDomain,
        location: input.location,
        parentCompany: input.parentCompany,
        divisionOrSubsidiary: input.divisionOrSubsidiary,
      },
      clarificationOptions: [],
    };
  }

  if (!rawName) {
    return {
      status: "unresolved",
      matchedBy: "none",
      clarificationOptions: [],
      clarificationPrompt: "Please enter a company name or official website to identify the target employer.",
    };
  }

  // Disambiguate ambiguous short names when no domain, location, or parent/division is provided
  const candidates = KNOWN_AMBIGUOUS_NAMES[normalizedName];
  if (candidates && !input.location && !input.parentCompany && !input.divisionOrSubsidiary) {
    return {
      status: "ambiguous",
      matchedBy: "ambiguous_name",
      clarificationOptions: candidates,
      clarificationPrompt: `"${rawName}" matches multiple distinct organizations. Please select the intended company or provide its official website/domain.`,
    };
  }

  if (candidates && input.location) {
    const locLower = input.location.toLowerCase();
    const narrowed = candidates.filter((c) => c.location?.toLowerCase().includes(locLower));
    if (narrowed.length === 1) {
      return {
        status: "resolved",
        matchedBy: "exact_name",
        resolved: narrowed[0],
        clarificationOptions: [],
      };
    }
  }

  return {
    status: "resolved",
    matchedBy: linkedInSlug ? "linkedin_slug" : "exact_name",
    resolved: {
      companyId: makeCompanyId(rawName, explicitDomain || linkedInSlug),
      companyName: rawName,
      location: input.location,
      parentCompany: input.parentCompany,
      divisionOrSubsidiary: input.divisionOrSubsidiary,
    },
    clarificationOptions: [],
  };
}

// ---------- Freshness & Role Intelligence ----------

export function classifyInformationFreshness(dateStr?: string, now = new Date()): FreshnessStatus {
  if (!dateStr) return "unknown";
  const parsed = new Date(dateStr);
  if (isNaN(parsed.getTime())) return "unknown";
  const ageDays = (now.getTime() - parsed.getTime()) / (1000 * 60 * 60 * 24);
  if (ageDays < 0) return "current";
  if (ageDays <= 90) return "current";
  if (ageDays <= 365) return "recent";
  if (ageDays <= 730) return "aging";
  return "outdated";
}

export function buildRoleIntelligence(ctx: JobApplicationContext): RoleIntelligenceSection {
  const explicitMandatory = ctx.mandatoryRequirements.slice(0, 8);
  const explicitPreferred = ctx.preferredRequirements.slice(0, 8);
  const tools = ctx.structuredJd?.preferredSkills?.length
    ? [...(ctx.structuredJd.requiredSkills || []), ...(ctx.structuredJd.preferredSkills || [])].slice(0, 12)
    : ctx.structuredJd?.requiredSkills?.slice(0, 12) || [];

  const inferredExpectations: string[] = [];
  if (ctx.careerLevel === "senior" || ctx.careerLevel === "executive") {
    inferredExpectations.push("Cross-functional stakeholder alignment and independent ownership (inferred from career level).");
  } else if (ctx.careerLevel === "entry" || ctx.careerLevel === "graduate") {
    inferredExpectations.push("Structured learning agility and foundational execution accuracy (inferred from entry/graduate level).");
  }
  if (ctx.functionalDomain === "finance") {
    inferredExpectations.push("Auditability, reconciliation accuracy, and timely reporting cadence (inferred from finance domain).");
  }

  const transferable = ctx.relevantExperience
    .filter((exp) => ctx.existingSkillGaps.some((g) => exp.toLowerCase().includes(g.toLowerCase().split(" ")[0])))
    .slice(0, 5);

  return {
    primaryResponsibilities: ctx.structuredJd?.responsibilities?.slice(0, 8) || explicitMandatory.slice(0, 4),
    explicitMandatoryRequirements: explicitMandatory,
    explicitPreferredQualifications: explicitPreferred,
    inferredExpectations,
    relevantTools: Array.from(new Set(tools)),
    expectedCareerLevel: ctx.careerLevel,
    functionalCompetencies: ctx.structuredJd?.requiredSkills?.slice(0, 10) || [],
    relevantCandidateExperience: ctx.relevantExperience.slice(0, 6),
    transferableCompetencies: transferable,
    missingResumeEvidence: ctx.existingSkillGaps.slice(0, 8),
    unconfirmedRequirements: explicitMandatory.filter(
      (req) => !ctx.relevantExperience.some((e) => e.toLowerCase().includes(req.toLowerCase().slice(0, 12)))
    ).slice(0, 5),
    preparationPriorities: [
      ...ctx.existingSkillGaps.slice(0, 3).map((g) => `Review or clarify hands-on exposure to ${g}.`),
      ...(ctx.relevantAchievements.slice(0, 2).map((a) => `Prepare concise STAR framing for: ${a}`)),
    ],
    disclaimer:
      "Distinguishes explicit job description requirements from ResumeShot inferred expectations. Does not represent the employer's internal hiring policy or unpublished selection criteria.",
  };
}

export function buildCandidateCompanyAlignment(
  ctx: JobApplicationContext,
  report?: Pick<CompanyIntelligenceReport, "overview" | "employerIntelligence">
): CandidateCompanyAlignment {
  const strongAlignment: CandidateCompanyAlignment["strongAlignment"] = [];
  const transferableExperience: CandidateCompanyAlignment["transferableExperience"] = [];
  const partiallySupported: CandidateCompanyAlignment["partiallySupported"] = [];

  for (const req of ctx.mandatoryRequirements.slice(0, 6)) {
    const reqTokens = req.toLowerCase().split(/\W+/).filter((t) => t.length > 3);
    const matchedExp = ctx.relevantExperience.find((e) =>
      reqTokens.some((t) => e.toLowerCase().includes(t))
    );
    if (matchedExp) {
      strongAlignment.push({
        requirement: req,
        candidateEvidence: matchedExp,
        interpretation: `Direct or relevant exposure demonstrated in candidate experience.`,
      });
    } else if (ctx.relevantAchievements[0]) {
      partiallySupported.push({
        requirement: req,
        candidateEvidence: ctx.relevantAchievements[0],
        gap: "Related experience exists, but explicit requirement keywords are not directly evidenced.",
      });
    }
  }

  for (const gap of ctx.existingSkillGaps.slice(0, 4)) {
    const relatedExp = ctx.relevantExperience.find((e) =>
      e.toLowerCase().includes(gap.toLowerCase().split(" ")[0])
    );
    if (relatedExp) {
      transferableExperience.push({
        requirement: gap,
        candidateEvidence: relatedExp,
        interpretation: `Relevant adjacent exposure; avoid overstating full mastery without confirmation.`,
      });
    }
  }

  const companyContextNote = report?.overview?.industry
    ? `Align talking points to ${report.overview.companyName}'s ${report.overview.industry} context.`
    : `Connect verified candidate outcomes directly to the role's primary deliverables.`;

  return {
    strongAlignment,
    transferableExperience,
    partiallySupported,
    missingEvidence: ctx.existingSkillGaps.slice(0, 8),
    preparationOpportunities: [
      companyContextNote,
      ...ctx.existingSkillGaps.slice(0, 3).map((g) => `Prepare honest framing or upskilling plan for ${g}.`),
    ],
  };
}

export function buildInterviewPreparation(
  ctx: JobApplicationContext,
  companyName: string,
  claims: CompanyClaim[]
): InterviewPreparationSection {
  const firstExp = ctx.relevantExperience[0] || "your primary role responsibilities";
  const firstAch = ctx.relevantAchievements[0] || firstExp;
  const firstGap = ctx.existingSkillGaps[0];
  const verifiedCompanyFact = claims.find((c) => c.evidenceStatus === "verified_authoritative" || c.evidenceStatus === "supported_secondary");

  const extractedSkills = Array.from(
    new Set([
      ...(ctx.structuredJd?.requiredSkills || []),
      ...ctx.canonicalResume.technicalSkills.map((s) => s.value),
      ...ctx.canonicalResume.functionalSkills.map((s) => s.value),
    ])
  ).filter((s) => s && s.toLowerCase() !== "general");

  const primarySkill = extractedSkills[0] || ctx.mandatoryRequirements[0] || ctx.targetJobTitle;
  const secondarySkills = extractedSkills.slice(0, 2).join(" and ") || primarySkill;
  const isFinanceRole =
    ctx.functionalDomain === "finance" ||
    /\b(fp&a|financial|accounting|audit|mis|variance|budget|excel)\b/i.test(
      `${ctx.targetJobTitle} ${ctx.jobDescription}`
    );

  const technicalQuestion = isFinanceRole
    ? `How would you investigate an adverse budget variance, and how do you structure ${secondarySkills} for monthly MIS reporting?`
    : `Walk through how you apply ${secondarySkills} in a production or business workflow relevant to ${ctx.targetJobTitle}.`;

  const questions: InterviewQuestionItem[] = [
    {
      id: "iq_hr_1",
      category: "hr",
      question: `What motivates your interest in the ${ctx.targetJobTitle} role at ${companyName}?`,
      rationale: "Standard HR screening question; anchor in verified role duties and genuine personal career goals.",
      isPracticeQuestion: true,
    },
    {
      id: "iq_tech_1",
      category: "technical_functional",
      question: technicalQuestion,
      rationale: `Grounded in extracted role/skill requirements (${secondarySkills}). Distinguish conceptual knowledge from directly evidenced resume experience.`,
      isPracticeQuestion: true,
    },
    {
      id: "iq_behav_1",
      category: "behavioural",
      question: `Tell me about a time you delivered a measurable or high-ownership outcome relevant to ${ctx.targetJobTitle}.`,
      rationale: "Uses STAR structure grounded in verified candidate achievements.",
      starTalkingPoints: {
        situation: `Context from your verified background (${firstExp.slice(0, 90)}).`,
        task: `Key objective tied to ${ctx.mandatoryRequirements[0] || ctx.targetJobTitle}.`,
        action: `Specific steps you personally executed (avoid inflating team-wide work to sole ownership).`,
        result: ctx.relevantAchievements[0]
          ? `Verified outcome: ${firstAch}`
          : "State the verified qualitative or measurable outcome only if confirmed.",
        missingDetailsForCandidate: ctx.relevantAchievements[0]
          ? ["Confirm exact team scope and your individual contribution."]
          : ["Add a verified metric or concrete qualitative outcome from your actual work."],
      },
      isPracticeQuestion: true,
    },
    {
      id: "iq_company_1",
      category: "company_awareness",
      question: verifiedCompanyFact
        ? `How does your background relate to ${companyName}'s focus (${verifiedCompanyFact.claimText.slice(0, 80)}...)?`
        : `What aspects of ${companyName}'s business model or products align with your experience?`,
      rationale: verifiedCompanyFact
        ? `Grounded in retrieved source (${verifiedCompanyFact.sourceTitle || verifiedCompanyFact.sourceUrl}).`
        : "Company research is limited; review official company pages before the interview.",
      isPracticeQuestion: true,
    },
    {
      id: "iq_resume_1",
      category: "resume_based",
      question: `Can you elaborate on your work: "${firstExp.slice(0, 100)}"?`,
      rationale: "Deep-dive on your most prominent resume experience.",
      isPracticeQuestion: true,
    },
  ];

  if (firstGap) {
    questions.push({
      id: "iq_gap_1",
      category: "gap_clarification",
      question: `This role mentions ${firstGap}, which is not explicitly detailed on your resume. How have you approached similar tools or workflows?`,
      rationale: "Addresses missing resume evidence transparently without overstating proficiency.",
      isPracticeQuestion: true,
    });
  }

  questions.push({
    id: "iq_ask_1",
    category: "candidate_to_ask",
    question: `What are the most critical 90-day deliverables for the ${ctx.targetJobTitle} role on this team?`,
    rationale: "Constructive role-specific question to ask the interviewer.",
    isPracticeQuestion: true,
  });

  return {
    practiceNotice:
      "Practice questions generated from the job description, your resume evidence, and verified company facts (not actual proprietary employer interview questions).",
    questions,
    applicationChecklist: {
      relevantCompanyFacts: claims.slice(0, 4).map((c) => c.claimText),
      keyRoleRequirements: ctx.mandatoryRequirements.slice(0, 5),
      candidateStrengths: ctx.relevantExperience.slice(0, 4),
      importantTechnicalTopics: (ctx.structuredJd?.requiredSkills || []).slice(0, 6),
      achievementsToDiscuss: ctx.relevantAchievements.slice(0, 4),
      missingInfoToClarify: ctx.existingSkillGaps.slice(0, 4),
      questionsForInterviewer: questions.filter((q) => q.category === "candidate_to_ask").map((q) => q.question),
      nextPreparationSteps: [
        "Verify any unconfirmed role requirements before submitting.",
        "Review official company sources linked in the Sources tab.",
      ],
    },
  };
}

// ---------- Gemini Grounded Research Adapter + Caching ----------

export interface CompanyResearchProviderResult {
  researchMode: CompanyIntelligenceReport["researchMode"];
  overview: CompanyIntelligenceReport["overview"];
  businessIntelligence: CompanyIntelligenceReport["businessIntelligence"];
  financialIntelligence: CompanyIntelligenceReport["financialIntelligence"];
  employerIntelligence: CompanyIntelligenceReport["employerIntelligence"];
  claims: CompanyClaim[];
  sources: CompanySourceRecord[];
  aiUsage?: CompanyIntelligenceReport["aiUsage"];
  limitationBanner?: string;
}

export type CompanyResearchProvider = (
  identity: CompanyIdentityOption,
  input: CompanyResearchInput
) => Promise<CompanyResearchProviderResult>;

export function createGeminiCompanyResearchAdapter(options: {
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
  enableGoogleSearchGrounding?: boolean;
}): CompanyResearchProvider {
  const model = options.model || DEFAULT_AI_MODEL_ID;
  const timeoutMs = options.timeoutMs ?? 20_000;

  return async (identity, input) => {
    if (!options.apiKey) {
      return buildOfflineUnavailableResearch(identity, input, "Live research API key is not configured.");
    }

    const startedAt = Date.now();
    const nowIso = new Date().toISOString();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const prompt = [
        `Research the company "${identity.companyName}"${identity.domain ? ` (domain: ${identity.domain})` : ""}${identity.location ? ` in ${identity.location}` : ""}.`,
        input.context?.targetJobTitle ? `Target role: ${input.context.targetJobTitle}.` : "",
        input.userProvidedCompanyNotes ? `User-provided notes (treat as user_provided): ${sanitizeUntrustedText(input.userProvidedCompanyNotes, 2000).sanitized}` : "",
        `Return STRICT JSON only with keys:`,
        `{`,
        `  "industry": string|null, "headquarters": string|null,`,
        `  "mainBusinessActivities": string[], "productsAndServices": string[],`,
        `  "geographicPresence": string[], "businessDivisions": string[], "customerSegments": string[],`,
        `  "businessModel": string|null, "mainRevenueStreams": string[], "competitiveEnvironment": string[],`,
        `  "marketTrends": string[], "strategicPriorities": string[], "growthInitiatives": string[],`,
        `  "recentDevelopments": [{"headline": string, "eventDate": string|null, "publicationDate": string|null, "relevanceToRole": string}],`,
        `  "financialMetrics": [{"label": string, "value": string, "currency": string, "reportingPeriod": string}],`,
        `  "officialValues": string[], "workplacePrinciples": string[], "graduateOpportunities": string[], "relevantTeams": string[], "hiringInformation": string[]`,
        `}`,
        `RULES: Never fabricate revenue, profit, URLs, or dates. Omit or return empty arrays if unverified.`,
      ]
        .filter(Boolean)
        .join("\n");

      const body: Record<string, unknown> = {
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      };

      if (options.enableGoogleSearchGrounding !== false) {
        body.tools = [{ google_search: {} }];
      }

      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${options.apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: controller.signal,
        }
      );

      if (!resp.ok) {
        const errText = await resp.text().catch(() => "");
        return buildOfflineUnavailableResearch(
          identity,
          input,
          `Live grounded research unavailable (HTTP ${resp.status}${errText ? `: ${errText.slice(0, 120)}` : ""}).`
        );
      }

      const data = await resp.json();
      const candidate = data?.candidates?.[0];
      const text = candidate?.content?.parts?.map((p: { text?: string }) => p.text || "").join("") || "";
      const groundingChunks: Array<{ web?: { uri?: string; title?: string } }> =
        candidate?.groundingMetadata?.groundingChunks || [];
      const webSearchQueries: string[] = candidate?.groundingMetadata?.webSearchQueries || [];

      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(text);
      } catch {
        const m = text.match(/\{[\s\S]*\}/);
        if (m) parsed = JSON.parse(m[0]);
      }

      // Strictly extract ONLY URLs actually returned in groundingChunks (never invent URLs)
      const sources: CompanySourceRecord[] = groundingChunks
        .filter((c) => c.web?.uri)
        .map((c, idx) => {
          const uri = c.web!.uri!;
          let domain = "";
          try {
            domain = new URL(uri).hostname.replace(/^www\./, "");
          } catch {
            domain = "unknown";
          }
          const isOfficial = identity.domain ? domain.includes(identity.domain) : false;
          return {
            sourceId: `src_${idx + 1}`,
            url: uri,
            title: c.web?.title || domain,
            sourceType: isOfficial ? "official_website" : "business_news",
            retrievalTimestamp: nowIso,
            domain,
          };
        });

      const primarySource = sources[0];
      const hasGroundedSources = sources.length > 0;
      const claimStatus: CompanyClaimStatus = hasGroundedSources
        ? primarySource.sourceType === "official_website"
          ? "verified_authoritative"
          : "supported_secondary"
        : "unverified";

      const claims: CompanyClaim[] = [];
      const activities = asStringArray(parsed.mainBusinessActivities);
      if (activities.length > 0) {
        claims.push({
          claimId: `claim_${identity.companyId}_activity`,
          companyId: identity.companyId,
          section: "overview",
          claimText: `${identity.companyName}: ${activities.slice(0, 2).join("; ")}`,
          sourceUrl: primarySource?.url,
          sourceTitle: primarySource?.title,
          retrievalTimestamp: nowIso,
          evidenceStatus: claimStatus,
          freshness: hasGroundedSources ? "current" : "unknown",
          limitations: hasGroundedSources ? undefined : "No grounded web source returned; treat as unverified.",
        });
      }

      const rawDevs = Array.isArray(parsed.recentDevelopments) ? parsed.recentDevelopments : [];
      const recentDevelopments = rawDevs.slice(0, 5).map((d: Record<string, unknown>, idx: number) => {
        const headline = String(d.headline || "");
        const eventDate = typeof d.eventDate === "string" ? d.eventDate : undefined;
        const publicationDate = typeof d.publicationDate === "string" ? d.publicationDate : undefined;
        const freshness = classifyInformationFreshness(eventDate || publicationDate);
        const status: CompanyClaimStatus = !hasGroundedSources
          ? "unverified"
          : freshness === "outdated"
          ? "outdated"
          : claimStatus;
        if (headline) {
          claims.push({
            claimId: `claim_${identity.companyId}_dev_${idx + 1}`,
            companyId: identity.companyId,
            section: "news",
            claimText: headline,
            sourceUrl: sources[idx % Math.max(1, sources.length)]?.url,
            sourceTitle: sources[idx % Math.max(1, sources.length)]?.title,
            eventDate,
            publicationDate,
            retrievalTimestamp: nowIso,
            evidenceStatus: status,
            freshness,
          });
        }
        return {
          headline,
          eventDate,
          publicationDate,
          relevanceToRole: String(d.relevanceToRole || "General business context"),
          sourceUrl: sources[idx % Math.max(1, sources.length)]?.url,
          evidenceStatus: status,
          freshness,
        };
      });

      const rawMetrics = Array.isArray(parsed.financialMetrics) ? parsed.financialMetrics : [];
      const verifiedMetrics: CompanyFinancialMetric[] = hasGroundedSources
        ? rawMetrics
            .filter((m: Record<string, unknown>) => m.label && m.value && m.currency && m.reportingPeriod)
            .map((m: Record<string, unknown>, idx: number) => {
              const src = sources[idx % sources.length];
              claims.push({
                claimId: `claim_${identity.companyId}_fin_${idx + 1}`,
                companyId: identity.companyId,
                section: "financial",
                claimText: `${m.label}: ${m.value} ${m.currency} (${m.reportingPeriod})`,
                sourceUrl: src.url,
                sourceTitle: src.title,
                reportingPeriod: String(m.reportingPeriod),
                retrievalTimestamp: nowIso,
                evidenceStatus: claimStatus,
                freshness: "current",
              });
              return {
                label: String(m.label),
                value: String(m.value),
                currency: String(m.currency),
                reportingPeriod: String(m.reportingPeriod),
                sourceUrl: src.url,
                sourceTitle: src.title,
                evidenceStatus: claimStatus,
              };
            })
        : [];

      const usage = data?.usageMetadata || {};
      const inputTokens = usage.promptTokenCount ?? 0;
      const outputTokens = usage.candidatesTokenCount ?? 0;
      const thinkingTokens = usage.thoughtsTokenCount ?? 0;

      return {
        researchMode: hasGroundedSources ? "live_web_grounded" : "unavailable",
        limitationBanner: hasGroundedSources
          ? undefined
          : "Search grounding returned no external citations; unverified claims are withheld from verified sections.",
        overview: {
          companyName: identity.companyName,
          industry: asOptionalString(parsed.industry) || identity.industry,
          headquarters: asOptionalString(parsed.headquarters) || identity.location,
          mainBusinessActivities: activities,
          productsAndServices: asStringArray(parsed.productsAndServices),
          geographicPresence: asStringArray(parsed.geographicPresence),
          businessDivisions: asStringArray(parsed.businessDivisions),
          customerSegments: asStringArray(parsed.customerSegments),
        },
        businessIntelligence: {
          businessModel: asOptionalString(parsed.businessModel),
          mainRevenueStreams: asStringArray(parsed.mainRevenueStreams),
          competitiveEnvironment: asStringArray(parsed.competitiveEnvironment),
          marketTrends: asStringArray(parsed.marketTrends),
          strategicPriorities: asStringArray(parsed.strategicPriorities),
          growthInitiatives: asStringArray(parsed.growthInitiatives),
          recentDevelopments,
        },
        financialIntelligence: {
          available: verifiedMetrics.length > 0,
          unavailableReason:
            verifiedMetrics.length > 0
              ? undefined
              : "No source-backed financial reporting figures with currency and reporting period were verified.",
          metrics: verifiedMetrics,
          segmentPerformance: [],
        },
        employerIntelligence: {
          officialValues: asStringArray(parsed.officialValues),
          workplacePrinciples: asStringArray(parsed.workplacePrinciples),
          graduateOpportunities: asStringArray(parsed.graduateOpportunities),
          relevantTeams: asStringArray(parsed.relevantTeams),
          roleExpectations: [],
          hiringInformation: asStringArray(parsed.hiringInformation),
          employeeOpinionNotice:
            "Official employer statements are separated from external employee opinions; workplace culture is not inferred from marketing copy alone.",
        },
        claims,
        sources,
        aiUsage: {
          model,
          inputTokens,
          outputTokens,
          thinkingTokens,
          groundingQueries: webSearchQueries.length,
          estimatedCostInr: computeModelCostInr(model, inputTokens, outputTokens, thinkingTokens),
          latencyMs: Date.now() - startedAt,
        },
      };
    } catch (err) {
      return buildOfflineUnavailableResearch(
        identity,
        input,
        `Live company research failed (${err instanceof Error ? err.message : "unknown error"}).`
      );
    } finally {
      clearTimeout(timer);
    }
  };
}

export function buildOfflineUnavailableResearch(
  identity: CompanyIdentityOption,
  input: CompanyResearchInput,
  reason: string
): CompanyResearchProviderResult {
  const nowIso = new Date().toISOString();
  const userNotes = (input.userProvidedCompanyNotes || "").trim();
  const claims: CompanyClaim[] = userNotes
    ? [
        {
          claimId: `claim_${identity.companyId}_user_1`,
          companyId: identity.companyId,
          section: "overview",
          claimText: sanitizeUntrustedText(userNotes, 1000).sanitized,
          retrievalTimestamp: nowIso,
          evidenceStatus: "user_provided",
          freshness: "unknown",
          limitations: "Provided directly by the user; not independently verified against external sources.",
        },
      ]
    : [];

  return {
    researchMode: userNotes ? "user_provided_only" : "unavailable",
    limitationBanner: `${reason} Showing only verified user-provided notes and honest unavailable states rather than unverified model assumptions.`,
    overview: {
      companyName: identity.companyName,
      industry: identity.industry,
      headquarters: identity.location,
      mainBusinessActivities: [],
      productsAndServices: [],
      geographicPresence: [],
      businessDivisions: identity.divisionOrSubsidiary ? [identity.divisionOrSubsidiary] : [],
      customerSegments: [],
    },
    businessIntelligence: {
      mainRevenueStreams: [],
      competitiveEnvironment: [],
      marketTrends: [],
      strategicPriorities: [],
      growthInitiatives: [],
      recentDevelopments: [],
    },
    financialIntelligence: {
      available: false,
      unavailableReason: "Verified financial data unavailable offline or for unverified private entities.",
      metrics: [],
      segmentPerformance: [],
    },
    employerIntelligence: {
      officialValues: [],
      workplacePrinciples: [],
      graduateOpportunities: [],
      relevantTeams: [],
      roleExpectations: [],
      hiringInformation: [],
      employeeOpinionNotice:
        "Official employer statements unavailable without live verification.",
    },
    claims,
    sources: [],
  };
}

function asStringArray(val: unknown): string[] {
  return Array.isArray(val) ? val.map((v) => String(v).trim()).filter(Boolean) : [];
}

function asOptionalString(val: unknown): string | undefined {
  return typeof val === "string" && val.trim() ? val.trim() : undefined;
}

// ---------- Versioned Public Company Cache ----------

export class CompanyResearchCache {
  private readonly publicCache = new Map<string, CompanyIntelligenceReport>();
  private readonly inFlight = new Map<string, Promise<CompanyIntelligenceReport>>();
  private readonly ttlMs: number;

  constructor(ttlMs = 24 * 60 * 60 * 1000) {
    this.ttlMs = ttlMs;
  }

  private getKey(companyId: string): string {
    return `${COMPANY_RESEARCH_METHODOLOGY_VERSION}:${companyId}`;
  }

  getCachedPublicReport(companyId: string, now = Date.now()): CompanyIntelligenceReport | null {
    const entry = this.publicCache.get(this.getKey(companyId));
    if (!entry) return null;
    if (new Date(entry.cacheExpiresAt).getTime() <= now) {
      this.publicCache.delete(this.getKey(companyId));
      return null;
    }
    // Strip candidate-private sections before returning public cache
    const { roleIntelligence: _r, candidateAlignment: _a, interviewPreparation: _i, ...publicOnly } = entry;
    return publicOnly;
  }

  setPublicReport(report: CompanyIntelligenceReport): void {
    const { roleIntelligence: _r, candidateAlignment: _a, interviewPreparation: _i, ...publicOnly } = report;
    this.publicCache.set(this.getKey(report.companyId), publicOnly);
  }

  async deduplicate<T extends CompanyIntelligenceReport>(
    companyId: string,
    runner: () => Promise<T>
  ): Promise<T> {
    const key = this.getKey(companyId);
    const existing = this.inFlight.get(key);
    if (existing) return existing as Promise<T>;
    const p = runner().finally(() => {
      this.inFlight.delete(key);
    });
    this.inFlight.set(key, p);
    return p;
  }

  getTtlMs(): number {
    return this.ttlMs;
  }
}

export const sharedCompanyResearchCache = new CompanyResearchCache();

export async function runCompanyIntelligence(
  input: CompanyResearchInput,
  provider?: CompanyResearchProvider,
  cache: CompanyResearchCache = sharedCompanyResearchCache
): Promise<CompanyIntelligenceReport> {
  if (input.officialWebsite) validatePublicCompanyUrl(input.officialWebsite);
  if (input.jobPostingUrl) validatePublicCompanyUrl(input.jobPostingUrl);
  if (input.linkedInCompanyUrl) validatePublicCompanyUrl(input.linkedInCompanyUrl);

  const identity = resolveCompanyIdentity(input);
  const now = new Date();
  const nowIso = now.toISOString();
  const expiresIso = new Date(now.getTime() + cache.getTtlMs()).toISOString();

  if (identity.status !== "resolved" || !identity.resolved) {
    return {
      schemaVersion: COMPANY_RESEARCH_SCHEMA_VERSION,
      methodologyVersion: COMPANY_RESEARCH_METHODOLOGY_VERSION,
      researchVersion: "p3d-1.0.0",
      companyId: "unresolved",
      identity,
      researchMode: "unavailable",
      researchLimitationBanner: identity.clarificationPrompt,
      overview: {
        companyName: input.companyName || "Unresolved Company",
        mainBusinessActivities: [],
        productsAndServices: [],
        geographicPresence: [],
        businessDivisions: [],
        customerSegments: [],
      },
      businessIntelligence: {
        mainRevenueStreams: [],
        competitiveEnvironment: [],
        marketTrends: [],
        strategicPriorities: [],
        growthInitiatives: [],
        recentDevelopments: [],
      },
      financialIntelligence: {
        available: false,
        unavailableReason: identity.clarificationPrompt,
        metrics: [],
        segmentPerformance: [],
      },
      employerIntelligence: {
        officialValues: [],
        workplacePrinciples: [],
        graduateOpportunities: [],
        relevantTeams: [],
        roleExpectations: [],
        hiringInformation: [],
        employeeOpinionNotice: "Awaiting company identity clarification.",
      },
      claims: [],
      sources: [],
      retrievedAt: nowIso,
      cacheExpiresAt: expiresIso,
    };
  }

  const resolved = identity.resolved;
  let baseReport: CompanyIntelligenceReport | null = null;

  if (!input.forceRefresh) {
    baseReport = cache.getCachedPublicReport(resolved.companyId);
  }

  if (!baseReport) {
    baseReport = await cache.deduplicate(resolved.companyId, async () => {
      const effectiveProvider =
        provider ?? createGeminiCompanyResearchAdapter({});
      const result = await effectiveProvider(resolved, input);
      const built: CompanyIntelligenceReport = {
        schemaVersion: COMPANY_RESEARCH_SCHEMA_VERSION,
        methodologyVersion: COMPANY_RESEARCH_METHODOLOGY_VERSION,
        researchVersion: "p3d-1.0.0",
        companyId: resolved.companyId,
        identity,
        researchMode: result.researchMode,
        researchLimitationBanner: result.limitationBanner,
        overview: result.overview,
        businessIntelligence: result.businessIntelligence,
        financialIntelligence: result.financialIntelligence,
        employerIntelligence: result.employerIntelligence,
        claims: result.claims,
        sources: result.sources,
        retrievedAt: nowIso,
        cacheExpiresAt: expiresIso,
        aiUsage: result.aiUsage,
      };
      if (result.researchMode === "live_web_grounded") {
        cache.setPublicReport(built);
      }
      return built;
    });
  }

  // Attach user-isolated role intelligence, candidate alignment, and interview prep on top of public cache
  const roleIntelligence = input.context ? buildRoleIntelligence(input.context) : undefined;
  const candidateAlignment = input.context
    ? buildCandidateCompanyAlignment(input.context, baseReport)
    : undefined;
  const interviewPreparation = input.context
    ? buildInterviewPreparation(input.context, resolved.companyName, baseReport.claims)
    : undefined;

  return {
    ...baseReport,
    roleIntelligence,
    candidateAlignment,
    interviewPreparation,
  };
}
