import { Suspense, lazy, useState } from "react";
import {
  AlertCircle,
  Award,
  Briefcase,
  FileCheck2,
  History,
  Layers,
  ListTodo,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
} from "lucide-react";
import type { AtsEngineV2Result, RequirementMatch } from "@/lib/ats-engine-v2";
import { Button } from "@/components/ui/button";
import { ThreeScoreCards } from "./ThreeScoreCards";
import { MandatoryEligibilityPanel, RequirementCoveragePanel } from "./OverviewPanel";
import type { AnalysisStatus, DashboardTabKey } from "./types";

// Lazy-load heavy analysis tabs for optimal initial bundle performance
const SkillIntelligencePanel = lazy(() =>
  import("./SkillIntelligencePanel").then((m) => ({ default: m.SkillIntelligencePanel }))
);
const ExperienceIntelligencePanel = lazy(() =>
  import("./ExperienceAndQualificationsPanel").then((m) => ({ default: m.ExperienceIntelligencePanel }))
);
const QualificationsPanel = lazy(() =>
  import("./ExperienceAndQualificationsPanel").then((m) => ({ default: m.QualificationsPanel }))
);
const DocumentDiagnosticsPanel = lazy(() =>
  import("./DocumentDiagnosticsPanel").then((m) => ({ default: m.DocumentDiagnosticsPanel }))
);
const WritingQualityPanel = lazy(() =>
  import("./WritingQualityPanel").then((m) => ({ default: m.WritingQualityPanel }))
);
const RecommendationsAndComparePanel = lazy(() =>
  import("./RecommendationsAndComparePanel").then((m) => ({ default: m.RecommendationsAndComparePanel }))
);
const TailoringWorkspaceV2 = lazy(() =>
  import("./TailoringWorkspaceV2").then((m) => ({ default: m.TailoringWorkspaceV2 }))
);

interface AtsResultsDashboardV2Props {
  result: AtsEngineV2Result | null;
  status: AnalysisStatus;
  statusDetail?: string | null;
  errorMessage?: string | null;
  executionSource?: "local_preview" | "server_authoritative";
  onRetry?: () => void;
  onAddJd?: () => void;
  onOpenHistory?: () => void;
  onOpenBuilder?: () => void;
}

const ALL_TABS: { key: DashboardTabKey; label: string; icon: React.ReactNode; jdOnly?: boolean }[] = [
  { key: "overview", label: "Overview", icon: <Layers className="h-3.5 w-3.5" /> },
  { key: "job-match", label: "Job Match", icon: <Target className="h-3.5 w-3.5" />, jdOnly: true },
  { key: "skills", label: "Skills", icon: <ShieldCheck className="h-3.5 w-3.5" />, jdOnly: true },
  { key: "experience", label: "Experience", icon: <Briefcase className="h-3.5 w-3.5" /> },
  { key: "qualifications", label: "Qualifications", icon: <Award className="h-3.5 w-3.5" /> },
  { key: "ats-readiness", label: "ATS Readiness", icon: <FileCheck2 className="h-3.5 w-3.5" /> },
  { key: "writing-quality", label: "Writing Quality", icon: <Sparkles className="h-3.5 w-3.5" /> },
  { key: "recommendations", label: "Recommendations", icon: <ListTodo className="h-3.5 w-3.5" /> },
];

export function AtsResultsDashboardV2({
  result,
  status,
  statusDetail,
  errorMessage,
  executionSource = "local_preview",
  onRetry,
  onAddJd,
  onOpenHistory,
  onOpenBuilder,
}: AtsResultsDashboardV2Props) {
  const [activeTab, setActiveTab] = useState<DashboardTabKey>("overview");
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);

  if (status === "uploading" || status === "parsing" || status === "analyzing" || status === "ai_enriching") {
    return (
      <div className="rounded-xl border border-border bg-card p-10 text-center space-y-3" data-testid="v2-loading-state">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
        <div className="text-sm font-semibold text-foreground capitalize">
          {status.replace(/_/g, " ")}...
        </div>
        {statusDetail && <p className="text-xs text-muted-foreground">{statusDetail}</p>}
      </div>
    );
  }

  if (!result && errorMessage) {
    return (
      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 space-y-3" data-testid="v2-error-state">
        <div className="flex items-center gap-2 text-sm font-semibold text-rose-700 dark:text-rose-300">
          <AlertCircle className="h-4 w-4" />
          <span>Analysis could not be completed ({status.replace(/_/g, " ")})</span>
        </div>
        <p className="text-xs text-foreground/90">{errorMessage}</p>
        {onRetry && (
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Retry Analysis
          </Button>
        )}
      </div>
    );
  }

  if (!result) return null;

  const isGeneral = result.analysisMode === "general_audit";
  const visibleTabs = ALL_TABS.filter((t) => !isGeneral || !t.jdOnly);
  const safeTab: DashboardTabKey =
    isGeneral && (activeTab === "job-match" || activeTab === "skills") ? "overview" : activeTab;

  const candidateName = result.canonicalResume.contact.name?.value || "Candidate Resume";
  const targetRole = result.structuredJd?.title?.value || (isGeneral ? "General Resume Audit" : "Target Role");
  const targetCompany = result.structuredJd?.company?.value;

  const overallConfPct = Math.round(result.overallConfidence * 100);

  const handleInspectEvidence = (match: RequirementMatch) => {
    setSelectedMatchId(match.requirementId);
    setActiveTab("skills");
  };

  return (
    <div className="space-y-6" data-testid="ats-dashboard-v2">
      {/* 1. Analysis Header */}
      <header className="rounded-xl border border-border bg-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
              ATS Engine v{result.engineVersion}
            </span>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-muted text-muted-foreground border border-border">
              {isGeneral ? "General Audit Mode" : "JD-Targeted Mode"}
            </span>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-muted/60 text-muted-foreground border border-border">
              {executionSource === "server_authoritative" ? "Server-Authoritative" : "Local Preview"}
            </span>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
              {result.aiIntelligence?.mode === "hybrid_ai_enriched" ? "Hybrid AI-Enriched" : "Deterministic Core"}
            </span>
            <span className="text-[11px] font-mono text-muted-foreground" title={result.confidenceBasis || "Uncalibrated heuristic estimate"}>
              Est. {overallConfPct}% conf. (uncalibrated) · {result.performance.totalDurationMs}ms
              {result.performance.cacheHit ? " · Cached" : ""}
            </span>
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-foreground tracking-tight">
            {candidateName} — {targetRole}
            {targetCompany ? ` @ ${targetCompany}` : ""}
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            {result.structuredJd && <span>Domain: {result.structuredJd.industry}</span>}
            <details className="inline-block">
              <summary className="cursor-pointer hover:text-foreground select-none">Technical Details</summary>
              <span className="ml-2 font-mono text-[11px]">
                ID: {result.analysisId} · Schema v{result.schemaVersion} · Config v{result.scores.atsReadiness.configVersion}
                {result.evidenceGraphSummary
                  ? ` · Evidence Graph: ${result.evidenceGraphSummary.totalNodes} nodes / ${result.evidenceGraphSummary.totalEdges} edges`
                  : ""}
              </span>
            </details>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isGeneral && onAddJd && (
            <Button type="button" size="sm" onClick={onAddJd}>
              <Target className="h-3.5 w-3.5 mr-1.5" /> Add Job Description
            </Button>
          )}
          {onOpenBuilder && (
            <Button type="button" variant="outline" size="sm" onClick={onOpenBuilder}>
              Open Resume Builder
            </Button>
          )}
          {onOpenHistory && (
            <Button type="button" variant="ghost" size="sm" onClick={onOpenHistory}>
              <History className="h-3.5 w-3.5 mr-1.5" /> History
            </Button>
          )}
        </div>
      </header>

      {/* 2. Three Independent Score Cards */}
      <ThreeScoreCards
        result={result}
        onAddJd={onAddJd}
        onSelectTab={(tab) => setActiveTab(tab)}
      />

      {/* 3. Responsive Tab Navigation */}
      <nav aria-label="ATS Analysis Sections" className="border-b border-border overflow-x-auto">
        <div className="flex items-center gap-1 min-w-max pb-px" role="tablist">
          {visibleTabs.map((t) => {
            const isActive = safeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(t.key)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  isActive
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* 4. Active Section Content */}
      <Suspense
        fallback={
          <div className="rounded-xl border border-border bg-card p-8 text-center text-xs text-muted-foreground">
            Loading section...
          </div>
        }
      >
        {safeTab === "overview" && (
          <div className="space-y-5" role="tabpanel">
            {!isGeneral && <MandatoryEligibilityPanel result={result} />}
            <RequirementCoveragePanel result={result} onSelectRequirement={handleInspectEvidence} />
          </div>
        )}

        {safeTab === "job-match" && !isGeneral && (
          <div className="space-y-5" role="tabpanel">
            <MandatoryEligibilityPanel result={result} />
            <RequirementCoveragePanel result={result} onSelectRequirement={handleInspectEvidence} />
          </div>
        )}

        {safeTab === "skills" && !isGeneral && (
          <div role="tabpanel">
            <SkillIntelligencePanel
              result={result}
              selectedMatchId={selectedMatchId}
              onSelectMatch={setSelectedMatchId}
            />
          </div>
        )}

        {safeTab === "experience" && (
          <div role="tabpanel">
            <ExperienceIntelligencePanel result={result} />
          </div>
        )}

        {safeTab === "qualifications" && (
          <div role="tabpanel">
            <QualificationsPanel result={result} />
          </div>
        )}

        {safeTab === "ats-readiness" && (
          <div role="tabpanel">
            <DocumentDiagnosticsPanel result={result} />
          </div>
        )}

        {safeTab === "writing-quality" && (
          <div role="tabpanel">
            <WritingQualityPanel key={result.analysisId} result={result} />
          </div>
        )}

        {safeTab === "recommendations" && (
          <div className="space-y-6" role="tabpanel">
            <RecommendationsAndComparePanel key={result.analysisId} result={result} />
            {result.structuredJd && result.canonicalResume.rawText && (
              <TailoringWorkspaceV2
                key={`tailor_${result.analysisId}`}
                resumeText={result.canonicalResume.rawText}
                jobDescription={result.structuredJd.rawText}
                onOpenBuilderWithText={onOpenBuilder ? () => onOpenBuilder() : undefined}
              />
            )}
          </div>
        )}
      </Suspense>
    </div>
  );
}
