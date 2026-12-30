import React, { useState, useMemo } from "react";
import { CheckCircle2, AlertCircle, Plus, Target, Zap, FileText } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ResumeData } from "@/lib/resumeTemplates";

export interface TargetJobKeywordDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resumeData: ResumeData;
  targetJd?: string;
  onTargetJdChange?: (jd: string) => void;
  onInjectKeyword: (keyword: string) => void;
}

const COMMON_TECH_KEYWORDS = [
  "React", "TypeScript", "JavaScript", "Next.js", "Node.js", "Python", "Java", "Go", "Golang",
  "AWS", "Azure", "GCP", "Docker", "Kubernetes", "GraphQL", "REST APIs", "Microservices",
  "PostgreSQL", "MongoDB", "Redis", "Kafka", "CI/CD", "Git", "System Design", "Agile", "Scrum",
  "Unit Testing", "Jest", "Tailwind CSS", "Redux", "SQL", "p99 Latency", "A/B Testing", "GTM Strategy",
  "Data Pipelines", "PyTorch", "TensorFlow", "Distributed Systems", "Security", "OAuth", "Terraform"
];

export function TargetJobKeywordDrawer({
  open,
  onOpenChange,
  resumeData,
  targetJd = "",
  onTargetJdChange,
  onInjectKeyword,
}: TargetJobKeywordDrawerProps) {
  const [localJd, setLocalJd] = useState("");
  const jobDescription = onTargetJdChange ? targetJd : localJd;
  const setJobDescription = (val: string) => {
    if (onTargetJdChange) {
      onTargetJdChange(val);
    } else {
      setLocalJd(val);
    }
  };

  // Aggregate all text from the current resume
  const resumeFullText = useMemo(() => {
    const skillItems = (resumeData.skills || []).flatMap((s) => [s.category, ...(s.items || [])]);
    const expItems = (resumeData.experience || []).flatMap((e) => [e.role, e.company, e.location, ...(e.bullets || [])]);
    const projItems = (resumeData.projects || []).flatMap((p) => [p.name, p.tech, ...(p.bullets || [])]);
    const leadItems = (resumeData.leadership || []).flatMap((l) => [l.role, l.organization, ...(l.bullets || [])]);
    const eduItems = (resumeData.education || []).flatMap((ed) => [ed.school, ed.degree, ed.details]);

    const parts: string[] = [
      resumeData.name,
      resumeData.summary,
      ...skillItems,
      ...expItems,
      ...projItems,
      ...leadItems,
      ...eduItems,
      ...(resumeData.certifications || []),
    ];
    return parts.filter(Boolean).join(" ").toLowerCase();
  }, [resumeData]);

  // Extract keywords from the job description
  const { matchedKeywords, missingKeywords, score } = useMemo(() => {
    if (!jobDescription.trim()) {
      return { matchedKeywords: [], missingKeywords: [], score: 0 };
    }

    const jdText = jobDescription.toLowerCase();
    const foundInJd = COMMON_TECH_KEYWORDS.filter((kw) => jdText.includes(kw.toLowerCase()));

    const uniqueKeywords = Array.from(new Set([...foundInJd]));

    const matched: string[] = [];
    const missing: string[] = [];

    for (const kw of uniqueKeywords) {
      if (resumeFullText.includes(kw.toLowerCase())) {
        matched.push(kw);
      } else {
        missing.push(kw);
      }
    }

    const matchRate = uniqueKeywords.length > 0 ? Math.round((matched.length / uniqueKeywords.length) * 100) : 0;

    return { matchedKeywords: matched, missingKeywords: missing, score: matchRate };
  }, [jobDescription, resumeFullText]);

  const handleInsertKeyword = (kw: string) => {
    onInjectKeyword(kw);
  };

  const handleAutoInjectAll = () => {
    if (missingKeywords.length === 0) return;
    missingKeywords.forEach((kw) => onInjectKeyword(kw));
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-lg bg-card border-l border-border text-foreground p-0 flex flex-col justify-between">
        <SheetHeader className="p-6 pb-4 border-b border-border">
          <div className="flex items-center gap-2 text-xs font-bold text-primary">
            <Target className="h-4 w-4" /> Live ATS Keyword Radar
          </div>
          <SheetTitle className="text-lg font-bold text-foreground">
            Target Job Description Ingestion
          </SheetTitle>
          <p className="text-xs text-muted-foreground">
            Paste the job description you're applying for. We'll cross-reference your resume in real time.
          </p>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
          {/* Textarea for Job Description */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-muted-foreground flex items-center justify-between">
              <span>Paste Target Job Description</span>
              {jobDescription.length > 0 && (
                <button
                  type="button"
                  onClick={() => setJobDescription("")}
                  className="text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  Clear
                </button>
              )}
            </label>
            <Textarea
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste job requirements, responsibilities, or skills list here..."
              rows={5}
              className="bg-card border-border text-xs text-foreground placeholder:text-muted-foreground rounded-xl focus:border-primary focus:ring-1 focus:ring-primary resize-none"
            />
          </div>

          {jobDescription.trim().length > 0 ? (
            <div className="space-y-5">
              {/* Score Card */}
              <div className="p-4 rounded-xl bg-surface border border-border flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-muted-foreground">
                    ATS Keyword Match Rate
                  </div>
                  <div className="text-2xl font-bold text-foreground tabular-nums mt-0.5">
                    {score}%
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {matchedKeywords.length} matched / {missingKeywords.length} missing
                  </div>
                </div>

                {missingKeywords.length > 0 && (
                  <Button
                    size="sm"
                    onClick={handleAutoInjectAll}
                    className="bg-primary hover:bg-primary text-primary-foreground font-bold text-xs rounded-xl shadow-md cursor-pointer"
                  >
                    <Zap className="h-3.5 w-3.5 mr-1" /> Inject All ({missingKeywords.length})
                  </Button>
                )}
              </div>

              {/* Missing Keywords List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-destructive flex items-center gap-1.5">
                    <AlertCircle className="h-3.5 w-3.5" /> Missing Keywords ({missingKeywords.length})
                  </span>
                  <span className="text-xs text-muted-foreground">Click (+) to add to skills</span>
                </div>

                {missingKeywords.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {missingKeywords.map((kw) => (
                      <button
                        key={kw}
                        type="button"
                        onClick={() => handleInsertKeyword(kw)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-destructive/10 hover:bg-destructive/20 text-destructive border border-destructive/25 text-xs tabular-nums transition-all group cursor-pointer"
                        title="Add to skills"
                      >
                        <span>{kw}</span>
                        <Plus className="h-3 w-3 group-hover:scale-125 transition-transform" />
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground italic">No missing critical keywords detected!</p>
                )}
              </div>

              {/* Matched Keywords List */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-primary flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Matched Keywords ({matchedKeywords.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {matchedKeywords.map((kw) => (
                    <span
                      key={kw}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary/10 text-primary border border-primary/25 text-xs tabular-nums"
                    >
                      <CheckCircle2 className="h-3 w-3 text-primary" />
                      {kw}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-8 text-center rounded-xl border border-dashed border-border bg-card">
              <FileText className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-xs font-semibold text-muted-foreground">Paste any job description above</p>
              <p className="text-xs text-muted-foreground mt-1">
                We'll extract requirements and highlight gaps in real time.
              </p>
            </div>
          )}
        </div>

        <div className="p-4 px-6 border-t border-border bg-background flex items-center justify-between">
          <span className="text-xs text-muted-foreground">
            Real-time scanner updates as you edit the resume.
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="border-border bg-surface text-muted-foreground cursor-pointer"
          >
            Done
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
