import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { Check, ChevronDown, Code2, Download, ExternalLink, Eye, FileText, Loader2, Lock, Plus, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Navbar } from "@/components/Navbar";
import { DiffView } from "@/components/DiffView";
import { ResumePaper } from "@/components/ResumePaper";
import { ShareScoreDialog } from "@/components/ShareScoreDialog";
import { supabase } from "@/integrations/supabase/client";
import { downloadCoverLetterPdf } from "@/lib/pdfExport";
import { downloadResumePdfFromData, printResumeVectorPdf, downloadResumeDocxFromData, downloadResumeTxtFromData, downloadResumeMarkdownFromData, type ResumeData, type TemplateId } from "@/lib/resumeTemplates";
import { useFeatureFlag } from "@/lib/featureFlags";
import { invokeAtsScoreV2 } from "@/components/ats-v2/apiClient";
import type { AnalysisStatus } from "@/components/ats-v2/types";
import { AtsEngineV2ResultSchema, type AtsEngineV2Result } from "@/lib/ats-engine-v2";
import { toast } from "sonner";
import { openTailoredResumeInBuilder } from "@/lib/builder/openTailoredResume";
import { buildTailoredResume, hasResumeContent } from "@/lib/tailoredResume";
import { getFunctionErrorMessage } from "@/lib/functionError";
import { readCompanyBrief } from "@/lib/companyBrief";
import { hasPro, usePlan } from "@/hooks/usePlan";
import { useResumeDownload } from "@/hooks/useResumeDownload";
import type { ResumeFormat } from "@/lib/resumeAccess";
import { spendFreeTry, useFreeTries } from "@/lib/freeTries";
import { getDevice } from "@/lib/device";

const AtsResultsDashboardV2 = lazy(() =>
  import("@/components/ats-v2/AtsResultsDashboardV2").then((m) => ({ default: m.AtsResultsDashboardV2 }))
);

interface KeywordDensity { keyword: string; jd_count: number; resume_count: number; importance: "high" | "medium" | "low"; }
interface SkillGap { skill: string; priority: "critical" | "important" | "nice-to-have"; why: string; time_to_learn?: string; resources: { name: string; type: string; provider: string; cost?: string }[]; }
interface ScoreCategory { key: string; label: string; score: number; max: number; detail: string; }
interface Optimization {
  id: string;
  title: string | null;
  company: string | null;
  role: string | null;
  rewrite_level: string | null;
  ats_score: number | null;
  previous_ats_score: number | null;
  recruiter_score: number | null;
  score_breakdown: ScoreCategory[] | null;
  recommendations: string[] | null;
  missing_keywords: string[] | null;
  keyword_density: KeywordDensity[] | null;
  professional_summary: string | null;
  improved_bullets: { original: string; improved: string }[] | null;
  skills_to_add: string[] | null;
  cover_letter: string | null;
  company_brief: unknown;
  skill_gaps: SkillGap[] | null;
  resume_text: string | null;
  job_description: string | null;
  engine_version?: string | null;
  scoring_config_version?: string | null;
  v2_scores?: Record<string, unknown> | null;
  v2_result?: unknown;
  created_at: string;
}

const EXPORT_TEMPLATE: TemplateId = "modern";

export default function Results() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [opt, setOpt] = useState<Optimization | null>(null);
  const plan = usePlan();
  /** Someone who bought a single resume also sees the full check. */
  const [hasPass, setHasPass] = useState(false);
  const gate = useResumeDownload(`/results/${id}`);
  const [loading, setLoading] = useState(true);
  const [diffMode, setDiffMode] = useState(true);
  const [coverLoading, setCoverLoading] = useState(false);
  const [briefLoading, setBriefLoading] = useState(false);
  const [gapsLoading, setGapsLoading] = useState(false);
  const [briefUrl, setBriefUrl] = useState("");
  const [isExporting, setIsExporting] = useState(false);
  const v2Enabled = useFeatureFlag("ats_engine_v2");
  const [showV2, setShowV2] = useState(false);
  const [tab, setTab] = useState("resume");
  const tabsRef = useRef<HTMLDivElement>(null);
  /** Skills the job asks for that the user says they have. */
  const [confirmed, setConfirmed] = useState<string[]>([]);
  const [v2Status, setV2Status] = useState<AnalysisStatus>("idle");
  const [v2Result, setV2Result] = useState<AtsEngineV2Result | null>(null);
  const [v2Error, setV2Error] = useState<string | null>(null);

  const runV2Audit = async () => {
    if (!opt?.resume_text) return;
    setShowV2(true);
    setV2Status("analyzing");
    setV2Error(null);
    const res = await invokeAtsScoreV2({
      resumeText: opt.resume_text,
      jobDescription: opt.job_description || undefined,
      onProgress: (st) => setV2Status(st),
    });
    setV2Status(res.status);
    setV2Result(res.result);
    setV2Error(res.errorMessage);
  };

  const load = () => {
    if (!id) return;
    supabase.from("optimizations").select("*").eq("id", id).maybeSingle()
      .then(({ data, error }) => {
        if (error) toast.error(error.message);
        const row = data as any;
        setOpt(row);
        // Rehydrate stored immutable V2 snapshot without re-running analysis or consuming credits
        if (row?.engine_version === "2.0.0" && row?.v2_result) {
          const parsed = AtsEngineV2ResultSchema.safeParse(row.v2_result);
          if (parsed.success) {
            setV2Result(parsed.data);
            setV2Status(parsed.data.documentDiagnostics.status === "unreadable" ? "unreadable_document" : "success");
            setShowV2(true);
          }
        }
        setLoading(false);
      });
  };

  useEffect(load, [id]);

  useEffect(() => {
    if (plan !== "free") return;
    let current = true;
    void supabase.rpc("has_resume_pass").then(({ data }) => { if (current) setHasPass(data === true); });
    return () => { current = false; };
  }, [plan, gate.busy]);

  const { tries, setTries } = useFreeTries(plan !== null && !hasPro(plan));
  const [opening, setOpening] = useState(false);
  /** AI rewrites come with Pro, and once for free, on screen and in every download. */
  const withRewrites = hasPro(plan) || (tries !== null && tries.rewrite === id);
  /** The resume on screen, plus the skills they confirmed. */
  const shown = useMemo<ResumeData | null>(() => {
    if (!opt) return null;
    try {
      const data = buildTailoredResume(withRewrites ? opt : withoutRewrites(opt));
      return hasResumeContent(data) ? withSkills(data, confirmed) : null;
    } catch {
      return null;
    }
  }, [opt, withRewrites, confirmed]);
  const matchedWords = useMemo(
    () => [...(opt?.keyword_density ?? []).filter((k) => k.resume_count > 0).map((k) => k.keyword), ...confirmed],
    [opt, confirmed],
  );

  const generateCoverLetter = async () => {
    if (!id) return;
    setCoverLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-cover-letter", { body: { optimizationId: id, saveToOptimization: true } });
      if (error) { toast.error(await getFunctionErrorMessage(error)); return; }
      if (data?.error) { toast.error(data.error); return; }
      toast.success("Cover letter ready!");
      load();
    } finally { setCoverLoading(false); }
  };

  const generateBrief = async () => {
    if (!id) return;
    setBriefLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("company-brief", {
        body: { optimizationId: id, url: briefUrl || undefined, company: opt?.company, role: opt?.role },
      });
      if (error) { toast.error(await getFunctionErrorMessage(error)); return; }
      if (data?.error) { toast.error(data.error); return; }
      toast.success("Company brief ready!");
      load();
    } finally { setBriefLoading(false); }
  };

  const openRewrites = async () => {
    if (!id) return;
    setOpening(true);
    try {
      const refused = await spendFreeTry("rewrite", id);
      if (refused) { toast.error(refused); return; }
      setTries((t) => t && { ...t, rewrite: id });
      setTab("resume");
      toast.success("Your new wording is open, on the page and in your download.");
    } catch {
      toast.error("We couldn't open your free try. Please try again.");
    } finally { setOpening(false); }
  };

  const generateGaps = async () => {
    if (!id) return;
    setGapsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("skill-gap", { body: { optimizationId: id, device: await getDevice() } });
      if (error) { toast.error(await getFunctionErrorMessage(error)); return; }
      if (data?.error) { toast.error(data.error); return; }
      if (data?.gaps?.length) setTries((t) => t && { ...t, skill_gap: true });
      toast.success("Skill gap analysis ready!");
      load();
    } finally { setGapsLoading(false); }
  };

  if (loading || !plan) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  if (!opt) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container py-20 text-center">
          <p className="text-muted-foreground">Result not found.</p>
          <Button asChild className="mt-4"><Link to="/dashboard">Back to dashboard</Link></Button>
        </div>
      </div>
    );
  }

  const score = opt.ats_score ?? 0;
  const prevScore = opt.previous_ats_score;
  const delta = prevScore != null ? score - prevScore : null;
  const recruiter = opt.recruiter_score ?? 0;
  const breakdown = opt.score_breakdown ?? [];
  const recs = opt.recommendations ?? [];

  // Plan-based feature gates
  const isFree = plan === "free" && !hasPass;
  const isBasic = !hasPro(plan) && !isFree;
  const proOnly = hasPro(plan);
  /** Their one free rewrite is unused, and this result has something to show. */
  const canTryRewrite = !withRewrites && tries?.rewrite === null && Boolean(opt.improved_bullets?.length || opt.professional_summary?.trim());
  const canTryGaps = !proOnly && tries?.skill_gap === false;
  const visibleMissingKeywords = isFree ? (opt.missing_keywords ?? []).slice(0, 2) : (opt.missing_keywords ?? []);
  const hiddenMissingCount = isFree ? Math.max(0, (opt.missing_keywords?.length ?? 0) - 2) : 0;

  const UpgradeOverlay = ({ label = "Upgrade to unlock", to = "/pricing" }: { label?: string; to?: string }) => (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-background/70 backdrop-blur-sm rounded-xl">
      <div className="h-12 w-12 rounded-full bg-background border border-border flex items-center justify-center mb-3 shadow-md">
        <Lock className="h-5 w-5 text-muted-foreground" />
      </div>
      <div className="text-sm font-semibold mb-2">{canTryRewrite ? "Your first one is free" : label}</div>
      {canTryRewrite ? (
        <Button size="sm" onClick={openRewrites} disabled={opening}>
          {opening && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />} Show my new wording
        </Button>
      ) : (
        <Button size="sm" onClick={() => navigate(to)} className="bg-gradient-primary text-primary-foreground hover:opacity-90">
          Upgrade plan
        </Button>
      )}
    </div>
  );

  // Inline upgrade strip shown beneath a partially-blurred preview (Basic users)
  const TeaserCTA = ({ hiddenLabel, target = "Pro" }: { hiddenLabel: string; target?: string }) => (
    <div className="mt-4 rounded-xl border border-primary/40 bg-gradient-card p-4 flex flex-col sm:flex-row items-start sm:items-center gap-3 justify-between">
      <div className="flex items-center gap-3">
        <div>
          <div className="text-sm font-semibold">{hiddenLabel}</div>
          <div className="text-xs text-muted-foreground">{canTryRewrite ? "You can open the new wording for one result free." : `Upgrade to ${target} to unlock the full output.`}</div>
        </div>
      </div>
      <Button size="sm" disabled={opening} onClick={canTryRewrite ? openRewrites : () => navigate("/pricing")} className="bg-gradient-primary text-primary-foreground hover:opacity-90 shadow-glow shrink-0">
        {canTryRewrite ? "Show my new wording" : `Upgrade to ${target}`}
      </Button>
    </div>
  );

  const download = (format: ResumeFormat, make: (data: ResumeData) => unknown) => {
    const data = buildExport(opt);
    if (!data) return;
    if (!data.name?.trim()) {
      toast.error("We couldn't find your name in this resume. Press Edit resume and add it first.");
      return;
    }
    void gate.download(data.name, format, () => make(data));
  };

  const downloadPdf = async (data: ResumeData) => {
    setIsExporting(true);
    try {
      const result = await downloadResumePdfFromData(data, EXPORT_TEMPLATE);
      if (result === "print") toast.info('Choose "Save as PDF" in the print window.');
    } catch (e) {
      console.error(e);
      toast.error("The PDF couldn't be made. Please try again.");
    } finally {
      setIsExporting(false);
    }
  };

  const brief = readCompanyBrief(opt.company_brief);
  const skillGaps = Array.isArray(opt.skill_gaps) ? opt.skill_gaps.filter((g) => g?.skill) : [];

  // Returns null, after telling the user why, when an export would be nearly empty.
  const buildExport = (o: Optimization): ResumeData | null => {
    const data = buildTailoredResume(withRewrites ? o : withoutRewrites(o));
    if (hasResumeContent(data)) return withSkills(data, confirmed);
    toast.error("We couldn't find sections like Experience or Education in this resume. Upload it in the Resume Builder to export it.");
    return null;
  };

  const openInBuilder = () => {
    const data = buildExport(opt);
    if (!data) return;
    openTailoredResumeInBuilder(data, opt.job_description, EXPORT_TEMPLATE);
    navigate("/tools/builder");
  };

  const verdict = score >= 80 ? "A strong match" : score >= 65 ? "A good match" : score >= 45 ? "A fair start" : "A long way off";
  const change = delta == null || delta === 0 ? "" : delta > 0 ? `, up ${delta} from last time` : `, down ${-delta} from last time`;

  const openTab = (value: string) => {
    setTab(value);
    requestAnimationFrame(() => tabsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const trackApplication = () => {
    try {
                localStorage.setItem("app:prefill", JSON.stringify({
                  company_name: opt.company || "",
                  job_title: opt.role || opt.title || "",
                  job_description: (opt as any).job_description || "",
                  optimization_id: opt.id,
                  ats_score: score,
                  recruiter_score: recruiter || null,
                  status: "applied",
                }));
              } catch {}
              navigate("/applications?new=1");
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      {gate.dialog}

      <div className="grid lg:min-h-[calc(100vh-4rem)] lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section aria-label="Your resume" className="order-2 px-4 py-6 lg:order-1 lg:px-8">
          <div className="mx-auto max-w-[760px]">
            <div className="mb-4 flex items-center justify-between gap-4">
              <p className="text-[15px]"><mark className="bg-mark px-1.5 py-0.5 text-mark-foreground">Highlighted</mark> words match the job</p>
              <button type="button" onClick={openInBuilder} className="min-h-9 shrink-0 font-semibold hover:underline">Edit resume</button>
            </div>
            <ResumePaper resume={shown} plainText={opt.resume_text} words={matchedWords} className="text-[13px] shadow-elegant sm:text-[15px] lg:min-h-[960px]" />
          </div>
        </section>

        <aside className="order-1 border-border bg-card px-4 py-7 lg:order-2 lg:border-l lg:px-9">
          <div className="lg:sticky lg:top-24">
            <h1 className="font-sans text-base font-normal tracking-normal text-muted-foreground">
              {[opt.company || opt.title, opt.role].filter(Boolean).join(", ") || "Your tailored resume"}
            </h1>
            <div className="mt-2 flex items-end gap-4">
              <div className="font-display text-[6rem] font-bold leading-[.8] tracking-[-.05em]">{score}</div>
              <div>
                <div className="font-display text-xl font-bold">{verdict}</div>
                <div className="text-muted-foreground">out of 100{change}</div>
              </div>
            </div>

            {(breakdown.length > 0 || recruiter > 0) && (
              <div className="mt-8">
                {!isFree && breakdown.map((c) => <ScoreRow key={c.key} label={ROW_LABELS[c.key] ?? c.label} detail={c.detail} score={c.score} max={c.max} />)}
                {recruiter > 0 && <ScoreRow label="Recruiter view" detail="Clear wording, action verbs and results with numbers." score={recruiter} max={100} />}
                {isFree && breakdown.length > 0 && (
                  <p className="mt-3 text-sm text-muted-foreground">See what makes up your score from ₹49. <Link to="/pricing" className="font-semibold text-leaf underline">See plans</Link></p>
                )}
              </div>
            )}

            <h2 className="mt-9 font-display text-2xl font-bold">Do these next</h2>
            <div className="divide-y divide-border">
              <div className="py-5">
                <h3 className="font-sans text-[17px] font-semibold tracking-normal">Have you used any of these?</h3>
                {visibleMissingKeywords.length > 0 ? (
                  <>
                    <p className="mt-0.5 text-muted-foreground">The job asks for them. Tap only what's true, and we'll add it to your skills.</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {visibleMissingKeywords.map((k) => {
                        const on = confirmed.includes(k);
                        return (
                          <button key={k} type="button" aria-pressed={on} onClick={() => setConfirmed((list) => (on ? list.filter((x) => x !== k) : [...list, k]))}
                            className={`flex min-h-10 items-center gap-1.5 rounded-[8px] border px-3 text-[15px] font-medium transition-colors ${on ? "border-mark bg-mark text-mark-foreground" : "border-input bg-card hover:border-primary"}`}>
                            {on ? <Check className="h-4 w-4" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />} {k}
                          </button>
                        );
                      })}
                    </div>
                    {confirmed.length > 0 && <p className="mt-3 text-sm text-muted-foreground">Added to the page here, your download and the builder. Your score updates on the next check.</p>}
                    {hiddenMissingCount > 0 && <p className="mt-3 text-sm text-muted-foreground">{hiddenMissingCount} more from ₹49. <Link to="/pricing" className="font-semibold text-leaf underline">See plans</Link></p>}
                  </>
                ) : (
                  <p className="mt-0.5 text-muted-foreground">Nothing important is missing from your resume.</p>
                )}
              </div>
              {recs.slice(0, 3).map((r, i) => <p key={i} className="py-4 leading-relaxed">{r}</p>)}
              {recs.length > 3 && (
                <details className="group py-4">
                  <summary className="flex w-fit cursor-pointer list-none items-center gap-1 font-semibold text-leaf [&::-webkit-details-marker]:hidden">{recs.length - 3} more <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
                  {recs.slice(3).map((r, i) => <p key={i} className="mt-3 leading-relaxed">{r}</p>)}
                </details>
              )}
              <NextStep title="Check the new wording" text="See each line before and after" action="Review" onClick={() => openTab("resume")} />
              <NextStep title={opt.cover_letter ? "Your cover letter is ready" : "Write a cover letter"} text="Uses only what's in your resume" action={opt.cover_letter ? "Read it" : "Write it"} onClick={() => openTab("cover")} />
              <NextStep title="Keep track of this job" text="Save it to your applications" action="Save" onClick={trackApplication} />
            </div>

            <div className="mt-4 grid gap-2.5">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="lg" disabled={gate.busy} className="h-14 w-full text-[17px]">
                      {isExporting ? <><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Making your PDF</> : <><Download className="mr-2 h-5 w-5" /> Download resume</>}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-64">
                  <DropdownMenuItem
                    disabled={isExporting}
                    onClick={() => download("pdf", downloadPdf)}
                    className="font-semibold text-primary focus:text-primary cursor-pointer"
                  >
                    <Download className="h-4 w-4 mr-2 text-primary" /> PDF
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => download("pdf", (data) => printResumeVectorPdf(data, EXPORT_TEMPLATE))}
                    className="cursor-pointer"
                  >
                    <Printer className="h-4 w-4 mr-2 text-muted-foreground" /> Print
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => download("docx", (data) => downloadResumeDocxFromData(data, EXPORT_TEMPLATE))} className="cursor-pointer"><FileText className="h-4 w-4 mr-2" /> Word{plan === "free" && <span className="ml-auto text-xs text-muted-foreground">With Max</span>}</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => download("txt", downloadResumeTxtFromData)} className="cursor-pointer"><FileText className="h-4 w-4 mr-2" /> Plain text</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => download("md", downloadResumeMarkdownFromData)} className="cursor-pointer"><Code2 className="h-4 w-4 mr-2" /> Markdown</DropdownMenuItem>
                </DropdownMenuContent>
                </DropdownMenu>
              {canTryRewrite ? (
                <div className="rounded-lg border border-primary p-4">
                  <p className="font-semibold">See your resume reworded for this job</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">You get this free for 1 result. It changes your lines here and in the download.</p>
                  <Button onClick={openRewrites} disabled={opening} variant="outline" className="mt-3 w-full">
                    {opening && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Show my new wording
                  </Button>
                </div>
              ) : !withRewrites && (opt.improved_bullets?.length ?? 0) > 0 && (
                <p className="text-sm text-muted-foreground">This downloads your own wording. The {opt.improved_bullets!.length} reworded line{opt.improved_bullets!.length === 1 ? "" : "s"} come with <Link to="/pricing" className="font-semibold text-leaf underline">Pro</Link>.</p>
              )}
              <ShareScoreDialog
                score={score}
                previousScore={prevScore}
                recruiterScore={recruiter || null}
                optimizationId={opt.id}
                company={opt.company}
                role={opt.role}
                title={opt.title}
              />
              {(v2Enabled || opt.engine_version === "2.0.0") && (
                <Button size="lg" variant="outline" onClick={() => (v2Result ? setShowV2((v) => !v) : void runV2Audit())}>
                  {showV2 ? "Hide the detailed report" : "Detailed report"}
                </Button>
              )}
            </div>
            <p className="mt-4 text-sm text-muted-foreground">Checked {new Date(opt.created_at).toLocaleString()}{opt.rewrite_level ? `, ${REWRITE_LABELS[opt.rewrite_level] ?? opt.rewrite_level} rewording` : ""}</p>
          </div>
        </aside>
      </div>

        {showV2 && (
          <div className="container max-w-[1240px] pt-8">
            <Suspense fallback={<div className="p-8 text-center text-xs text-muted-foreground">Loading ATS Engine 2.0 Dashboard...</div>}>
              <AtsResultsDashboardV2
                result={v2Result}
                status={v2Status}
                errorMessage={v2Error}
                onRetry={() => void runV2Audit()}
                onOpenHistory={() => navigate("/history")}
                onOpenBuilder={() => navigate("/tools/builder")}
              />
            </Suspense>
          </div>
        )}

      <div ref={tabsRef} className="scroll-mt-16 border-t border-border bg-card">
      <div className="container max-w-[1080px] py-10 lg:py-14">
        <Tabs value={tab} onValueChange={setTab} className="w-full">
          <TabsList className="h-auto w-full justify-start gap-6 overflow-x-auto overflow-y-hidden rounded-none border-b border-border bg-transparent p-0">
            {[["resume", "New wording"], ["map", "The job, marked up"], ["keywords", "Keyword count"], ["cover", "Cover letter"], ["company", "Company"], ["gaps", "Skill gaps"]].map(([value, label]) => (
              <TabsTrigger key={value} value={value} className="-mb-px min-h-12 rounded-none border-b-[3px] border-transparent bg-transparent px-0 text-base font-semibold text-muted-foreground shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none">{label}</TabsTrigger>
            ))}
          </TabsList>

          {/* RESUME TAB */}
          <TabsContent value="resume" className="space-y-12 mt-8">
              <div className="relative">
                <Card title="Skills the job mentions">
                  {(() => {
                    const skills = opt.skills_to_add ?? [];
                    if (withRewrites) {
                      return (
                        <div className="flex flex-wrap gap-2">
                          {skills.map((s) => (
                            <span key={s} className="inline-flex items-center rounded-[4px] bg-surface-selected px-2.5 py-1 text-sm font-medium">{s}</span>
                          ))}
                          {!skills.length && <p className="text-sm text-muted-foreground">All key skills already present.</p>}
                        </div>
                      );
                    }
                    if (isBasic) {
                      if (!skills.length) return <p className="text-sm text-muted-foreground">All key skills already present.</p>;
                      const sample = skills;
                      const visible = sample.slice(0, 2);
                      const hidden = sample.slice(2);
                      return (
                        <>
                          <div className="flex flex-wrap gap-2">
                            {visible.map((s) => (
                              <span key={s} className="inline-flex items-center rounded-[4px] bg-surface-selected px-2.5 py-1 text-sm font-medium">{s}</span>
                            ))}
                          </div>
                          {hidden.length > 0 && <TeaserCTA hiddenLabel={`+${hidden.length} more skills`} />}
                        </>
                      );
                    }
                    return <LockedLines />;
                  })()}
                </Card>
                {isFree && !withRewrites && <UpgradeOverlay label="Skill suggestions come with Pro" />}
              </div>

            <div className="relative">
              <Card title="Summary">
                {(() => {
                  const summary = opt.professional_summary?.trim() || "";
                  if (isFree && !withRewrites) return <LockedLines />;
                  if (withRewrites || !summary) {
                    return <p className="text-sm leading-relaxed text-foreground/90">{summary || "No summary changes suggested."}</p>;
                  }
                  const words = summary.split(" ");
                  const cut = Math.ceil(words.length / 3);
                  return (
                    <>
                      <p className="text-sm leading-relaxed text-foreground/90">
                        {words.slice(0, cut).join(" ")}…
                      </p>
                      <LockedLines />
                      <TeaserCTA hiddenLabel="The rest of your new summary" />
                    </>
                  );
                })()}
              </Card>
              {isFree && !withRewrites && <UpgradeOverlay label="Summary rewrites come with Pro" />}
            </div>

            <div className="relative">
              <Card title="Your lines" right={withRewrites ? (
                <Button variant="ghost" size="sm" onClick={() => setDiffMode(!diffMode)}>
                  <Eye className="h-3.5 w-3.5 mr-1" /> {diffMode ? "Side-by-side" : "Diff view"}
                </Button>
              ) : null}>
                {(() => {
                  const bullets = opt.improved_bullets ?? [];
                  if (withRewrites) {
                    return (
                      <div className="space-y-5">
                        {bullets.map((b, i) => (
                          <div key={i} className="rounded-xl border border-border bg-background p-4">
                            {diffMode ? (
                              <>
                                <div className="text-xs text-muted-foreground font-semibold mb-2">Changes</div>
                                <DiffView original={b.original} improved={b.improved} />
                              </>
                            ) : (
                              <>
                                <div className="text-xs text-muted-foreground font-semibold mb-1">Before</div>
                                <p className="text-sm text-muted-foreground line-through decoration-1">{b.original}</p>
                                <div className="text-xs text-primary font-semibold mt-3 mb-1">After</div>
                                <p className="text-sm font-medium">{b.improved}</p>
                              </>
                            )}
                          </div>
                        ))}
                        {!bullets.length && <p className="text-sm text-muted-foreground">No bullet improvements suggested.</p>}
                      </div>
                    );
                  }
                  if (isBasic) {
                    if (!bullets.length) return <p className="text-sm text-muted-foreground">No bullet improvements suggested.</p>;
                    const sample = bullets;
                    const visible = sample.slice(0, 1);
                    const hidden = sample.slice(1);
                    return (
                      <div className="space-y-5">
                        {visible.map((b, i) => (
                          <div key={i} className="rounded-xl border border-border bg-background p-4">
                            <div className="text-xs text-muted-foreground font-semibold mb-1">Before</div>
                            <p className="text-sm text-muted-foreground line-through decoration-1">{b.original}</p>
                            <div className="text-xs text-primary font-semibold mt-3 mb-1">After</div>
                            <p className="text-sm font-medium">{b.improved}</p>
                          </div>
                        ))}
                        {hidden.length > 0 && <TeaserCTA hiddenLabel={`+${hidden.length} more reworded lines`} />}
                      </div>
                    );
                  }
                  return <LockedLines />;
                })()}
              </Card>
              {isFree && !withRewrites && <UpgradeOverlay label="Line rewrites come with Pro" />}
            </div>
          </TabsContent>

          {/* KEYWORD MAP — inline highlighting */}
          <TabsContent value="map" className="mt-6 space-y-6">
            {(() => {
              const missing = visibleMissingKeywords;
              const present = (opt.keyword_density ?? [])
                .filter((k) => k.resume_count > 0)
                .map((k) => k.keyword);
              const allJdKeywords = Array.from(new Set([...missing, ...present]));
              const jdText = opt.job_description || "";
              return (
                <>
                  <p className="text-muted-foreground">
                    <mark className="bg-mark px-1 text-mark-foreground">Yellow</mark> words are on your resume. <mark className="bg-warning/15 px-1 font-medium text-warning">Orange</mark> words aren't.
                    {hiddenMissingCount > 0 && <> {hiddenMissingCount} more missing {hiddenMissingCount === 1 ? "word is" : "words are"} hidden on the free plan. <Link to="/pricing" className="font-semibold text-leaf underline">See plans</Link></>}
                  </p>
                  <div>
                    <Card title="Job description">
                      <div className="max-w-[44em]">
                        {jdText ? (
                          <JdMap text={jdText} missing={missing} present={present} />
                        ) : (
                          <p className="text-sm text-muted-foreground italic">Job description isn't stored for this run.</p>
                        )}
                      </div>
                      {allJdKeywords.length === 0 && (
                        <p className="text-xs text-muted-foreground mt-2">No keyword data available yet.</p>
                      )}
                    </Card>
                  </div>
                </>
              );
            })()}
          </TabsContent>


          {/* KEYWORD DENSITY */}
          <TabsContent value="keywords" className="mt-8">
            <Card title="Keyword count">
              <p className="text-sm text-muted-foreground mb-4">How often each important word appears in the job and in your resume.</p>
              <div className="space-y-3">
                {/* Words that aren't in the resume are the missing ones, so the free limit applies here too. */}
                {(opt.keyword_density ?? []).filter((k) => !isFree || k.resume_count > 0 || visibleMissingKeywords.includes(k.keyword)).map((k) => {
                  const ratio = k.jd_count > 0 ? Math.min(1, k.resume_count / k.jd_count) : (k.resume_count > 0 ? 1 : 0);
                  const pct = Math.round(ratio * 100);
                  const color = pct >= 75 ? "bg-primary" : pct >= 40 ? "bg-warning" : "bg-destructive";
                  const importanceLabel = k.importance === "high" ? "High" : k.importance === "medium" ? "Med" : "Low";
                  return (
                    <div key={k.keyword} className="rounded-lg border border-border bg-background p-3">
                      <div className="flex items-center justify-between gap-3 mb-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-medium text-sm truncate">{k.keyword}</span>
                          <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${k.importance === "high" ? "bg-primary/15 text-primary" : k.importance === "medium" ? "bg-warning/15 text-warning" : "bg-muted text-muted-foreground"}`}>{importanceLabel}</span>
                        </div>
                        <div className="text-xs text-muted-foreground tabular-nums shrink-0">
                          Resume: <span className="font-semibold text-foreground">{k.resume_count}</span> · JD: <span className="font-semibold text-foreground">{k.jd_count}</span>
                        </div>
                      </div>
                      <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                        <div className={`h-full ${color} transition-all`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
                {!opt.keyword_density?.length && <p className="text-sm text-muted-foreground">No keyword density data available.</p>}
              </div>
            </Card>
          </TabsContent>

          {/* COVER LETTER */}
          <TabsContent value="cover" className="mt-8">
            {!proOnly ? (
              <ProGate title="Cover letter" desc="A letter for each job, written from your own resume." onUpgrade={() => navigate("/pricing")} />
            ) : (
            <Card title="Cover letter" right={opt.cover_letter ? (
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => downloadCoverLetterPdf(opt, opt.cover_letter!)}>
                  <Download className="h-3.5 w-3.5 mr-1" /> PDF
                </Button>
                <Button variant="ghost" size="sm" onClick={generateCoverLetter} disabled={coverLoading}>
                  {coverLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Regenerate"}
                </Button>
              </div>
            ) : null}>
              {opt.cover_letter ? (
                <div className="prose prose-sm max-w-none whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
                  {opt.cover_letter}
                </div>
              ) : (
                <div className="text-center py-8">
                  <p className="text-sm text-muted-foreground mb-4">Generate a tailored cover letter using your resume + this job description.</p>
                  <Button onClick={generateCoverLetter} disabled={coverLoading} className="bg-gradient-primary text-primary-foreground hover:opacity-90">
                    {coverLoading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Writing...</> : <>Generate cover letter</>}
                  </Button>
                </div>
              )}
            </Card>
            )}
          </TabsContent>

          {/* COMPANY BRIEF */}
          <TabsContent value="company" className="mt-8">
            {!proOnly ? (
              <ProGate title="Company brief" desc="What the company does, what the role needs, and questions to ask them." onUpgrade={() => navigate("/pricing")} />
            ) : (
            <Card title="Company research brief">
              {brief ? (
                <div className="space-y-5">
                  {(brief.basis === "memory" || brief.basis === "unknown") && (
                    <p className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs">
                      <strong>Not checked against a source.</strong> This comes from the AI's general knowledge. Look at the company's own website before your interview.
                    </p>
                  )}
                  <div>
                    <h4 className="font-display font-bold text-lg">{brief.company_name || opt.company}</h4>
                    <p className="text-sm text-muted-foreground">{[brief.industry, brief.size].filter(Boolean).join(" · ")}</p>
                    <p className="text-sm mt-2 leading-relaxed">{brief.what_they_do}</p>
                  </div>
                  {brief.role_focus && (
                    <Section title="Role focus"><p className="text-sm">{brief.role_focus}</p></Section>
                  )}
                  {brief.values.length > 0 && (
                    <Section title="Values & culture">
                      <div className="flex flex-wrap gap-2">
                        {brief.values.map((v) => (
                          <span key={v} className="rounded-full bg-accent text-accent-foreground px-3 py-1 text-xs font-medium">{v}</span>
                        ))}
                      </div>
                    </Section>
                  )}
                  {([["Recent / notable", brief.recent_news], ["Interview talking points", brief.interview_talking_points], ["Smart questions to ask them", brief.questions_to_ask]] as const).map(([title, items]) => items.length > 0 && (
                    <Section key={title} title={title}>
                      <ul className="text-sm space-y-1.5 list-disc pl-5">
                        {items.map((item, i) => <li key={i}>{item}</li>)}
                      </ul>
                    </Section>
                  ))}
                  {brief.sources.length > 0 && (
                    <Section title="Sources">
                      <ul className="text-sm space-y-1">
                        {brief.sources.map((source) => (
                          <li key={source.uri}>
                            <a href={source.uri} target="_blank" rel="noreferrer" className="text-primary hover:underline inline-flex items-center gap-1 break-all">
                              {source.title} <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          </li>
                        ))}
                      </ul>
                    </Section>
                  )}
                  <Button variant="ghost" size="sm" onClick={generateBrief} disabled={briefLoading}>
                    {briefLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null} Regenerate
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="text-sm text-muted-foreground">Get an AI-generated brief on the company and role. Optionally paste a careers page or about page URL for more accuracy.</p>
                  <div>
                    <Label htmlFor="brief-url" className="text-xs">Company URL (optional)</Label>
                    <Input id="brief-url" value={briefUrl} onChange={e => setBriefUrl(e.target.value)} placeholder="https://company.com/about" className="mt-1" />
                  </div>
                  <Button onClick={generateBrief} disabled={briefLoading} className="bg-gradient-primary text-primary-foreground hover:opacity-90">
                    {briefLoading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Researching...</> : <>Generate brief</>}
                  </Button>
                </div>
              )}
            </Card>
            )}
          </TabsContent>

          {/* SKILL GAPS */}
          <TabsContent value="gaps" className="mt-8">
            {!proOnly && !canTryGaps && !skillGaps.length ? (
              <ProGate title="Skill gaps" desc="Which skills to learn for this job, and where to learn them." onUpgrade={() => navigate("/pricing")} />
            ) : (
            <Card title="Skill gap analysis">
              {skillGaps.length ? (
                <div className="space-y-4">
                  {skillGaps.map((g, i) => {
                    const priColor = g.priority === "critical" ? "border-destructive/40 bg-destructive/5" : g.priority === "important" ? "border-warning/40 bg-warning/5" : "border-border bg-background";
                    const priBadge = g.priority === "critical" ? "bg-destructive text-destructive-foreground" : g.priority === "important" ? "bg-warning text-warning-foreground" : "bg-muted text-muted-foreground";
                    return (
                      <div key={i} className={`rounded-xl border ${priColor} p-4`}>
                        <div className="flex items-start justify-between gap-3 mb-2 flex-wrap">
                          <div>
                            <h4 className="font-display font-semibold">{g.skill}</h4>
                            <p className="text-xs text-muted-foreground mt-0.5">{g.why}</p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className={`text-xs font-bold px-2 py-1 rounded ${priBadge}`}>{g.priority}</span>
                            {g.time_to_learn && <span className="text-xs text-muted-foreground">~{g.time_to_learn}</span>}
                          </div>
                        </div>
                        <div className="mt-3 grid sm:grid-cols-2 gap-2">
                          {(g.resources ?? []).map((r, ri) => (
                            <div key={ri} className="rounded-lg border border-border bg-background p-2.5 text-sm">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-medium">{r.name}</span>
                                {r.cost && <span className="text-xs text-muted-foreground shrink-0">{r.cost}</span>}
                              </div>
                              <div className="text-xs text-muted-foreground mt-0.5 capitalize">{[r.type, r.provider].filter(Boolean).join(" · ")}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                  {proOnly && (
                    <Button variant="ghost" size="sm" onClick={generateGaps} disabled={gapsLoading}>
                      {gapsLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null} Regenerate
                    </Button>
                  )}
                </div>
              ) : (
                <div className="text-center py-8">
                  <p className="text-sm text-muted-foreground mb-4">Find what skills to learn (and where) to close the gap to your target role.{canTryGaps && " You get 1 free."}</p>
                  <Button onClick={generateGaps} disabled={gapsLoading} className="bg-gradient-primary text-primary-foreground hover:opacity-90">
                    {gapsLoading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Analyzing...</> : <>Analyze skill gaps</>}
                  </Button>
                </div>
              )}
            </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
      </div>
    </div>
  );
}

const ROW_LABELS: Record<string, string> = { keywords: "Keywords", skills: "Skills", experience: "Experience", structure: "Layout", impact: "Results with numbers", readability: "Easy to read" };
const REWRITE_LABELS: Record<string, string> = { light: "light", balanced: "balanced", aggressive: "strong" };

const withoutRewrites = (o: Optimization): Optimization => ({ ...o, professional_summary: null, improved_bullets: null });

/** Adds skills the user confirmed having, unless the resume already lists them. */
function withSkills(data: ResumeData, extra: string[]): ResumeData {
  const listed = new Set((data.skills ?? []).flatMap((s) => s.items ?? []).map((s) => s.toLowerCase()));
  const items = extra.filter((s) => !listed.has(s.toLowerCase()));
  if (!items.length) return data;
  const [first, ...rest] = data.skills ?? [];
  return { ...data, skills: first ? [{ ...first, items: [...(first.items ?? []), ...items] }, ...rest] : [{ category: "Skills", items }] };
}

/** One part of the score. Opens to say what it measures. */
function ScoreRow({ label, detail, score, max }: { label: string; detail: string; score: number; max: number }) {
  return (
    <details>
      <summary className="grid min-h-[34px] cursor-pointer list-none grid-cols-[minmax(0,9.5rem)_1fr_4rem] items-center gap-3 text-[15px] [&::-webkit-details-marker]:hidden">
        <span>{label}</span>
        <span className="h-2 bg-muted"><span className="block h-full bg-primary" style={{ width: `${max ? Math.min(100, (score / max) * 100) : 0}%` }} /></span>
        <span className="text-right font-semibold tabular-nums">{score}/{max}</span>
      </summary>
      <p className="pb-2 text-sm text-muted-foreground">{detail}</p>
    </details>
  );
}

function NextStep({ title, text, action, onClick }: { title: string; text: string; action: string; onClick: () => void }) {
  return (
    <div className="flex items-center justify-between gap-4 py-4">
      <div>
        <h3 className="font-sans text-[17px] font-semibold tracking-normal">{title}</h3>
        <p className="text-muted-foreground">{text}</p>
      </div>
      <Button variant="outline" onClick={onClick} className="shrink-0">{action}</Button>
    </div>
  );
}

function Card({ title, children, right, className = "" }: { title: string; children: React.ReactNode; right?: React.ReactNode; className?: string }) {
  return (
    <section className={className}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xl font-bold">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

/** Stands in for locked content. It shows no text, so nobody mistakes an example for their own result. */
function LockedLines() {
  return (
    <div className="space-y-2.5 py-3" aria-hidden="true">
      {["w-full", "w-11/12", "w-4/5", "w-2/3"].map((width) => <div key={width} className={`h-3 rounded bg-muted ${width}`} />)}
    </div>
  );
}

function ProGate({ title, desc, onUpgrade }: { title: string; desc: string; onUpgrade: () => void }) {
  return (
    <div className="rounded-lg bg-background p-10 text-center">
      <h3 className="font-display text-xl font-bold">{title} comes with Pro</h3>
      <p className="text-sm text-muted-foreground mt-2 max-w-md mx-auto">{desc}</p>
      <Button onClick={onUpgrade} className="mt-5 bg-gradient-primary text-primary-foreground hover:opacity-90 shadow-glow">
        Upgrade to Pro
      </Button>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs text-primary font-semibold mb-2">{title}</div>
      {children}
    </div>
  );
}

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** JD map: highlights missing (amber) and present (primary) keywords in one pass. */
function JdMap({ text, missing, present }: { text: string; missing: string[]; present: string[] }) {
  const missSet = new Set(missing.map((k) => k.toLowerCase()));
  const presSet = new Set(present.map((k) => k.toLowerCase()));
  const all = Array.from(new Set([...missing, ...present]))
    .filter((k) => k && k.trim().length > 1)
    .sort((a, b) => b.length - a.length);
  if (all.length === 0) {
    return <pre className="whitespace-pre-wrap text-base leading-relaxed font-[inherit]">{text}</pre>;
  }
  const pattern = new RegExp(`(${all.map(escapeRegex).join("|")})`, "gi");
  const parts: { value: string; kind: "none" | "miss" | "pres" }[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = pattern.exec(text)) !== null) {
    if (m.index > last) parts.push({ value: text.slice(last, m.index), kind: "none" });
    const lower = m[0].toLowerCase();
    const kind: "miss" | "pres" = missSet.has(lower) ? "miss" : presSet.has(lower) ? "pres" : "none" as any;
    parts.push({ value: m[0], kind });
    last = m.index + m[0].length;
    if (m[0].length === 0) pattern.lastIndex++;
  }
  if (last < text.length) parts.push({ value: text.slice(last), kind: "none" });
  return (
    <pre className="whitespace-pre-wrap text-base leading-relaxed font-[inherit]">
      {parts.map((p, i) => {
        if (p.kind === "miss")
          return <mark key={i} className="bg-warning/15 px-0.5 font-medium text-warning">{p.value}</mark>;
        if (p.kind === "pres")
          return <mark key={i} className="bg-mark px-0.5 text-mark-foreground">{p.value}</mark>;
        return <span key={i}>{p.value}</span>;
      })}
    </pre>
  );
}

