import { useState } from "react";
import { Loader2 } from "lucide-react";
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
  runCompanyIntelligence,
  type CompanyIdentityOption,
  type CompanyIntelligenceReport,
} from "@/lib/ats-engine-v2";
import { companyBriefProvider } from "@/lib/companyBrief";
import { CompanyIntelligenceDashboardV2 } from "@/components/ats-v2/CompanyIntelligenceDashboardV2";

const Sample = () => (
  <div className="space-y-5 leading-relaxed">
    <div>
      <h2 className="font-display text-xl font-bold">Lumen Foods</h2>
      <p className="mt-1">Sells snacks and ready-to-cook mixes in 40 cities, mostly through small shops.</p>
    </div>
    <div>
      <h3 className="font-semibold">What the role needs</h3>
      <p className="mt-1">Launch plans for two snack brands, and market research to back them up.</p>
    </div>
    <div>
      <h3 className="font-semibold">Questions to ask them</h3>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        <li>Which brand needs the most help this year?</li>
        <li>How much time do trainees spend with dealers?</li>
      </ul>
    </div>
  </div>
);

export default function CompanyBriefTool() {
  return (
    <ProTool title="Company brief" desc="A short read on the company before your interview." sample={<Sample />}>
      <CompanyBrief />
    </ProTool>
  );
}

function CompanyBrief() {
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [url, setUrl] = useState("");
  const [jd, setJd] = useState("");
  const [resume, setResume] = useState("");
  const [notes, setNotes] = useState("");
  const [report, setReport] = useState<CompanyIntelligenceReport | null>(null);
  const [loading, setLoading] = useState(false);

  const runResearch = async (override?: CompanyIdentityOption, forceRefresh = false) => {
    const companyName = override?.companyName || company.trim();
    const website = url.trim();
    if (!companyName) {
      toast.error("Enter a company name");
      return;
    }
    setLoading(true);
    try {
      const { data: userData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
      const candidateId = userData?.user?.id || "local-preview-user";

      const context =
        resume.trim() || jd.trim()
          ? buildJobApplicationContext({
              candidateId,
              resumeText: resume.trim() || `${role.trim() || "Target"} applicant`,
              targetCompany: companyName,
              targetJobTitle: role.trim() || undefined,
              jobDescription: jd.trim() || undefined,
            })
          : undefined;

      const result = await runCompanyIntelligence({
        companyName,
        officialWebsite: override?.officialWebsite || (website && (/^[a-z][a-z0-9+.-]*:/i.test(website) ? website : `https://${website}`)) || undefined,
        companyDomain: override?.domain,
        location: override?.location,
        userProvidedCompanyNotes: notes.trim() || undefined,
        context,
        forceRefresh,
      }, companyBriefProvider);

      setReport(result);
      if (result.identity.status === "ambiguous") {
        toast.info("Multiple organizations matched — please select the intended company.");
      } else if (result.researchMode === "unavailable" || result.researchMode === "user_provided_only") {
        toast.warning("No sourced company facts found. See the note at the top of the report.");
      } else {
        toast.success("Company brief ready");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="container py-8 sm:py-10 max-w-6xl space-y-6">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="font-display text-[clamp(1.8rem,3.4vw,2.5rem)] font-bold leading-tight">
              Company Intelligence Brief
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              Source-attributed company research, role alignment, and evidence-backed interview preparation.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-gradient-card p-5 shadow-card space-y-4">
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="co" className="text-sm">Company name *</Label>
              <Input id="co" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="e.g. Stripe, Apollo, TCS" className="mt-1" />
            </div>
            <div>
              <Label htmlFor="rl" className="text-sm">Target Role (optional)</Label>
              <Input id="rl" value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g. Senior Engineer" className="mt-1" />
            </div>
            <div>
              <Label htmlFor="url" className="text-sm">Official Website URL (optional)</Label>
              <Input id="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." className="mt-1" />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label className="text-sm font-semibold">Job Description (optional — enables Role Intelligence)</Label>
              <Textarea value={jd} onChange={(e) => setJd(e.target.value)} placeholder="Paste target JD..." className="mt-1 min-h-[100px] text-xs" />
            </div>
            <div>
              <Label className="text-sm font-semibold">Your Resume (optional)</Label>
              <Textarea value={resume} onChange={(e) => setResume(e.target.value)} placeholder="Paste resume for Candidate Alignment & STAR prep..." className="mt-1 min-h-[100px] text-xs tabular-nums" />
            </div>
          </div>

          <div>
            <Label className="text-sm font-semibold">User-Provided Company Notes (optional — labelled as user-provided)</Label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Any verified details you already have..." className="mt-1" />
          </div>

          <div className="flex justify-end">
            <Button
              onClick={() => runResearch(undefined, false)}
              disabled={loading}
              size="lg"
              className="bg-gradient-primary text-primary-foreground hover:opacity-90 shadow-glow h-11 px-7 w-full sm:w-auto"
            >
              {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Researching...</> : <>Generate Company Intelligence</>}
            </Button>
          </div>
        </div>

        {report && (
          <CompanyIntelligenceDashboardV2
            report={report}
            onSelectAmbiguousCompany={(opt) => {
              setCompany(opt.companyName);
              if (opt.officialWebsite) setUrl(opt.officialWebsite);
              runResearch(opt, false);
            }}
            onRefreshResearch={() => runResearch(undefined, true)}
            loading={loading}
          />
        )}
      </div>
    </div>
  );
}
