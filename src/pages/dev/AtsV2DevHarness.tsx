import { useEffect, useState } from "react";
import { AlertTriangle, FileText, Play, Upload } from "lucide-react";
import {
  AtsResultsDashboardV2,
  type AnalysisStatus,
} from "@/components/ats-v2";
import {
  parseDocumentInput,
  runAtsEngineV2,
  type AtsEngineV2Result,
} from "@/lib/ats-engine-v2";
import { Button } from "@/components/ui/button";

interface SampleProfile {
  id: string;
  label: string;
  industry: string;
  resumeText: string;
  jdText: string;
}

const SAMPLE_PROFILES: SampleProfile[] = [
  {
    id: "tech",
    label: "Technology — Senior Backend",
    industry: "Technology",
    resumeText: `Aarav Sharma\naarav@example.com | +91 9876543210 | Bengaluru, India\nSUMMARY\nSenior Backend Engineer with 6 years building distributed APIs on Amazon Web Services.\nEXPERIENCE\nSenior Software Engineer | CloudScale | Jan 2021 - Present\n- Architected microservices in Python and TypeScript serving 2M+ requests daily.\n- Deployed containerized workloads on AWS ECS and Kubernetes with CI/CD pipelines, cutting deployment time by 45%.\n- Led a team of 5 engineers to migrate PostgreSQL databases with zero downtime.\nEDUCATION\nB.Tech in Computer Science | IIT Madras | 2015 - 2019\nSKILLS\nPython, TypeScript, PostgreSQL, Docker, Kubernetes, Amazon Web Services, CI/CD`,
    jdText: `Senior Backend Engineer\nRequired:\n- 4+ years of experience in Python and TypeScript\n- Hands-on experience with AWS and PostgreSQL\n- Experience with Docker and Kubernetes\nPreferred:\n- CI/CD automation experience`,
  },
  {
    id: "finance",
    label: "Finance & Accounting — FP&A",
    industry: "Finance & Accounting",
    resumeText: `Priya Nair\npriya@example.com | +91 9811122233 | Mumbai, India\nEXPERIENCE\nFinancial Analyst | FinCorp | Mar 2021 - Present\n- Owned Financial Planning and Analysis (FP&A) for a ₹120 Cr business unit.\n- Built automated variance dashboards in Microsoft Excel and Power BI, saving 12 hours weekly.\n- Ensured US GAAP compliance across quarterly close.\nEDUCATION\nMBA Finance | NMIMS Mumbai | 2019 - 2021\nSKILLS\nFinancial Planning and Analysis, Microsoft Excel, Power BI, GAAP`,
    jdText: `FP&A Manager\nRequired:\n- 3+ years in FP&A\n- Proficiency in MS Excel and Power BI\n- CA or MBA Finance\nPreferred:\n- GAAP knowledge`,
  },
  {
    id: "marketing",
    label: "Marketing — Fresh Graduate",
    industry: "Marketing",
    resumeText: `Kabir Kapoor\nkabir@example.com | +91 9877788899 | Gurugram, India\nEXPERIENCE\nDigital Marketing Intern | GrowthLab | May 2024 - Oct 2024\n- Executed Search Engine Optimization (SEO) audits, increasing organic traffic by 28%.\n- Managed CRM email campaigns in HubSpot.\nPROJECTS\nCapstone SEO Strategy\n- Conducted keyword research and on-page optimization.\nEDUCATION\nBBA Marketing | Delhi University | 2021 - 2024\nSKILLS\nSearch Engine Optimization, CRM, Microsoft Excel`,
    jdText: `Junior SEO Analyst\nRequired:\n- Bachelor's degree in Marketing or related field\n- Hands-on experience with SEO\nPreferred:\n- CRM familiarity`,
  },
  {
    id: "healthcare",
    label: "Healthcare — Missing Mandatory",
    industry: "Healthcare",
    resumeText: `Sonal Verma\nsonal@example.com | +91 9866677788 | Noida, India\nEXPERIENCE\nClinic Coordinator | MedCare | Jan 2021 - Present\n- Scheduled 200+ patient appointments weekly and maintained EHR records.\nEDUCATION\nB.Sc Healthcare Management | 2017 - 2020\nSKILLS\nPatient Care, EHR`,
    jdText: `Healthcare Compliance Officer\nRequired:\n- Registered Nurse license required\n- Certified HIPAA Compliance Officer\n- 3+ years clinical experience`,
  },
  {
    id: "general",
    label: "General Resume Audit (No JD)",
    industry: "General",
    resumeText: `Neha Gupta\nneha@example.com | +91 9833344455 | Pune, India\nEXPERIENCE\nData Analyst | MetricsLab | Jan 2022 - Present\n- Automated SQL and Power BI reporting saving 10 hours weekly across 4 departments.\n- Standardized data quality checks, reducing reconciliation errors by 35%.\nEDUCATION\nB.Sc Statistics | Pune University | 2018 - 2021\nSKILLS\nSQL, Power BI, Microsoft Excel`,
    jdText: "",
  },
  {
    id: "corrupted",
    label: "Unreadable CID-Corrupted Document",
    industry: "Diagnostics",
    resumeText: `(cid:12) (cid:45) (cid:99) (cid:102) (cid:11) (cid:88) (cid:14) (cid:27)`,
    jdText: `Software Engineer\nRequired:\n- Python, SQL`,
  },
];

export default function AtsV2DevHarness() {
  const [selectedId, setSelectedId] = useState("tech");
  const [resumeText, setResumeText] = useState(SAMPLE_PROFILES[0].resumeText);
  const [jdText, setJdText] = useState(SAMPLE_PROFILES[0].jdText);
  const [status, setStatus] = useState<AnalysisStatus>("idle");
  const [result, setResult] = useState<AtsEngineV2Result | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const runAnalysis = async (rText = resumeText, jText = jdText) => {
    setStatus("analyzing");
    setErrorMessage(null);
    try {
      const res = await runAtsEngineV2({
        userId: "dev-harness-user",
        input: { kind: "text", text: rText },
        jobDescription: jText || undefined,
        bypassCache: true,
      });
      setResult(res);
      setStatus(res.documentDiagnostics.status === "unreadable" ? "unreadable_document" : "success");
    } catch (err) {
      setStatus("api_error");
      setErrorMessage(err instanceof Error ? err.message : "Failed to run ATS Engine 2.0");
    }
  };

  useEffect(() => {
    void runAnalysis(SAMPLE_PROFILES[0].resumeText, SAMPLE_PROFILES[0].jdText);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectProfile = (p: SampleProfile) => {
    setSelectedId(p.id);
    setResumeText(p.resumeText);
    setJdText(p.jdText);
    void runAnalysis(p.resumeText, p.jdText);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatus("parsing");
    const parsed = await parseDocumentInput({ kind: "file", file });
    setResumeText(parsed.rawText);
    const res = await runAtsEngineV2({
      userId: "dev-harness-user",
      input: { kind: "file", file },
      jobDescription: jdText || undefined,
      bypassCache: true,
    });
    setResult(res);
    setStatus(res.documentDiagnostics.status === "unreadable" ? "unreadable_document" : "success");
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-2 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-center gap-2">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        <span>Development-Only ATS Engine 2.0 Harness (Not exposed in production builds)</span>
      </div>

      <div className="container max-w-6xl py-6 space-y-6">
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <FileText className="h-4 w-4 text-primary" />
              <span>Synthetic Profile Presets</span>
            </div>
            <label className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-md border border-border bg-background hover:bg-muted cursor-pointer">
              <Upload className="h-3.5 w-3.5" />
              <span>Upload PDF/DOCX</span>
              <input type="file" accept=".pdf,.docx,.txt" className="hidden" onChange={handleFileUpload} />
            </label>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_PROFILES.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectProfile(p)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  selectedId === p.id
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-muted-foreground border-border hover:text-foreground"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            <textarea
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              rows={4}
              aria-label="Resume text input"
              className="w-full rounded-lg border border-border bg-background p-2.5 text-xs font-mono"
            />
            <textarea
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              rows={4}
              placeholder="Leave empty for General Resume Audit mode..."
              aria-label="Job description input"
              className="w-full rounded-lg border border-border bg-background p-2.5 text-xs font-mono"
            />
          </div>

          <div className="flex justify-end">
            <Button type="button" size="sm" onClick={() => void runAnalysis()}>
              <Play className="h-3.5 w-3.5 mr-1.5" /> Run ATS Engine 2.0
            </Button>
          </div>
        </div>

        <AtsResultsDashboardV2
          result={result}
          status={status}
          errorMessage={errorMessage}
          onRetry={() => void runAnalysis()}
          onAddJd={() => {
            setJdText(SAMPLE_PROFILES[0].jdText);
            void runAnalysis(resumeText, SAMPLE_PROFILES[0].jdText);
          }}
        />
      </div>
    </div>
  );
}
