import { useState } from "react";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Navbar } from "@/components/Navbar";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  analyzeCareerIntelligence,
  type CareerIntelligenceReport,
  type CareerPreferences,
  type CareerRoleRecommendation,
  type DomainCategory,
} from "@/lib/ats-engine-v2";
import { CareerIntelligenceWorkspaceV2 } from "@/components/ats-v2/CareerIntelligenceWorkspaceV2";

export default function CareerIntelligenceTool() {
  const [resume, setResume] = useState("");
  const [targetFunction, setTargetFunction] = useState<string>("");
  const [weeklyHours, setWeeklyHours] = useState("6");
  const [selectedOccId, setSelectedOccId] = useState<string | undefined>(undefined);
  const [report, setReport] = useState<CareerIntelligenceReport | null>(null);
  const [saving, setSaving] = useState(false);

  const runAnalysis = (overrideOccId?: string) => {
    if (!resume.trim()) {
      toast.error("Paste your resume text to analyze career paths");
      return;
    }
    const prefs: CareerPreferences = {
      targetFunction: (targetFunction || undefined) as DomainCategory | undefined,
      weeklyLearningHours: Math.max(1, Number(weeklyHours) || 6),
    };
    const res = analyzeCareerIntelligence({
      resumeText: resume,
      preferences: prefs,
      selectedOccupationId: overrideOccId ?? selectedOccId,
    });
    setReport(res);
    toast.success("Career intelligence ready");
  };

  const handleSavePlan = async (role: CareerRoleRecommendation) => {
    if (!report) return;
    setSaving(true);
    try {
      const { data: userData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
      if (!userData?.user) {
        toast.info("Sign in to persist career plans to your account; preview updated.");
        return;
      }
      const { error } = await (supabase as unknown as { from: (t: string) => { insert: (row: unknown) => Promise<{ error: { message: string } | null }> } })
        .from("career_plans")
        .insert({
          user_id: userData.user.id,
          resume_version_id: "local_or_latest",
          selected_occupation_id: role.occupationId,
          selected_career_target: role.title,
          user_preferences: report.candidateProfile.userPreferences,
          supporting_evidence: role.demonstratedCompetencies,
          identified_skill_gaps: role.missingEvidence,
          development_roadmap: report.developmentRoadmap,
          knowledge_version: report.knowledgeVersion,
          model_version: report.engineVersion,
        });
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success(`Saved career plan for ${role.title}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save career plan");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="container py-8 sm:py-10 max-w-6xl space-y-6">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-xl bg-gradient-primary text-primary-foreground flex items-center justify-center shadow-glow">
            <Compass className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Career Intelligence Studio
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              Evidence-grounded career role discovery, transition analysis, and skill development roadmaps.
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-gradient-card p-5 shadow-card space-y-4">
          <div>
            <Label className="text-xs">Your Resume *</Label>
            <Textarea
              value={resume}
              onChange={(e) => setResume(e.target.value)}
              placeholder="Paste your resume (structured or paragraph-style)..."
              className="mt-1 min-h-[160px] font-mono text-xs"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="ci-fn" className="text-xs">Preferred Function (optional)</Label>
              <select
                id="ci-fn"
                value={targetFunction}
                onChange={(e) => setTargetFunction(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-xs"
              >
                <option value="">Any / Based on Resume</option>
                <option value="finance">Finance &amp; Accounting</option>
                <option value="consulting">Consulting &amp; Business Analysis</option>
                <option value="data_science">Data &amp; Analytics</option>
                <option value="technology">Technology &amp; Product</option>
                <option value="marketing">Marketing</option>
                <option value="sales">Sales</option>
                <option value="hr">Human Resources</option>
                <option value="operations">Operations &amp; Supply Chain</option>
                <option value="healthcare">Healthcare</option>
                <option value="legal">Legal</option>
                <option value="design">Design</option>
              </select>
            </div>
            <div>
              <Label htmlFor="ci-hrs" className="text-xs">Weekly Learning Hours (planning estimate)</Label>
              <Input
                id="ci-hrs"
                type="number"
                min={1}
                max={40}
                value={weeklyHours}
                onChange={(e) => setWeeklyHours(e.target.value)}
                className="mt-1"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              onClick={() => runAnalysis()}
              size="lg"
              className="bg-gradient-primary text-primary-foreground hover:opacity-90 shadow-glow h-11 px-7 w-full sm:w-auto"
            >
              <Compass className="h-4 w-4 mr-2" /> Analyze Career Paths
            </Button>
          </div>
        </div>

        {report && (
          <CareerIntelligenceWorkspaceV2
            report={report}
            onSelectTargetRole={(occId) => {
              setSelectedOccId(occId);
              runAnalysis(occId);
            }}
            onSaveCareerPlan={handleSavePlan}
            saving={saving}
          />
        )}
      </div>
    </div>
  );
}
