import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Upload, Loader2, ArrowRight, FileCheck2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { toast } from "sonner";
import { extractTextFromFile } from "@/lib/extractText";
import { validateResumeFile } from "@/lib/fileValidation";
import { runLocalAtsV2Preview } from "@/lib/atsService";
import type { AtsEngineV2Result } from "@/lib/ats-engine-v2";
import { AnalyzeProgress } from "@/components/AnalyzeProgress";
import { supabase } from "@/integrations/supabase/client";
import { getFunctionErrorMessage } from "@/lib/functionError";

type Result = {
  score: number;
  matched_keywords: string[];
  missing_keywords: string[];
  /** How many are missing in all; only the first ones are sent to visitors. */
  missing_count?: number;
  improvements: string[];
};

const SAMPLE_JD = `Senior Full Stack Engineer (React, TypeScript, Node.js)
Responsibilities:
- Build and maintain scalable web applications using React, TypeScript, and Node.js
- Architect robust RESTful microservices, PostgreSQL databases, and Redis caching layers
- Deploy and monitor cloud infrastructure on AWS using Docker and CI/CD pipelines
- Optimize web app performance, core web vitals, and backend query latencies
- Collaborate closely with product managers and designers to deliver high-impact features`;

const SAMPLE_RESUME_TEXT = `Alex Morgan
alex.morgan@example.com | (555) 234-5678 | San Francisco, CA | linkedin.com/in/alexmorgan

SUMMARY
Senior Full Stack Engineer with 5+ years of experience engineering high-throughput web applications with React, TypeScript, Node.js, and AWS. Proven track record leading microservice architectures and reducing latency by 45%.

TECHNICAL SKILLS
- Frontend: React, Next.js, TypeScript, Tailwind CSS, Redux, Webpack
- Backend: Node.js, Express, PostgreSQL, Redis, REST APIs, GraphQL
- Cloud & DevOps: AWS (S3, ECS, Lambda), Docker, GitHub Actions, CI/CD

PROFESSIONAL EXPERIENCE
Senior Full Stack Engineer | CloudTech Labs | 2022 - Present
- Architected and launched 12+ cloud microservices using Node.js and TypeScript on AWS, handling 2M+ daily requests.
- Engineered high-performance React dashboards, reducing initial page load times by 42%.
- Optimized complex PostgreSQL queries and implemented Redis caching, lowering average API response times from 350ms to 60ms.
- Mentored 5 junior engineers and established automated testing pipelines with Jest, increasing test coverage to 88%.

Software Engineer | DevMatrix Solutions | 2019 - 2022
- Developed user-facing features for enterprise SaaS clients using React, TypeScript, and Node.js.
- Integrated third-party payment gateways and webhook processing services with 99.98% reliability.`;

export function TryNow() {
  const [jd, setJd] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [resumeText, setResumeText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [v2Preview, setV2Preview] = useState<AtsEngineV2Result | null>(null);
  const [open, setOpen] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [isSample, setIsSample] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (f: File) => {
    const v = validateResumeFile(f);
    if (v.ok === false) {
      toast.error(v.error);
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    setFile(f);
    setIsSample(false);
    setResumeText("");
    try {
      const text = await extractTextFromFile(f);
      if (!text || text.length < 30) {
        toast.error("We couldn't read enough text from that file. Try another PDF, DOCX, or TXT.");
        setFile(null);
        return;
      }
      setResumeText(text);
      toast.success("Resume loaded successfully!");
    } catch (e: any) {
      toast.error(e?.message || "Failed to read file");
      setFile(null);
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const loadSampleData = () => {
    setJd(SAMPLE_JD);
    setResumeText(SAMPLE_RESUME_TEXT);
    const mockFile = new File([SAMPLE_RESUME_TEXT], "Alex_Morgan_Resume_Sample.pdf", { type: "application/pdf" });
    setFile(mockFile);
    setIsSample(true);
    toast.success("Sample resume and job added. Press Check my match.");
  };

  const clearData = () => {
    setJd("");
    setFile(null);
    setResumeText("");
    setIsSample(false);
    if (inputRef.current) inputRef.current.value = "";
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) handleFile(f);
  };

  const analyze = async () => {
    if (!resumeText) {
      toast.error("Add your resume first, or try the sample.");
      return;
    }
    if (/^https?:\/\/\S+$/i.test(jd.trim())) {
      toast.error("Job links work once you sign in. For now, paste the job description itself.");
      return;
    }
    if (jd.trim().length < 40) {
      toast.error("Paste the job description too, at least a few lines of it.");
      return;
    }
    setLoading(true);
    try {
      const [v2Res, v1Res] = await Promise.all([
        runLocalAtsV2Preview({ userId: "try-now-anon", resumeText, jobDescription: jd }).catch(() => null),
        supabase.functions.invoke("ats-score", {
          body: { resume: resumeText, jobDescription: jd, preview: true },
        }),
      ]);
      if (v2Res) setV2Preview(v2Res);
      if (v1Res.error) throw new Error(await getFunctionErrorMessage(v1Res.error));
      setResult(v1Res.data as Result);
      setOpen(true);
    } catch (e: any) {
      toast.error(e?.message || "Analysis failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  /** Carries what they typed over to the dashboard, so nothing has to be added twice. */
  const keepForDashboard = () => {
    if (isSample) return;
    try {
      localStorage.setItem("dashboard:draft", JSON.stringify({ resumeText, jobDescription: jd, filename: file?.name ?? null, title: "", rewriteLevel: "balanced" }));
    } catch { /* storage full or blocked: they can add it again */ }
  };

  const missingCount = result ? result.missing_count ?? result.missing_keywords?.length ?? 0 : 0;

  return (
    <div>
      <div className="rounded-[12px] bg-white p-2.5 text-[#13211c]">
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          className={`flex flex-wrap items-center gap-x-4 gap-y-3 rounded-[8px] border border-dashed p-4 transition-colors ${dragOver ? "border-[#0d3b2e] bg-[#fff8d6]" : "border-[#a9b8b1]"}`}
        >
          {file ? <FileCheck2 className="h-6 w-6 shrink-0 text-[#1b7a57]" aria-hidden="true" /> : <Upload className="h-6 w-6 shrink-0" aria-hidden="true" />}
          <div className="min-w-0 flex-1">
            <div className="truncate font-semibold">{file ? file.name : <><span className="sm:hidden">Your resume</span><span className="hidden sm:inline">Drop your resume here</span></>}</div>
            <div className="text-sm text-[#5a6b64]">{file ? (resumeText ? "Ready to check" : "Reading your file") : "PDF, Word or text, up to 5 MB"}</div>
          </div>
          <Button type="button" variant="outline" onClick={() => inputRef.current?.click()} className="border-[#a9b8b1] bg-white text-[#13211c] hover:bg-[#eef2f0] hover:text-[#13211c]">
            {file ? "Change" : "Choose file"}
          </Button>
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.docx,.txt"
            aria-label="Resume file"
            hidden
            onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
          />
        </div>
        <div className="flex flex-col gap-2.5 pt-2.5 sm:flex-row sm:items-end">
          <textarea
            aria-label="Job description"
            value={jd}
            onChange={(e) => { setJd(e.target.value); if (isSample) setIsSample(false); }}
            placeholder="Paste the job description"
            rows={jd ? 4 : 2}
            className="min-h-[52px] flex-1 resize-none rounded-[8px] bg-transparent px-4 py-3 text-base leading-snug placeholder:text-[#5a6b64] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1b7a57]"
          />
          <Button size="lg" variant="mark" onClick={analyze} disabled={loading} className="h-[52px] shrink-0 px-7 text-[17px]">
            {loading ? <><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Checking</> : <>Check my match <ArrowRight className="ml-2 h-5 w-5" /></>}
          </Button>
        </div>
      </div>
      <p className="mt-4 text-[15px] text-white/80">
        First check is free. No card needed.{" "}
        <button type="button" onClick={isSample ? clearData : loadSampleData} className="font-semibold text-white underline underline-offset-4 hover:text-mark">
          {isSample ? "Clear the sample" : "Try a sample"}
        </button>
      </p>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto">
          {result && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-baseline gap-2 font-display">
                  <span className="text-[4.5rem] font-bold leading-none tracking-tight">{result.score}</span>
                  <span className="text-xl font-medium text-muted-foreground">out of 100</span>
                </DialogTitle>
                <DialogDescription className="text-left text-base text-foreground">
                  {result.score >= 80
                    ? "Your resume shows most of what this job asks for."
                    : result.score >= 60
                    ? "A fair match. Some of what the job asks for isn't on your resume."
                    : "Much of what this job asks for isn't on your resume yet."}
                </DialogDescription>
              </DialogHeader>
              <div className="h-2 overflow-hidden rounded-[2px] bg-muted"><div className="h-full bg-primary" style={{ width: `${result.score}%` }} /></div>
              {v2Preview && (
                <dl className="grid grid-cols-2 gap-4 text-sm">
                  <div className="flex justify-between border-b border-border pb-2"><dt className="text-muted-foreground">Easy to read</dt><dd className="font-semibold tabular-nums">{v2Preview.scores.atsReadiness.score}</dd></div>
                  <div className="flex justify-between border-b border-border pb-2"><dt className="text-muted-foreground">Writing</dt><dd className="font-semibold tabular-nums">{v2Preview.scores.recruiterQuality?.score ?? "–"}</dd></div>
                </dl>
              )}
              {!!result.matched_keywords?.length && (
                <div>
                  <h3 className="mb-2 font-semibold">You have</h3>
                  <p className="leading-8">{result.matched_keywords.slice(0, 6).map((k) => <span key={k}><mark className="bg-mark px-1 text-mark-foreground">{k}</mark>{" "}</span>)}</p>
                </div>
              )}
              <div>
                <h3 className="mb-2 font-semibold">Not found</h3>
                {result.missing_keywords?.length ? (
                  <p className="leading-8">
                    {result.missing_keywords.map((k) => <span key={k}><span className="bg-warning/10 px-1 font-medium text-warning">{k}</span>{" "}</span>)}
                    {missingCount > result.missing_keywords.length && <span className="text-muted-foreground">and {missingCount - result.missing_keywords.length} more in the full report</span>}
                  </p>
                ) : (
                  <p className="text-muted-foreground">Nothing important is missing.</p>
                )}
              </div>
              <div>
                <Button asChild size="lg" className="w-full" onClick={keepForDashboard}>
                  <Link to="/auth">Get the full report <ArrowRight className="ml-2 h-5 w-5" /></Link>
                </Button>
                <p className="mt-2 text-center text-sm text-muted-foreground">Free account, no card needed.</p>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <AnalyzeProgress open={loading} title="Checking your resume against the job" />
    </div>
  );
}
