import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Compass,
  Briefcase,
  GitBranch,
  Map,
  AlertTriangle,
  CheckCircle2,
  BookmarkCheck,
  Columns,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type {
  CareerIntelligenceReport,
  CareerPathTier,
  CareerRoleRecommendation,
} from "@/lib/ats-engine-v2/career/careerIntelligenceEngine";

interface CareerIntelligenceWorkspaceV2Props {
  report: CareerIntelligenceReport;
  onSelectTargetRole?: (occupationId: string) => void;
  onSaveCareerPlan?: (role: CareerRoleRecommendation) => void;
  saving?: boolean;
}

type CareerTab = "roles" | "compare" | "transitions" | "roadmap" | "profile";

const TIER_META: Record<CareerPathTier, { label: string; className: string }> = {
  directly_aligned: { label: "Directly Aligned", className: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" },
  adjacent: { label: "Adjacent Role", className: "bg-sky-500/15 text-sky-400 border-sky-500/30" },
  transferable_skill: { label: "Transferable Skill", className: "bg-indigo-500/15 text-indigo-400 border-indigo-500/30" },
  requires_additional_preparation: { label: "Requires Preparation / Qualification", className: "bg-amber-500/15 text-amber-400 border-amber-500/30" },
  longer_term_aspirational: { label: "Longer-Term Aspirational", className: "bg-muted text-muted-foreground border-border" },
};

export function CareerIntelligenceWorkspaceV2({
  report,
  onSelectTargetRole,
  onSaveCareerPlan,
  saving,
}: CareerIntelligenceWorkspaceV2Props) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<CareerTab>("roles");
  const [compareIds, setCompareIds] = useState<string[]>(
    report.recommendations.slice(0, 2).map((r) => r.occupationId)
  );

  const selectedRole =
    report.recommendations.find((r) => r.title === report.selectedTargetRole) ||
    report.recommendations[0];

  const comparedRoles = report.recommendations.filter((r) => compareIds.includes(r.occupationId));

  const toggleCompare = (occId: string) => {
    setCompareIds((prev) =>
      prev.includes(occId)
        ? prev.filter((id) => id !== occId)
        : prev.length >= 3
        ? [...prev.slice(1), occId]
        : [...prev, occId]
    );
  };

  return (
    <div className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-4" data-testid="career-intelligence-v2">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-foreground flex items-center gap-2">
            <Compass className="h-4 w-4 text-primary" /> Career Intelligence &amp; Role Discovery
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {report.disclaimer}
          </p>
        </div>
        {selectedRole && onSaveCareerPlan && (
          <Button
            type="button"
            size="sm"
            onClick={() => onSaveCareerPlan(selectedRole)}
            disabled={saving}
            className="w-full sm:w-auto"
          >
            <BookmarkCheck className="h-3.5 w-3.5 mr-1.5" />
            {saving ? "Saving..." : `Save Target: ${selectedRole.title}`}
          </Button>
        )}
      </div>

      {report.insufficientEvidenceNotice && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          <span>{report.insufficientEvidenceNotice}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-border pb-2" role="tablist">
        {[
          { id: "roles", label: `Suggested Roles (${report.recommendations.length})`, icon: Briefcase },
          { id: "compare", label: `Role Comparison (${comparedRoles.length})`, icon: Columns },
          { id: "transitions", label: "Transitions", icon: GitBranch },
          { id: "roadmap", label: "Development Roadmap", icon: Map },
          { id: "profile", label: "Career Profile", icon: CheckCircle2 },
        ].map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(t.id as CareerTab)}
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

      {/* Roles Tab */}
      {activeTab === "roles" && (
        <div className="space-y-3">
          {report.recommendations.map((role) => {
            const tier = TIER_META[role.pathTier];
            const isTarget = selectedRole?.occupationId === role.occupationId;
            return (
              <div
                key={role.occupationId}
                className={`rounded-lg border p-3.5 space-y-2.5 text-xs ${
                  isTarget ? "border-primary bg-primary/5" : "border-border bg-background/60"
                }`}
                data-testid={`career-role-${role.occupationId}`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-foreground">{role.title}</span>
                    <Badge variant="outline" className={`text-[10px] ${tier.className}`}>{tier.label}</Badge>
                    <Badge variant="outline" className="text-[10px]">
                      Evidence coverage: {Math.round(role.evidenceCoverageRatio * 100)}%
                    </Badge>
                    {role.isRegulated && (
                      <Badge variant="outline" className="text-[10px] border-amber-500/40 text-amber-300">
                        Regulated
                      </Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant={compareIds.includes(role.occupationId) ? "secondary" : "outline"}
                      className="h-7 px-2.5 text-[11px]"
                      onClick={() => toggleCompare(role.occupationId)}
                    >
                      {compareIds.includes(role.occupationId) ? "Comparing" : "Compare"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={isTarget ? "default" : "outline"}
                      className="h-7 px-2.5 text-[11px]"
                      onClick={() => {
                        onSelectTargetRole?.(role.occupationId);
                        setActiveTab("roadmap");
                      }}
                    >
                      View Roadmap <ArrowRight className="h-3 w-3 ml-1" />
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                  <div>
                    <span className="font-medium text-foreground">Demonstrated: </span>
                    <span className="text-muted-foreground">
                      {role.demonstratedCompetencies.join(", ") || "None directly evidenced"}
                    </span>
                  </div>
                  <div>
                    <span className="font-medium text-foreground">Transferable: </span>
                    <span className="text-muted-foreground">
                      {role.transferableCompetencies.map((t) => `${t.candidateSkill} -> ${t.targetCompetency}`).join("; ") || "None identified"}
                    </span>
                  </div>
                  <div>
                    <span className="font-medium text-foreground">Missing Evidence: </span>
                    <span className="text-muted-foreground">
                      {role.missingEvidence.join(", ") || "None"}
                    </span>
                  </div>
                </div>

                {role.limitations.length > 0 && (
                  <div className="rounded bg-muted/40 p-2 text-[11px] text-muted-foreground">
                    {role.limitations.join(" ")}
                  </div>
                )}

                {/* Cross-tool actions */}
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={() => navigate("/tools/cover-letter")}>
                    Cover Letter Studio
                  </Button>
                  <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={() => navigate("/tools/company-brief")}>
                    Company Intelligence
                  </Button>
                  <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={() => navigate("/tools/resume-builder")}>
                    Resume Builder
                  </Button>
                  <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={() => navigate("/tools/skill-gap")}>
                    Skill Gap Tool
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Comparison Tab */}
      {activeTab === "compare" && (
        <div className="overflow-x-auto text-xs">
          {comparedRoles.length === 0 ? (
            <p className="text-muted-foreground">Select up to 3 roles to compare side by side.</p>
          ) : (
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border">
                  <th className="py-2 pr-3 font-medium text-muted-foreground">Dimension</th>
                  {comparedRoles.map((r) => (
                    <th key={r.occupationId} className="py-2 px-3 font-semibold text-foreground">{r.title}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                <tr>
                  <td className="py-2 pr-3 font-medium">Path Tier</td>
                  {comparedRoles.map((r) => <td key={r.occupationId} className="py-2 px-3">{TIER_META[r.pathTier].label}</td>)}
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-medium">Demonstrated</td>
                  {comparedRoles.map((r) => <td key={r.occupationId} className="py-2 px-3 text-muted-foreground">{r.demonstratedCompetencies.join(", ") || "—"}</td>)}
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-medium">Missing Evidence</td>
                  {comparedRoles.map((r) => <td key={r.occupationId} className="py-2 px-3 text-muted-foreground">{r.missingEvidence.join(", ") || "None"}</td>)}
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-medium">Mandatory Qualifications</td>
                  {comparedRoles.map((r) => <td key={r.occupationId} className="py-2 px-3 text-muted-foreground">{r.missingMandatoryQualifications.join(", ") || "Met / None"}</td>)}
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-medium">Market Salary Data</td>
                  {comparedRoles.map((r) => <td key={r.occupationId} className="py-2 px-3 text-muted-foreground italic">Unavailable (unverified data omitted)</td>)}
                </tr>
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Transitions Tab */}
      {activeTab === "transitions" && (
        <div className="space-y-3 text-xs">
          {report.transitionAnalyses.length === 0 ? (
            <p className="text-muted-foreground">No adjacent career transitions identified beyond directly aligned roles.</p>
          ) : (
            report.transitionAnalyses.map((tr, i) => (
              <div key={i} className="rounded-lg border border-border p-3.5 space-y-2">
                <div className="font-semibold text-foreground">{tr.fromDomain} → {tr.toRole}</div>
                <div><strong>Transferable Evidence:</strong> {tr.transferableEvidence.join("; ") || "None"}</div>
                <div><strong>Missing Domain Experience:</strong> {tr.missingDomainExperience.join(", ") || "None"}</div>
                <div><strong>Intermediate Bridge Roles:</strong> {tr.intermediateRoles.join(", ") || "Direct preparation"}</div>
                <div className="text-[11px] text-muted-foreground">{tr.disclaimer}</div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Roadmap Tab */}
      {activeTab === "roadmap" && (
        <div className="space-y-3 text-xs">
          <div className="text-muted-foreground">
            Target Role: <strong className="text-foreground">{report.selectedTargetRole}</strong>
          </div>
          {report.developmentRoadmap.length === 0 ? (
            <p className="text-muted-foreground">All core occupational competencies for this role are already evidenced.</p>
          ) : (
            report.developmentRoadmap.map((m, i) => (
              <div key={i} className="rounded-lg border border-border p-3 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">{m.targetCompetency}</span>
                  <Badge variant="outline" className="text-[10px]">{m.horizon.replace("_", " ")} • {m.planningTimeEstimate}</Badge>
                </div>
                <div className="text-muted-foreground">{m.learningObjective}</div>
                <div><strong>Project:</strong> {m.practicalProjectIdea}</div>
                <div><strong>Evidence Action:</strong> {m.evidenceBuildingActivity}</div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Career Profile Tab */}
      {activeTab === "profile" && (
        <div className="space-y-3 text-xs">
          <div className="rounded-lg border border-border bg-muted/30 p-2.5 text-[11px] text-muted-foreground">
            {report.candidateProfile.separationNotice}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-lg border border-border p-3 space-y-1">
              <div className="font-medium text-foreground">Verified Technical &amp; Business Skills</div>
              <div className="text-muted-foreground">
                {[...report.candidateProfile.technicalSkills, ...report.candidateProfile.businessSkills].join(", ") || "None extracted"}
              </div>
            </div>
            <div className="rounded-lg border border-border p-3 space-y-1">
              <div className="font-medium text-foreground">Education &amp; Qualifications</div>
              <div className="text-muted-foreground">
                {[...report.candidateProfile.education, ...report.candidateProfile.professionalQualifications].join("; ") || "None extracted"}
              </div>
            </div>
            <div className="rounded-lg border border-border p-3 space-y-1">
              <div className="font-medium text-foreground">User-Provided Preferences</div>
              <div className="text-muted-foreground">
                Function: {report.candidateProfile.userPreferences.targetFunction || "Any"} •
                Learning: {report.candidateProfile.userPreferences.weeklyLearningHours || 6} hrs/wk
              </div>
            </div>
            <div className="rounded-lg border border-border p-3 space-y-1">
              <div className="font-medium text-foreground">Unknown Information</div>
              <div className="text-muted-foreground">
                {report.candidateProfile.unknownInformation.join(" ") || "Core profile sections populated."}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
