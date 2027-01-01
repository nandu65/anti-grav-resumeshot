import { useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, ExternalLink, CheckCircle2, AlertTriangle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Navbar } from "@/components/Navbar";
import { ProTool } from "@/components/ProTool";
import { supabase } from "@/integrations/supabase/client";
import {
  groupV2SkillGaps,
  runLocalAtsV2Preview,
  type V2SkillGapGroups,
} from "@/lib/atsService";
import { getFunctionErrorBody } from "@/lib/functionError";
import { useAuth } from "@/hooks/useAuth";
import { getDevice } from "@/lib/device";
import { toast } from "sonner";

const Sample = () => (
  <ul className="divide-y divide-border">
    {[
      { skill: "Media planning", why: "The advert names it twice. Your resume doesn't mention it.", how: "2 to 3 weeks. Start with a free course, then plan a small college event." },
      { skill: "Budgeting", why: "Asked for as a plus. You already build financial models in Excel.", how: "1 to 2 weeks. Add a launch budget to one of your projects." },
      { skill: "Presentations", why: "You have this. Say it more clearly in your internship.", how: "Nothing to learn." },
    ].map((g) => (
      <li key={g.skill} className="py-4 first:pt-0 last:pb-0">
        <h2 className="font-display text-lg font-bold">{g.skill}</h2>
        <p className="mt-1">{g.why}</p>
        <p className="mt-1 text-muted-foreground">{g.how}</p>
      </li>
    ))}
  </ul>
);

export default function SkillGapTool() {
  return (
    <ProTool title="Skill gaps" desc="What the job asks for that your resume doesn't show, and how to learn it." sample={<Sample />} freeTry="skill_gap">
      {(isTry) => <SkillGapAnalysis isTry={isTry} />}
    </ProTool>
  );
}

function SkillGapAnalysis({ isTry }: { isTry: boolean }) {
  const { user } = useAuth();
  const [resume, setResume] = useState("");
  const [jd, setJd] = useState("");
  const [v2Gaps, setV2Gaps] = useState<V2SkillGapGroups | null>(null);
  const [aiResources, setAiResources] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [tryUsed, setTryUsed] = useState(false);

  const analyze = async () => {
    if (!resume.trim() || !jd.trim()) return toast.error("Add resume and job description");
    setLoading(true);
    setAiResources(null);
    try {
      // Deterministic Engine 2.0 gap classification (recognizes synonyms/equivalents & avoids false gaps)
      const v2Res = await runLocalAtsV2Preview({
        userId: "skill-gap-tool",
        resumeText: resume,
        jobDescription: jd,
      });
      // A free try opens only once the server has agreed to it.
      if (!isTry) setV2Gaps(groupV2SkillGaps(v2Res));

      // Learning suggestions are an extra: the analysis above stands without them.
      if (!user) {
        toast.success("Skill gaps ready. Sign in to also get learning suggestions.");
        return;
      }
      const { data, error } = await supabase.functions.invoke("skill-gap", {
        body: { resume, jobDescription: jd, device: await getDevice() },
      });
      if (error || !Array.isArray(data?.gaps)) {
        const { error: reason, code } = await getFunctionErrorBody(error);
        if (code === "free_used") {
          setTryUsed(true);
          toast.error(reason);
          return;
        }
        if (isTry) setV2Gaps(groupV2SkillGaps(v2Res));
        toast.warning(reason ? `Skill gaps ready, without learning suggestions. ${reason}` : "Skill gaps ready. Learning suggestions aren't available right now.");
        return;
      }
      if (isTry) {
        setV2Gaps(groupV2SkillGaps(v2Res));
        if (data.gaps.length) setTryUsed(true);
      }
      setAiResources(data.gaps);
      toast.success("Skill gap analysis ready");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="container py-10 max-w-5xl">
        <div className="flex items-center gap-3 mb-8">
          <div>
            <h1 className="font-display text-[clamp(1.8rem,3.4vw,2.5rem)] font-bold leading-tight">Skill Gap Analysis</h1>
            <p className="text-muted-foreground text-sm mt-1">
              See which skills you already show, which need better evidence, and which are real gaps.
            </p>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-border bg-gradient-card p-6 shadow-card">
            <Label className="text-sm font-semibold">Your resume</Label>
            <Textarea value={resume} onChange={(e) => setResume(e.target.value)}
              placeholder="Paste your resume text..." className="mt-1.5 min-h-[240px] tabular-nums text-xs" />
          </div>
          <div className="rounded-xl border border-border bg-gradient-card p-6 shadow-card">
            <Label className="text-sm font-semibold">Target job description</Label>
            <Textarea value={jd} onChange={(e) => setJd(e.target.value)}
              placeholder="Paste the job description..." className="mt-1.5 min-h-[240px]" />
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-x-5 gap-y-3">
          {isTry && !tryUsed && <p className="text-muted-foreground">This is your 1 free skill gap plan.</p>}
          {tryUsed && <p className="text-muted-foreground">You've used your free try. Save this page if you want to keep it.</p>}
          {tryUsed ? <Button asChild size="lg"><Link to="/pricing">See plans</Link></Button> : <Button onClick={analyze} disabled={loading} size="lg"
            className="bg-gradient-primary text-primary-foreground hover:opacity-90 shadow-glow h-12 px-8">
            {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Analyzing...</> : <>Find skill gaps</>}
          </Button>}
        </div>

        {v2Gaps && (
          <div className="mt-8 space-y-5" data-testid="v2-skill-gap-results">
            {/* Confirmed & Equivalent Skills (never flagged for redundant training) */}
            {(v2Gaps.confirmedExisting.length > 0 || v2Gaps.equivalentSkills.length > 0 || v2Gaps.contextuallySupported.length > 0) && (
              <div className="rounded-xl border border-primary/30 bg-card p-5 space-y-3">
                <h2 className="font-display font-semibold text-sm flex items-center gap-2 text-primary">
                  <CheckCircle2 className="h-4 w-4" /> Confirmed & Equivalent Competencies (No Training Needed)
                </h2>
                <div className="flex flex-wrap gap-2">
                  {[...v2Gaps.confirmedExisting, ...v2Gaps.equivalentSkills, ...v2Gaps.contextuallySupported].map((m) => (
                    <span key={m.requirementId} className="text-xs px-2.5 py-1 rounded-full border border-primary/30 bg-primary/10 text-foreground">
                      {m.requirement.originalText} <span className="text-xs text-muted-foreground">({m.classification.replace(/_/g, " ")})</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="grid md:grid-cols-2 gap-4">
              {v2Gaps.unconfirmedMandatory.length > 0 && (
                <div className="rounded-xl border border-destructive/30 bg-card p-5 space-y-2">
                  <h3 className="font-display font-semibold text-sm text-destructive flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4" /> Unconfirmed Mandatory Qualifications
                  </h3>
                  <ul className="space-y-1.5 text-xs">
                    {v2Gaps.unconfirmedMandatory.map((m) => (
                      <li key={m.requirementId} className="rounded-lg border border-border p-2.5">
                        <div className="font-medium text-foreground">{m.requirement.originalText}</div>
                        <div className="text-muted-foreground mt-0.5">{m.explanation}</div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {(v2Gaps.partiallySupported.length > 0 || v2Gaps.mentionedWithoutEvidence.length > 0 || v2Gaps.transferable.length > 0) && (
                <div className="rounded-xl border border-warning/30 bg-card p-5 space-y-2">
                  <h3 className="font-display font-semibold text-sm text-warning flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4" /> Partially Evidenced / Transferable
                  </h3>
                  <ul className="space-y-1.5 text-xs">
                    {[...v2Gaps.partiallySupported, ...v2Gaps.mentionedWithoutEvidence, ...v2Gaps.transferable].map((m) => (
                      <li key={m.requirementId} className="rounded-lg border border-border p-2.5">
                        <div className="font-medium text-foreground">{m.requirement.originalText}</div>
                        <div className="text-muted-foreground mt-0.5">{m.explanation}</div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {v2Gaps.missingEvidence.length > 0 && (
              <div className="rounded-xl border border-border bg-card p-5 space-y-2">
                <h3 className="font-display font-semibold text-sm text-foreground">
                  Preferred Skill-Development Opportunities ({v2Gaps.missingEvidence.length})
                </h3>
                <p className="text-xs text-muted-foreground">
                  Absence from your resume does not mean you lack these skills — add supporting experience if you already possess them.
                </p>
                <div className="grid sm:grid-cols-2 gap-2.5 pt-1">
                  {v2Gaps.missingEvidence.map((m) => (
                    <div key={m.requirementId} className="rounded-lg border border-border p-3 text-xs">
                      <div className="font-medium text-foreground">{m.requirement.originalText}</div>
                      <div className="text-muted-foreground mt-0.5">{m.explanation}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {aiResources && aiResources.length > 0 && (
          <div className="mt-8 grid md:grid-cols-2 gap-4">
            {aiResources.map((g: any, i: number) => (
              <div key={i} className="rounded-xl border border-border bg-card p-5 shadow-card">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-semibold">{g.skill}</h3>
                  {g.priority && <span className="text-xs font-semibold text-primary bg-primary/10 rounded-full px-2 py-0.5">{g.priority}</span>}
                </div>
                {g.why && <p className="text-xs text-muted-foreground mt-2">{g.why}</p>}
                {g.resources?.length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {g.resources.map((r: any, j: number) => (
                      <li key={j} className="text-sm">
                        {r.url ? (
                          <a href={r.url} target="_blank" rel="noreferrer" className="text-primary hover:underline inline-flex items-center gap-1">
                            {r.name} <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : <span>{r.name}</span>}
                        {r.provider && <span className="text-muted-foreground"> · {r.provider}</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
