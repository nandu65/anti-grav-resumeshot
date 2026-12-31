import { useState } from "react";
import { Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Navbar } from "@/components/Navbar";
import { ProTool } from "@/components/ProTool";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  buildJobApplicationContext,
  generateVerifiedCoverLetter,
  regenerateCoverLetterParagraph,
  revalidateEditedCoverLetterParagraph,
  validateCoverLetterForExport,
  type CoverLetterCareerPersona,
  type CoverLetterGenerationInput,
  type CoverLetterLength,
  type CoverLetterSessionResult,
  type CoverLetterWritingMode,
} from "@/lib/ats-engine-v2";
import { CoverLetterStudioV2 } from "@/components/ats-v2/CoverLetterStudioV2";

const Sample = () => (
  <div className="space-y-4 leading-relaxed">
    <p>Dear Hiring Manager,</p>
    <p>I am applying for the Brand Management Trainee role at Lumen Foods. As a summer intern at Saffron Foods I built the go-to-market plan for a new snack in 3 cities, and ran market research with 240 shoppers.</p>
    <p>Your advert asks for someone who can work with dealers and track results in Excel. Before my MBA I looked after 45 dealers at Bluefin Retail and grew their monthly sales from ₹18 lakh to ₹24 lakh.</p>
    <p>I would be glad to talk about the launch plan and what your team needs.</p>
    <p>Sincerely,<br />Ananya Varma</p>
  </div>
);

export default function CoverLetterTool() {
  return (
    <ProTool title="Cover letter" desc="A letter for each job, written only from what is in your resume." sample={<Sample />}>
      <CoverLetterStudio />
    </ProTool>
  );
}

function CoverLetterStudio() {
  const [resume, setResume] = useState("");
  const [jd, setJd] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [writingMode, setWritingMode] = useState<CoverLetterWritingMode>("professional");
  const [length, setLength] = useState<CoverLetterLength>("standard");
  const [persona, setPersona] = useState<CoverLetterCareerPersona>("experienced");
  const [hiringManager, setHiringManager] = useState("");
  const [motivation, setMotivation] = useState("");
  const [session, setSession] = useState<CoverLetterSessionResult | null>(null);
  const [undoStack, setUndoStack] = useState<CoverLetterSessionResult[]>([]);
  const [lastInput, setLastInput] = useState<CoverLetterGenerationInput | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const generate = async () => {
    if (!resume.trim() || !jd.trim()) {
      toast.error("Add your resume and job description");
      return;
    }
    setLoading(true);
    try {
      const { data: userData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
      const candidateId = userData?.user?.id || "local-preview-user";

      const context = buildJobApplicationContext({
        candidateId,
        resumeText: resume,
        targetCompany: company.trim() || "Target Company",
        targetJobTitle: role.trim() || undefined,
        jobDescription: jd,
      });

      const genInput: CoverLetterGenerationInput = {
        context,
        writingMode,
        length,
        careerPersona: persona,
        userMotivation: {
          hiringManagerName: hiringManager.trim() || undefined,
          reasonForApplying: motivation.trim() || undefined,
        },
      };

      const result = await generateVerifiedCoverLetter(genInput);
      if (session) setUndoStack((prev) => [...prev, session]);
      setLastInput(genInput);
      setSession(result);
      if (result.overallStatus === "verified") {
        toast.success("Evidence-verified cover letter ready");
      } else {
        toast.warning("Cover letter draft ready — review flagged claims before export");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const handleEditParagraph = (paragraphId: string, newText: string) => {
    if (!session || !lastInput) return;
    setUndoStack((prev) => [...prev, session]);
    setSession(revalidateEditedCoverLetterParagraph(session, paragraphId, newText, lastInput));
  };

  const handleRegenerateParagraph = async (paragraphId: string) => {
    if (!session || !lastInput) return;
    setUndoStack((prev) => [...prev, session]);
    const next = await regenerateCoverLetterParagraph(session, paragraphId, lastInput);
    setSession(next);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setSession(prev);
  };

  const handleSaveVersion = async () => {
    if (!session || !lastInput) return;
    setSaving(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData?.user) {
        toast.info("Sign in to save versions to your account history; local preview copy preserved.");
        return;
      }
      const { error } = await (supabase as unknown as { from: (t: string) => { insert: (row: unknown) => Promise<{ error: { message: string } | null }> } })
        .from("cover_letter_versions")
        .insert({
          user_id: userData.user.id,
          resume_version_id: lastInput.context.resumeVersionId,
          target_company: lastInput.context.targetCompany,
          target_job_title: lastInput.context.targetJobTitle,
          writing_mode: session.plan.writingMode,
          letter_length: session.plan.length,
          career_persona: session.plan.careerPersona,
          paragraphs: session.paragraphs,
          full_text: session.fullText,
          verification_status: session.overallStatus,
          ai_config_version: session.configVersion,
        });
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success("Cover letter version saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save version");
    } finally {
      setSaving(false);
    }
  };

  const copyText = () => {
    if (!session) return;
    navigator.clipboard.writeText(session.fullText);
    toast.success("Copied to clipboard");
  };

  const downloadTxt = () => {
    if (!session) return;
    const exportCheck = validateCoverLetterForExport(session, true);
    if (exportCheck.warning) {
      toast.warning(exportCheck.warning);
    }
    const blob = new Blob([session.fullText], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = exportCheck.isVerifiedExport ? "cover-letter-verified.txt" : "cover-letter-draft.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="container py-8 sm:py-10 max-w-6xl space-y-6">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="font-display text-[clamp(1.8rem,3.4vw,2.5rem)] font-bold leading-tight">
              Cover Letter Studio
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              Evidence-first cover letters verified against your resume and company facts.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-gradient-card p-5 shadow-card space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <Label htmlFor="cl-company" className="text-sm">Target Company</Label>
              <Input id="cl-company" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="e.g. Infosys" className="mt-1" />
            </div>
            <div>
              <Label htmlFor="cl-role" className="text-sm">Target Role</Label>
              <Input id="cl-role" value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g. Senior Backend Engineer" className="mt-1" />
            </div>
            <div>
              <Label htmlFor="cl-mode" className="text-sm">Writing Mode</Label>
              <select
                id="cl-mode"
                value={writingMode}
                onChange={(e) => setWritingMode(e.target.value as CoverLetterWritingMode)}
                className="mt-1 w-full rounded-md border border-input bg-card px-3 py-2 text-xs"
              >
                <option value="professional">Professional</option>
                <option value="concise">Concise</option>
                <option value="formal">Formal</option>
                <option value="entry_level">Entry-Level</option>
                <option value="internship">Internship</option>
                <option value="career_transition">Career Transition</option>
                <option value="achievement_focused">Achievement-Focused</option>
                <option value="executive">Executive</option>
                <option value="referral_based">Referral-Based</option>
              </select>
            </div>
            <div>
              <Label htmlFor="cl-length" className="text-sm">Length &amp; Persona</Label>
              <div className="mt-1 grid grid-cols-2 gap-1.5">
                <select
                  value={length}
                  onChange={(e) => setLength(e.target.value as CoverLetterLength)}
                  className="rounded-md border border-input bg-card px-2 py-2 text-xs"
                >
                  <option value="short">Short</option>
                  <option value="standard">Standard</option>
                  <option value="detailed">Detailed</option>
                </select>
                <select
                  value={persona}
                  onChange={(e) => setPersona(e.target.value as CoverLetterCareerPersona)}
                  className="rounded-md border border-input bg-card px-2 py-2 text-xs"
                >
                  <option value="experienced">Experienced</option>
                  <option value="fresh_graduate">Fresh Grad</option>
                  <option value="mba_student">MBA Student</option>
                  <option value="undergraduate">Undergrad</option>
                  <option value="internship">Intern</option>
                  <option value="career_switcher">Switcher</option>
                  <option value="manager">Manager</option>
                  <option value="senior_specialist">Senior</option>
                  <option value="executive">Executive</option>
                </select>
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-4">
            <div>
              <Label className="text-sm font-semibold">Your Resume *</Label>
              <Textarea
                value={resume}
                onChange={(e) => setResume(e.target.value)}
                placeholder="Paste your resume text..."
                className="mt-1 min-h-[200px] tabular-nums text-xs"
              />
            </div>
            <div>
              <Label className="text-sm font-semibold">Job Description *</Label>
              <Textarea
                value={jd}
                onChange={(e) => setJd(e.target.value)}
                placeholder="Paste the job description..."
                className="mt-1 min-h-[200px] text-xs"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label className="text-sm font-semibold">Hiring Manager Name (optional — never invented)</Label>
              <Input value={hiringManager} onChange={(e) => setHiringManager(e.target.value)} placeholder="Leave blank for 'Dear Hiring Manager,'" className="mt-1" />
            </div>
            <div>
              <Label className="text-sm font-semibold">Genuine Motivation / Why This Role (optional)</Label>
              <Input value={motivation} onChange={(e) => setMotivation(e.target.value)} placeholder="Optional verified personal interest..." className="mt-1" />
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              onClick={generate}
              disabled={loading}
              size="lg"
              className="bg-gradient-primary text-primary-foreground hover:opacity-90 shadow-glow h-11 px-7 w-full sm:w-auto"
            >
              {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Verifying &amp; Generating...</> : <><Mail className="h-4 w-4 mr-2" /> Generate Verified Cover Letter</>}
            </Button>
          </div>
        </div>

        {session && (
          <CoverLetterStudioV2
            session={session}
            onEditParagraph={handleEditParagraph}
            onRegenerateParagraph={handleRegenerateParagraph}
            onRegenerateAll={generate}
            onUndo={handleUndo}
            canUndo={undoStack.length > 0}
            onSaveVersion={handleSaveVersion}
            onCopy={copyText}
            onExportTxt={downloadTxt}
            saving={saving}
          />
        )}
      </div>
    </div>
  );
}
