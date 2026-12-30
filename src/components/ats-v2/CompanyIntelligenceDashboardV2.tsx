import { useState } from "react";
import {
  Building2,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
  Briefcase,
  TrendingUp,
  Users,
  MessageSquare,
  CheckSquare,
  FileText,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type {
  CompanyIntelligenceReport,
  CompanyIdentityOption,
  CompanyClaimStatus,
} from "@/lib/ats-engine-v2/company/companyResearchService";

interface CompanyIntelligenceDashboardV2Props {
  report: CompanyIntelligenceReport;
  onSelectAmbiguousCompany?: (option: CompanyIdentityOption) => void;
  onRefreshResearch?: () => void;
  loading?: boolean;
}

type CompanyTab =
  | "overview"
  | "business"
  | "financial"
  | "developments"
  | "role"
  | "alignment"
  | "interview"
  | "sources";

const STATUS_BADGE: Record<CompanyClaimStatus, { label: string; className: string }> = {
  verified_authoritative: { label: "Verified Official", className: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" },
  supported_secondary: { label: "Supported Source", className: "bg-sky-500/15 text-sky-400 border-sky-500/30" },
  user_provided: { label: "User-Provided", className: "bg-amber-500/15 text-amber-400 border-amber-500/30" },
  inferred: { label: "Inferred", className: "bg-muted text-muted-foreground border-border" },
  unverified: { label: "Unverified", className: "bg-destructive/15 text-destructive border-destructive/30" },
  outdated: { label: "Outdated", className: "bg-amber-500/15 text-amber-400 border-amber-500/30" },
  unknown: { label: "Unknown", className: "bg-muted text-muted-foreground border-border" },
};

export function CompanyIntelligenceDashboardV2({
  report,
  onSelectAmbiguousCompany,
  onRefreshResearch,
  loading,
}: CompanyIntelligenceDashboardV2Props) {
  const [activeTab, setActiveTab] = useState<CompanyTab>("overview");

  const tabs: Array<{ id: CompanyTab; label: string; icon: typeof Building2 }> = [
    { id: "overview", label: "Overview", icon: Building2 },
    { id: "business", label: "Business & Products", icon: Briefcase },
    { id: "financial", label: "Financials", icon: TrendingUp },
    { id: "developments", label: "Developments", icon: FileText },
    { id: "role", label: "Role Intelligence", icon: ShieldCheck },
    { id: "alignment", label: "Candidate Alignment", icon: Users },
    { id: "interview", label: "Interview Prep", icon: MessageSquare },
    { id: "sources", label: `Sources (${report.sources.length})`, icon: ExternalLink },
  ];

  return (
    <div className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-4" data-testid="company-intelligence-v2">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base sm:text-lg font-semibold text-foreground">
              {report.overview.companyName}
            </h2>
            <Badge variant="outline" className="text-[11px]">
              {report.researchMode === "live_web_grounded"
                ? "From web sources"
                : report.researchMode === "fetched_url_grounded"
                ? "From the company's website"
                : report.researchMode === "user_provided_only"
                ? "User-Provided Notes Only"
                : "Research Unavailable"}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            {report.overview.industry || "Industry unverified"}
            {report.overview.headquarters ? ` • ${report.overview.headquarters}` : ""}
            {` • Retrieved ${new Date(report.retrievedAt).toLocaleDateString()}`}
          </p>
        </div>
        {onRefreshResearch && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onRefreshResearch}
            disabled={loading}
            className="w-full sm:w-auto"
          >
            <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            Refresh Research
          </Button>
        )}
      </div>

      {/* Ambiguous Company Disambiguation */}
      {report.identity.status === "ambiguous" && report.identity.clarificationOptions.length > 0 && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3.5 space-y-2.5" data-testid="company-disambiguation-box">
          <div className="flex items-start gap-2 text-xs text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
            <span>{report.identity.clarificationPrompt}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {report.identity.clarificationOptions.map((opt) => (
              <button
                key={opt.companyId}
                type="button"
                onClick={() => onSelectAmbiguousCompany?.(opt)}
                className="text-left rounded-md border border-border bg-background/80 p-2.5 hover:border-primary transition-colors text-xs"
              >
                <div className="font-medium text-foreground">{opt.companyName}</div>
                <div className="text-muted-foreground text-[11px]">{opt.domain} • {opt.location}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Limitation / Offline Notice */}
      {report.researchLimitationBanner && (
        <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          <span>{report.researchLimitationBanner}</span>
        </div>
      )}

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-border pb-2" role="tablist">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      {activeTab === "overview" && (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <InfoListCard title="Main Business Activities" items={report.overview.mainBusinessActivities} emptyText="No verified business activities retrieved." />
            <InfoListCard title="Products & Services" items={report.overview.productsAndServices} emptyText="No verified products/services retrieved." />
            <InfoListCard title="Geographic Presence" items={report.overview.geographicPresence} emptyText="Not verified." />
            <InfoListCard title="Customer Segments" items={report.overview.customerSegments} emptyText="Not verified." />
          </div>
          <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-1.5">
            <div className="font-medium text-foreground">Employer Intelligence</div>
            <p className="text-[11px] text-muted-foreground">{report.employerIntelligence.employeeOpinionNotice}</p>
            {report.employerIntelligence.officialValues.length > 0 ? (
              <ul className="list-disc pl-4 space-y-1 text-muted-foreground">
                {report.employerIntelligence.officialValues.map((v, i) => <li key={i}>{v}</li>)}
              </ul>
            ) : (
              <p className="text-muted-foreground italic">Official published values not verified from live sources.</p>
            )}
          </div>
        </div>
      )}

      {activeTab === "business" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="rounded-lg border border-border p-3 space-y-1">
            <div className="font-medium text-foreground">Business Model</div>
            <p className="text-muted-foreground">
              {report.businessIntelligence.businessModel || "Verified business model details unavailable."}
            </p>
          </div>
          <InfoListCard title="Revenue Streams" items={report.businessIntelligence.mainRevenueStreams} emptyText="Not verified." />
          <InfoListCard title="Strategic Priorities" items={report.businessIntelligence.strategicPriorities} emptyText="Not verified." />
          <InfoListCard title="Competitive Environment" items={report.businessIntelligence.competitiveEnvironment} emptyText="Not verified." />
        </div>
      )}

      {activeTab === "financial" && (
        <div className="space-y-3 text-xs">
          {!report.financialIntelligence.available ? (
            <div className="rounded-lg border border-border bg-muted/30 p-4 text-muted-foreground">
              {report.financialIntelligence.unavailableReason || "Verified financial reporting unavailable."}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {report.financialIntelligence.metrics.map((m, i) => (
                <div key={i} className="rounded-lg border border-border p-3 space-y-1">
                  <div className="text-muted-foreground">{m.label}</div>
                  <div className="text-base font-semibold text-foreground">{m.value} {m.currency}</div>
                  <div className="text-[11px] text-muted-foreground">
                    Period: {m.reportingPeriod} •{" "}
                    <a href={m.sourceUrl} target="_blank" rel="noreferrer" className="text-primary underline">
                      {m.sourceTitle}
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "developments" && (
        <div className="space-y-2.5 text-xs">
          {report.businessIntelligence.recentDevelopments.length === 0 ? (
            <p className="text-muted-foreground italic">No recent verified developments retrieved.</p>
          ) : (
            report.businessIntelligence.recentDevelopments.map((d, i) => (
              <div key={i} className="rounded-lg border border-border p-3 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-foreground">{d.headline}</span>
                  <Badge variant="outline" className="text-[10px]">
                    {d.freshness} {d.eventDate || d.publicationDate ? `• ${d.eventDate || d.publicationDate}` : "• date unverified"}
                  </Badge>
                </div>
                {d.relevanceToRole && <p className="text-muted-foreground">Relevance: {d.relevanceToRole}</p>}
                {d.sourceUrl && (
                  <a href={d.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary underline text-[11px]">
                    Source <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === "role" && (
        <div className="space-y-3 text-xs">
          {!report.roleIntelligence ? (
            <p className="text-muted-foreground">Provide a job description and resume to generate Role Intelligence.</p>
          ) : (
            <>
              <div className="rounded-lg border border-border bg-muted/20 p-2.5 text-[11px] text-muted-foreground">
                {report.roleIntelligence.disclaimer}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <InfoListCard title="Explicit Mandatory Requirements" items={report.roleIntelligence.explicitMandatoryRequirements} emptyText="None extracted." />
                <InfoListCard title="Inferred Role Expectations" items={report.roleIntelligence.inferredExpectations} emptyText="None inferred." />
                <InfoListCard title="Missing Resume Evidence" items={report.roleIntelligence.missingResumeEvidence} emptyText="No major gaps flagged." />
                <InfoListCard title="Preparation Priorities" items={report.roleIntelligence.preparationPriorities} emptyText="None." />
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === "alignment" && (
        <div className="space-y-3 text-xs">
          {!report.candidateAlignment ? (
            <p className="text-muted-foreground">Connect your resume and target job description to view Candidate-to-Company Alignment.</p>
          ) : (
            <div className="space-y-3">
              {report.candidateAlignment.strongAlignment.map((a, i) => (
                <div key={i} className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 space-y-1">
                  <div className="font-medium text-foreground">Requirement: {a.requirement}</div>
                  <div className="text-muted-foreground">Evidence: {a.candidateEvidence}</div>
                  <div className="text-emerald-400 text-[11px]">{a.interpretation}</div>
                </div>
              ))}
              <InfoListCard title="Missing Evidence" items={report.candidateAlignment.missingEvidence} emptyText="None." />
            </div>
          )}
        </div>
      )}

      {activeTab === "interview" && (
        <div className="space-y-3 text-xs">
          {!report.interviewPreparation ? (
            <p className="text-muted-foreground">Provide resume and job context to generate evidence-backed practice questions.</p>
          ) : (
            <>
              <div className="rounded-lg border border-border bg-muted/30 p-2.5 text-[11px] text-muted-foreground">
                {report.interviewPreparation.practiceNotice}
              </div>
              <div className="space-y-2.5">
                {report.interviewPreparation.questions.map((q) => (
                  <div key={q.id} className="rounded-lg border border-border p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline" className="text-[10px] uppercase">{q.category.replace("_", " ")}</Badge>
                      <span className="text-[10px] text-muted-foreground">Practice Question</span>
                    </div>
                    <div className="font-medium text-foreground">{q.question}</div>
                    <div className="text-muted-foreground">{q.rationale}</div>
                    {q.starTalkingPoints && (
                      <div className="mt-2 rounded-md bg-muted/40 p-2.5 space-y-1 text-[11px]">
                        <div><strong>S:</strong> {q.starTalkingPoints.situation}</div>
                        <div><strong>T:</strong> {q.starTalkingPoints.task}</div>
                        <div><strong>A:</strong> {q.starTalkingPoints.action}</div>
                        <div><strong>R:</strong> {q.starTalkingPoints.result}</div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="rounded-lg border border-border p-3 space-y-1.5">
                <div className="font-medium text-foreground flex items-center gap-1.5">
                  <CheckSquare className="h-3.5 w-3.5 text-primary" /> Application Preparation Checklist
                </div>
                <ul className="list-disc pl-4 space-y-1 text-muted-foreground">
                  {report.interviewPreparation.applicationChecklist.nextPreparationSteps.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === "sources" && (
        <div className="space-y-3 text-xs">
          {report.sources.length === 0 ? (
            <p className="text-muted-foreground italic">No external URLs retrieved in this session.</p>
          ) : (
            <div className="space-y-2">
              {report.sources.map((s) => (
                <div key={s.sourceId} className="rounded-lg border border-border p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="font-medium text-foreground">{s.title}</div>
                    <div className="text-[11px] text-muted-foreground">{s.domain} • {s.sourceType}</div>
                  </div>
                  <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary underline shrink-0">
                    Open Source <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              ))}
            </div>
          )}
          {report.claims.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-border">
              <div className="font-medium text-foreground">Claim-Level Attribution ({report.claims.length})</div>
              {report.claims.map((c) => {
                const badge = STATUS_BADGE[c.evidenceStatus];
                return (
                  <div key={c.claimId} className="rounded-md border border-border p-2 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <Badge variant="outline" className={`text-[10px] ${badge.className}`}>{badge.label}</Badge>
                      <span className="text-[10px] text-muted-foreground">Freshness: {c.freshness}</span>
                    </div>
                    <div className="text-foreground">{c.claimText}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function InfoListCard({ title, items, emptyText }: { title: string; items: string[]; emptyText: string }) {
  return (
    <div className="rounded-lg border border-border p-3 space-y-1.5">
      <div className="font-medium text-foreground">{title}</div>
      {items.length > 0 ? (
        <ul className="list-disc pl-4 space-y-1 text-muted-foreground">
          {items.map((item, i) => <li key={i}>{item}</li>)}
        </ul>
      ) : (
        <p className="text-muted-foreground italic">{emptyText}</p>
      )}
    </div>
  );
}
