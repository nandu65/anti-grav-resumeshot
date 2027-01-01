import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, ChevronDown, FileText, Loader2, Plus, RefreshCw, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Navbar } from "@/components/Navbar";
import { AnnouncementBanner } from "@/components/AnnouncementBanner";
import { CustomOffers } from "@/components/CustomOffers";
import { supabase } from "@/integrations/supabase/client";
import { getFunctionErrorMessage } from "@/lib/functionError";
import { useAuth } from "@/hooks/useAuth";
import { extractTextFromFile } from "@/lib/extractText";
import { validateResumeFile } from "@/lib/fileValidation";
import { AnalyzeProgress } from "@/components/AnalyzeProgress";
import { useFeatureFlag } from "@/lib/featureFlags";
import { invokeAtsScoreV2 } from "@/components/ats-v2/apiClient";
import { useNotifications } from "@/hooks/useNotifications";
import { PlanStatusNotice } from "@/components/PlanStatusNotice";
import { toast } from "sonner";

type RewriteLevel = "light" | "balanced" | "aggressive";

const isLink = (text: string) => /^https?:\/\/\S+$/i.test(text.trim());

const daysAgo = (iso: string | null) => {
  if (!iso) return "";
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  return days < 1 ? "today" : days === 1 ? "yesterday" : days < 31 ? `${days} days ago` : `on ${new Date(iso).toLocaleDateString()}`;
};

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [resumeText, setResumeText] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [filename, setFilename] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [rewriteLevel, setRewriteLevel] = useState<RewriteLevel>("balanced");
  const [extracting, setExtracting] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [profile, setProfile] = useState<{
    plan: string;
    optimizations_used: number;
    scans_used_month: number;
  scan_period_start: string | null;
    bonus_scans: number;
    subscription_status: string;
    current_period_end: string | null;
    payment_failed: boolean;
    plan_ends_at: string | null;
    pending_plan: string | null;
  } | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [cancelling, setCancelling] = useState(false);
  const { refresh: refreshNotifications } = useNotifications();
  const [pasteOpen, setPasteOpen] = useState(false);
  const [importingUrl, setImportingUrl] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [appStats, setAppStats] = useState<{ total: number; interviews: number; offers: number; recent: any[] } | null>(null);
  const v2Enabled = useFeatureFlag("ats_engine_v2");

  const handleAnalyzeV2 = async () => {
    if (!resumeText.trim()) return toast.error("Add your resume first");
    setLastError(null);
    setAnalyzing(true);
    try {
      const res = await invokeAtsScoreV2({
        resumeText,
        jobDescription: jobDescription.trim() || undefined,
      });
      if (res.errorMessage || !res.result) {
        const msg = res.errorMessage || "ATS Engine 2.0 analysis failed";
        setLastError(msg);
        toast.error(msg);
        return;
      }
      toast.success("ATS Engine 2.0 analysis complete!");
      try { localStorage.removeItem("dashboard:draft"); } catch { /* ignore */ }
      loadHistory();
    } finally {
      setAnalyzing(false);
    }
  };

  // Persist inputs so a failed request / reload never forces the user to re-upload.
  useEffect(() => {
    try {
      const raw = localStorage.getItem("dashboard:draft");
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d.resumeText) setResumeText(d.resumeText);
      if (d.jobDescription) setJobDescription(d.jobDescription);
      if (d.filename) setFilename(d.filename);
      if (d.title) setTitle(d.title);
      if (d.rewriteLevel) setRewriteLevel(d.rewriteLevel);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("dashboard:draft", JSON.stringify({ resumeText, jobDescription, filename, title, rewriteLevel }));
    } catch { /* ignore */ }
  }, [resumeText, jobDescription, filename, title, rewriteLevel]);

  const handleImportUrl = async () => {
    const url = jobDescription.trim();
    setImportingUrl(true);
    try {
      const { data, error } = await supabase.functions.invoke("jd-from-url", { body: { url } });
      if (error || (data as any)?.error) {
        toast.error((data as any)?.error || (await getFunctionErrorMessage(error, "We couldn't read that link. Paste the job description instead.")));
        return;
      }
      const d = data as { jobDescription: string; title?: string | null; company?: string | null };
      setJobDescription(d.jobDescription);
      if (d.title && !title) setTitle([d.company, d.title].filter(Boolean).join(" – "));
      toast.success("Job added. Have a quick look, then check your match.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Import failed");
    } finally {
      setImportingUrl(false);
    }
  };

  const loadProfile = () => {
    if (!user) return;
    supabase
      .from("profiles")
      .select("plan, optimizations_used, scans_used_month, scan_period_start, bonus_scans, subscription_status, current_period_end, payment_failed, pending_plan, plan_ends_at")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => setProfile(data as any));
  };

  const loadHistory = () => {
    if (!user) return;
    supabase.from("optimizations").select("id, ats_score, created_at, title, company, role").eq("user_id", user.id).order("created_at", { ascending: false }).limit(9)
      .then(({ data }) => setHistory(data ?? []));
  };

  const loadAppStats = async () => {
    if (!user) return;
    const { data } = await supabase.from("job_applications")
      .select("id, company_name, job_title, status, application_date, created_at")
      .eq("user_id", user.id).order("created_at", { ascending: false });
    const rows = (data ?? []) as any[];
    const has = (s: string) => rows.filter(r => r.status === s).length;
    setAppStats({
      total: rows.length,
      interviews: has("interview") + has("offer"),
      offers: has("offer"),
      recent: rows.slice(0, 4),
    });
  };

  useEffect(() => {
    if (!user) return;
    loadProfile();
    loadHistory();
    loadAppStats();
  }, [user]);

  const handleCancel = async () => {
    if (!confirm("Cancel your subscription? You'll keep paid access until the end of the current billing cycle, then drop to Free.")) return;
    setCancelling(true);
    try {
      const { data, error } = await supabase.functions.invoke("razorpay-cancel-subscription");
      if (error || (data as any)?.error) {
        toast.error((data as any)?.error || (await getFunctionErrorMessage(error, "Could not cancel")));
        return;
      }
      if (!(await refreshNotifications())) toast.success("Subscription cancelled. Access continues until the cycle ends.");
      loadProfile();
    } finally {
      setCancelling(false);
    }
  };

  const handleFile = async (file: File) => {
    setFileError(null);
    const v = validateResumeFile(file);
    if (v.ok === false) {
      setFileError(v.error);
      toast.error(v.error);
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    setExtracting(true);
    try {
      const text = await extractTextFromFile(file);
      if (!text || text.trim().length < 30) {
        toast.error("We couldn't read enough text from that file. Try a different PDF/DOCX or paste the text below.");
        return;
      }
      setResumeText(text);
      setFilename(file.name);
      toast.success(`Loaded ${file.name}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to read file");
    } finally {
      setExtracting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleAnalyze = async () => {
    if (!resumeText.trim()) return toast.error("Add your resume first");
    if (!jobDescription.trim()) return toast.error("Paste the job description");
    if (isLink(jobDescription)) return handleImportUrl();

    setLastError(null);
    setAnalyzing(true);
    try {
      const { data, error } = await supabase.functions.invoke("analyze-resume", {
        body: { resume: resumeText, jobDescription, rewriteLevel, title: title.trim() || undefined },
      });
      if (error) {
        const msg = await getFunctionErrorMessage(error, "Analysis failed");
        setLastError(msg);
        toast.error(msg);
        return;
      }
      if (data?.error) { setLastError(data.error); toast.error(data.error); return; }
      toast.success("Resume tailored!");
      try { localStorage.removeItem("dashboard:draft"); } catch { /* ignore */ }
      navigate(`/results/${data.optimization.id}`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Something went wrong";
      setLastError(msg);
      toast.error(msg);
    } finally {
      setAnalyzing(false);
    }
  };

  const plan = profile?.plan ?? "free";
  const limit = plan === "max" ? 100 : plan === "pro" ? 50 : plan === "basic" ? 10 : 1;
  // Free checks start again on the 1st. The stored count is only cleared by the next check.
  const monthStart = new Date(new Date().toISOString().slice(0, 8) + "01T00:00:00Z").getTime();
  const newMonth = plan === "free" && !!profile?.scan_period_start && Date.parse(profile.scan_period_start) < monthStart;
  // Prepaid plans get a new set every 30 days.
  const newPeriod = newMonth || (profile?.subscription_status === "prepaid" && !!profile.scan_period_start && Date.now() - Date.parse(profile.scan_period_start) > 30 * 86_400_000);
  const used = newPeriod ? 0 : profile?.scans_used_month ?? 0;
  const left = Math.max(0, limit - used);
  const bonus = profile?.bonus_scans ?? 0;
  const isPaid = plan !== "free";

  const levels: { value: RewriteLevel; label: string; desc: string }[] = [
    { value: "light", label: "Light", desc: "Small fixes, your own voice" },
    { value: "balanced", label: "Balanced", desc: "Clearer lines with the job's words" },
    { value: "aggressive", label: "Strong", desc: "Closest to the job, same facts" },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar note={profile ? `${used} of ${limit} resume checks used` : undefined} />
      <main className="container max-w-[1240px] pb-20 pt-8 lg:pt-10">
        <AnnouncementBanner />
        <CustomOffers onPaid={loadProfile} />
        <PlanStatusNotice profile={profile} />
        {profile?.pending_plan && profile.pending_plan !== plan && (
          <div className="mb-6 rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">
            You'll keep <span className="capitalize font-semibold text-primary">{plan}</span> access until{" "}
            <span className="font-semibold">{profile.current_period_end ? new Date(profile.current_period_end).toLocaleDateString() : "the end of this cycle"}</span>.{" "}
            <span className="capitalize font-semibold text-primary">{profile.pending_plan}</span> plan starts from next billing cycle.
          </div>
        )}

        <h1 className="mb-6 font-display text-[clamp(1.8rem,3.4vw,2.5rem)] font-bold leading-tight">Which job are you going for?</h1>

        <section aria-label="Check a resume against a job" className="rounded-lg bg-card p-4 sm:p-6">
          <div className="grid gap-x-6 gap-y-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.7fr)_220px]">
            <div>
              <h2 className="mb-2.5 text-lg font-semibold">Your resume</h2>
              <input ref={fileRef} type="file" accept=".pdf,.docx,.txt" className="hidden"
                onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />
              <div
                role="button"
                tabIndex={0}
                aria-label="Upload resume file. Drag and drop or click to browse."
                onClick={() => fileRef.current?.click()}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileRef.current?.click(); } }}
                onDragEnter={(e) => { e.preventDefault(); setDragActive(true); }}
                onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
                onDragLeave={(e) => { e.preventDefault(); setDragActive(false); }}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) handleFile(f);
                }}
                className={`flex min-h-[132px] cursor-pointer items-center gap-4 rounded-[8px] border p-4 transition-colors ${
                  dragActive ? "border-primary bg-mark-soft" : fileError ? "border-destructive" : resumeText ? "border-primary" : "border-dashed border-input hover:border-primary"
                } ${extracting ? "pointer-events-none opacity-70" : ""}`}
              >
                {extracting ? <Loader2 className="h-7 w-7 shrink-0 animate-spin text-leaf" /> : resumeText ? <FileText className="h-7 w-7 shrink-0 text-leaf" aria-hidden="true" /> : <Upload className="h-7 w-7 shrink-0" aria-hidden="true" />}
                <div className="min-w-0">
                  <div className="truncate font-semibold">{extracting ? "Reading your file" : resumeText ? filename ?? "Pasted resume" : dragActive ? "Drop it here" : "Choose your resume"}</div>
                  <div className="text-sm text-muted-foreground">{resumeText ? `${resumeText.trim().split(/\s+/).length} words` : "PDF, Word or text, up to 5 MB"}</div>
                  {resumeText && <div className="mt-1.5 text-sm font-semibold text-leaf">Change resume</div>}
                </div>
              </div>
              {fileError && <p role="alert" className="mt-2 text-sm text-destructive">{fileError}</p>}
              <button type="button" aria-expanded={pasteOpen} onClick={() => setPasteOpen((v) => !v)} className="mt-2 min-h-9 text-sm font-semibold text-leaf hover:underline">
                {pasteOpen ? "Hide the text" : resumeText ? "See or edit the text" : "Or paste the text"}
              </button>
            </div>

            <div>
              <label htmlFor="job" className="mb-2.5 block text-lg font-semibold">The job</label>
              <Textarea id="job" value={jobDescription} onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste a link from a company site or job board, or paste the whole description"
                className="min-h-[132px] resize-y rounded-[8px] border-input bg-card p-4 text-base leading-normal" />
              {isLink(jobDescription) && (
                <p className="mt-2 text-sm text-muted-foreground">We'll read the job from this link first, so you can check it.</p>
              )}
            </div>

            <div className="lg:pt-[52px]">
              <Button onClick={handleAnalyze} disabled={analyzing || importingUrl} size="lg" className="h-[54px] w-full text-[17px]">
                {analyzing ? <><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Checking</> : importingUrl ? <><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Reading the job</> : isLink(jobDescription) ? "Read this job" : "Check my match"}
              </Button>
              <p className="mt-2.5 text-center text-sm text-muted-foreground">{isLink(jobDescription) ? "Doesn't use a resume check" : "Uses 1 resume check, about 5 seconds"}</p>
              {v2Enabled && (
                <Button onClick={handleAnalyzeV2} disabled={analyzing} variant="outline" className="mt-2 w-full">
                  {jobDescription.trim() ? "Run ATS Engine 2.0" : "General audit (2.0)"}
                </Button>
              )}
            </div>
          </div>

          {pasteOpen && (
            <Textarea id="resume" aria-label="Resume text" value={resumeText} onChange={(e) => { setResumeText(e.target.value); if (!e.target.value) setFilename(null); }}
              placeholder="Paste your resume here" className="mt-3 min-h-[220px] rounded-[8px] border-input bg-card p-4 text-[15px] leading-relaxed" />
          )}

          <details className="group mt-4 border-t border-border pt-4">
            <summary className="flex min-h-9 w-fit cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
              Rewriting: {levels.find((l) => l.value === rewriteLevel)?.label.toLowerCase()}{title ? `, saved as "${title}"` : ""} <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="mt-3 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <fieldset>
                <legend className="mb-2 text-sm font-medium">How much should we reword?</legend>
                <div className="grid gap-2 sm:grid-cols-3">
                  {levels.map((l) => (
                    <label key={l.value} className={`cursor-pointer rounded-[8px] border p-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${rewriteLevel === l.value ? "border-primary bg-surface-selected" : "border-input hover:border-primary"}`}>
                      <input type="radio" name="rewrite-level" className="sr-only" checked={rewriteLevel === l.value} onChange={() => setRewriteLevel(l.value)} />
                      <span className="block font-semibold">{l.label}</span>
                      <span className="block text-sm text-muted-foreground">{l.desc}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <div>
                <Label htmlFor="title" className="mb-2 block text-sm font-medium">Name for this version (optional)</Label>
                <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Acme, Senior Engineer" className="h-11 rounded-[8px] border-input bg-card" />
              </div>
            </div>
          </details>
        </section>

        {profile && (bonus > 0 || left <= 2) && (
          <p className="mt-3 text-sm text-muted-foreground">
            {bonus > 0
              ? `You also have ${bonus} extra resume check${bonus === 1 ? "" : "s"}${left === 0 ? " left to use." : ", used after your monthly ones."}`
              : left === 0 && plan === "free" ? <>You've used this month's free resume check. <Link to="/pricing" className="font-semibold text-leaf underline">Get 3 more and a resume for ₹49, once</Link></>
              : left === 0 ? "You've used all your resume checks for now."
              : isPaid ? `Only ${left} resume check${left === 1 ? "" : "s"} left.` : null}
          </p>
        )}

        {lastError && !analyzing && (
          <div className="mt-4 rounded-xl border border-destructive/40 bg-destructive/10 p-4 flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
            <div className="flex-1 text-sm min-w-0">
              <div className="font-semibold text-destructive">The check didn't work</div>
              <div className="text-muted-foreground mt-0.5 break-words">{lastError}</div>
              <div className="text-xs text-muted-foreground mt-1">Your resume and job description are still loaded — no need to re-upload.</div>
            </div>
            <Button onClick={handleAnalyze} size="sm" variant="outline" className="shrink-0 border-border bg-surface text-foreground">
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Retry
            </Button>
          </div>
        )}

        <AnalyzeProgress open={analyzing} />

        <div className="mt-12 grid gap-x-12 gap-y-12 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <section>
            <div className="mb-4 flex items-baseline justify-between gap-3">
              <h2 className="font-display text-2xl font-bold">Your resumes</h2>
              {history.length > 0 && <Link to="/history" className="font-semibold text-leaf hover:underline">See all</Link>}
            </div>
            <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-4">
              {history.filter(Boolean).slice(0, 7).map((h) => (
                <Link key={h.id} to={`/results/${h.id}`} className="group block min-w-0">
                  <PageThumb name={h.title || h.company || "Untitled"} />
                  <div className="mt-3 truncate font-semibold group-hover:underline">{h.title || h.company || "Untitled"}</div>
                  <div className="truncate text-sm text-muted-foreground">{h.role || new Date(h.created_at).toLocaleDateString()}</div>
                  <div className="mt-1.5 flex items-center gap-2.5">
                    <span className="h-1.5 flex-1 bg-muted"><span className="block h-full bg-primary" style={{ width: `${h.ats_score ?? 0}%` }} /></span>
                    <span className="text-sm font-semibold tabular-nums" aria-label={`Match score ${h.ats_score ?? "not available"}`}>{h.ats_score ?? "–"}</span>
                  </div>
                </Link>
              ))}
              <Link to="/tools/resume-builder" className="flex aspect-[1/1.3] flex-col items-center justify-center gap-2 rounded-[4px] border border-dashed border-input text-center font-semibold transition-colors hover:border-primary hover:bg-card">
                <Plus className="h-6 w-6" aria-hidden="true" /> Open the builder
              </Link>
            </div>
          </section>

          <section>
            <div className="mb-4 flex items-baseline justify-between gap-3">
              <h2 className="font-display text-2xl font-bold">Applications</h2>
              <Link to="/applications?new=1" className="font-semibold text-leaf hover:underline">Add one</Link>
            </div>
            <div className="rounded-lg bg-card px-5 py-1">
              {appStats && appStats.total > 0 ? (
                <>
                  {appStats.recent.filter(Boolean).map((r: any) => (
                    <Link key={r.id} to="/applications" className="group flex items-center justify-between gap-4 border-b border-border py-4 last:border-b-0">
                      <span className="min-w-0">
                        <span className="block truncate font-semibold group-hover:underline">{r.company_name}</span>
                        <span className="block truncate text-sm text-muted-foreground">{[r.job_title, daysAgo(r.application_date)].filter(Boolean).join(", ")}</span>
                      </span>
                      <span className={`shrink-0 text-sm font-medium capitalize ${r.status === "interview" || r.status === "offer" ? "bg-mark px-2 py-1 text-mark-foreground" : "text-muted-foreground"}`}>{r.status}</span>
                    </Link>
                  ))}
                  {appStats.total > appStats.recent.length && <Link to="/applications" className="block border-t border-border py-4 text-sm font-semibold text-leaf hover:underline">See all {appStats.total}</Link>}
                </>
              ) : (
                <p className="py-6 text-muted-foreground">Keep track of where you applied and what happens next. Add your first one when you send it.</p>
              )}
            </div>
          </section>
        </div>

        {profile && (
          <footer className="mt-16 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-border pt-5 text-sm text-muted-foreground">
            <span>You're on the <span className="font-semibold capitalize text-foreground">{plan}</span> plan.</span>
            <Link to="/pricing" className="flex min-h-9 items-center underline underline-offset-4 hover:text-foreground">Plans</Link>
            {isPaid && !["cancelled", "prepaid"].includes(profile.subscription_status) && (
              <button type="button" onClick={handleCancel} disabled={cancelling} className="min-h-9 underline underline-offset-4 hover:text-foreground disabled:opacity-60">
                {cancelling ? "Cancelling" : "Cancel subscription"}
              </button>
            )}
          </footer>
        )}
      </main>
    </div>
  );
}

/** Small drawing of a page, standing in for a saved resume. */
function PageThumb({ name }: { name: string }) {
  return (
    <div aria-hidden="true" className="aspect-[1/1.3] overflow-hidden rounded-[2px] bg-white p-[11%] shadow-md transition-transform duration-200 group-hover:-translate-y-1">
      <div className="truncate text-[11px] font-bold text-[#13211c]">{name}</div>
      {[[100, 40, 0], [92, 0, 0], [70, 24, 30], [96, 0, 0], [58, 30, 0], [88, 18, 52], [78, 0, 0]].map(([w, m, at], i) => (
        <div key={i} className={`relative h-[4px] bg-[#dde4e0] ${i % 3 === 0 ? "mt-[13%]" : "mt-[6%]"}`} style={{ width: `${w}%` }}>
          {m > 0 && <span className="absolute -inset-y-[2px] bg-[#ffe04a]" style={{ left: `${at}%`, width: `${m}%` }} />}
        </div>
      ))}
    </div>
  );
}
