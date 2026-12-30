import { supabase } from "@/integrations/supabase/client";
import { getFunctionErrorMessage } from "@/lib/functionError";
import { buildOfflineUnavailableResearch, type CompanyResearchProvider } from "@/lib/ats-engine-v2";

export interface CompanyBrief {
  company_name: string;
  what_they_do: string;
  industry: string;
  size: string;
  values: string[];
  recent_news: string[];
  role_focus: string;
  interview_talking_points: string[];
  questions_to_ask: string[];
  /** Where the facts came from. "unknown" is a brief saved before this was recorded. */
  basis: "page" | "search" | "memory" | "unknown";
  sources: { title: string; uri: string }[];
}

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const texts = (value: unknown) => (Array.isArray(value) ? value.map(text).filter(Boolean) : []);
const BASIS: Record<string, CompanyBrief["basis"]> = {
  fetched_url_grounded: "page",
  search_grounded: "search",
  unverified_model_knowledge: "memory",
};

/** Reads a saved brief of any age. Missing parts become empty instead of breaking the page. */
export function readCompanyBrief(saved: unknown): CompanyBrief | null {
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return null;
  const raw = saved as Record<string, unknown>;
  const sources = (Array.isArray(raw.sources) ? raw.sources : [])
    .map((s) => ({ title: text(s?.title), uri: text(s?.uri) || text(s?.url) }))
    .filter((s) => /^https?:\/\//i.test(s.uri))
    .map((s) => ({ ...s, title: s.title || new URL(s.uri).hostname }));
  const brief: CompanyBrief = {
    company_name: text(raw.company_name),
    what_they_do: text(raw.what_they_do) || text(raw.overview),
    industry: text(raw.industry),
    size: text(raw.size),
    values: texts(raw.values),
    recent_news: texts(raw.recent_news),
    role_focus: text(raw.role_focus),
    interview_talking_points: texts(raw.interview_talking_points),
    questions_to_ask: texts(raw.questions_to_ask),
    basis: BASIS[text(raw.research_mode)] ?? "unknown",
    sources,
  };
  return brief.what_they_do || brief.interview_talking_points.length || brief.questions_to_ask.length ? brief : null;
}

/** Research for the Company Intelligence page, done by our server. Anything without a source is only shown as unverified. */
export const companyBriefProvider: CompanyResearchProvider = async (identity, input) => {
  const { data: session } = await supabase.auth.getSession();
  if (!session.session) return buildOfflineUnavailableResearch(identity, input, "Sign in to research this company.");

  const { data, error } = await supabase.functions.invoke("company-brief", {
    body: {
      company: identity.companyName,
      role: input.context?.targetJobTitle,
      url: input.officialWebsite || identity.officialWebsite,
    },
  });
  if (error || data?.error) {
    return buildOfflineUnavailableResearch(identity, input, data?.error || (await getFunctionErrorMessage(error)));
  }

  const brief = readCompanyBrief(data?.brief);
  const empty = buildOfflineUnavailableResearch(identity, input, "We couldn't find anything about this company.");
  if (!brief) return empty;
  if (brief.basis === "memory" || brief.basis === "unknown") {
    return {
      ...empty,
      limitationBanner: `We found no source for this company. Unverified, from the AI's general knowledge: ${brief.what_they_do} Add the company's website above for a sourced brief.`,
    };
  }

  const retrievalTimestamp = new Date().toISOString();
  const fromPage = brief.basis === "page";
  const main = brief.sources[0];
  return {
    ...empty,
    researchMode: fromPage ? "fetched_url_grounded" : "live_web_grounded",
    limitationBanner: undefined,
    overview: {
      ...empty.overview,
      industry: brief.industry || empty.overview.industry,
      mainBusinessActivities: brief.what_they_do ? [brief.what_they_do] : [],
    },
    businessIntelligence: {
      ...empty.businessIntelligence,
      recentDevelopments: brief.recent_news.map((headline) => ({
        headline,
        relevanceToRole: "",
        evidenceStatus: "supported_secondary",
        freshness: "unknown",
      })),
    },
    employerIntelligence: { ...empty.employerIntelligence, officialValues: fromPage ? brief.values : [] },
    claims: [
      ...empty.claims,
      ...(brief.what_they_do ? [{
        claimId: `claim_${identity.companyId}_brief`,
        companyId: identity.companyId,
        section: "overview" as const,
        claimText: brief.what_they_do,
        sourceUrl: main?.uri,
        sourceTitle: main?.title,
        retrievalTimestamp,
        evidenceStatus: "supported_secondary" as const,
        freshness: "unknown" as const,
      }] : []),
    ],
    sources: brief.sources.map((s, i) => ({
      sourceId: `src_${i + 1}`,
      url: s.uri,
      title: s.title,
      sourceType: fromPage ? "official_website" : "business_news",
      retrievalTimestamp,
      domain: fromPage ? new URL(s.uri).hostname : s.title,
    })),
  };
};
