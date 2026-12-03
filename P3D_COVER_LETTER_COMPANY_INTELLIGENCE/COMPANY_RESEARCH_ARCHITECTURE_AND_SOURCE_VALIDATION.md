# Company Research Architecture & Source Validation (P3D)

## 1. Company Identity Resolution & Disambiguation
- Implemented in `resolveCompanyIdentity` ([companyResearchService.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/company/companyResearchService.ts)).
- Supports company name, official website, domain, job posting URL, LinkedIn company slug parsing (without bypassing login walls), location, parent company, and subsidiary/division.
- Ambiguous names (`Apollo`, `Tata`, `Delta`) without disambiguating domain/location return `status: "ambiguous"` with `clarificationOptions` rendered in [CompanyIntelligenceDashboardV2.tsx](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/components/ats-v2/CompanyIntelligenceDashboardV2.tsx).

## 2. SSRF & Untrusted Content Security
- `validatePublicCompanyUrl` enforces `https:` / `http:`, rejects embedded credentials, blocks `localhost`, `127.0.0.1`, `0.0.0.0`, `::1`, RFC1918 private ranges, link-local / cloud metadata (`169.254.169.254`, `metadata.google.internal`), `.local`, and `.internal`.
- `sanitizeRetrievedHtml` strips `<script>`, `<style>`, `<noscript>`, HTML comments, tags, and prompt-injection patterns via `sanitizeUntrustedText`.
- Redirects, 8s timeouts, 512KB caps, and content-type checks are enforced in [supabase/functions/company-brief/index.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/company-brief/index.ts).

## 3. Source-Grounded Claims, Freshness & Honest Unavailable States
- `createGeminiCompanyResearchAdapter` uses `gemini-3-flash-preview` with Google Search grounding (`tools: [{ google_search: {} }]`).
- `sources` and `claims` are bound strictly to returned `groundingMetadata.groundingChunks` URIs — never invented URLs.
- Financial metrics require `currency`, `reportingPeriod`, and `sourceUrl`; private or unverified financials render an honest unavailable state.
- `classifyInformationFreshness` classifies developments into `current` (<=90d), `recent` (<=365d), `aging` (<=730d), `outdated` (>730d), or `unknown`.
- `CompanyResearchCache` caches only public company sections (`24h` TTL, `methodologyVersion`-keyed, concurrent deduplication) while keeping `roleIntelligence`, `candidateAlignment`, and `interviewPreparation` strictly user-isolated.
