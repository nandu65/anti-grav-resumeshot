import { useState } from "react";
import { GitCompare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Navbar } from "@/components/Navbar";
import { DiffView } from "@/components/DiffView";
import { compareResumeVersionsV2, type V2VersionComparison } from "@/lib/atsService";

export default function DiffTool() {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [jd, setJd] = useState("");
  const [show, setShow] = useState(false);
  const [v2Compare, setV2Compare] = useState<V2VersionComparison | null>(null);

  const handleCompare = async () => {
    setShow(true);
    if (a.trim() && b.trim()) {
      const cmp = await compareResumeVersionsV2(a, b, jd);
      setV2Compare(cmp);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="container py-10 max-w-5xl">
        <div className="flex items-center gap-3 mb-8">
          <div className="h-12 w-12 rounded-xl bg-gradient-primary text-primary-foreground flex items-center justify-center shadow-glow">
            <GitCompare className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight">Before / After Diff</h1>
            <p className="text-muted-foreground text-sm mt-1">
              Compare two resume versions with word-level highlighting and ATS Engine 2.0 score delta verification.
            </p>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-border bg-gradient-card p-6 shadow-card">
            <Label className="text-xs">Original</Label>
            <Textarea value={a} onChange={(e) => setA(e.target.value)}
              placeholder="Paste the original text..." className="mt-1.5 min-h-[220px] font-mono text-xs" />
          </div>
          <div className="rounded-2xl border border-border bg-gradient-card p-6 shadow-card">
            <Label className="text-xs">Tailored / Improved</Label>
            <Textarea value={b} onChange={(e) => setB(e.target.value)}
              placeholder="Paste the improved version..." className="mt-1.5 min-h-[220px] font-mono text-xs" />
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-border bg-card p-4">
          <Label className="text-xs">Optional Target Job Description (for measured V2 score delta)</Label>
          <Textarea
            value={jd}
            onChange={(e) => setJd(e.target.value)}
            placeholder="Paste target JD to evaluate both versions under identical ATS Engine 2.0 rules..."
            className="mt-1.5 min-h-[90px] text-xs"
          />
        </div>

        <div className="mt-6 flex justify-end">
          <Button onClick={handleCompare} size="lg"
            className="bg-gradient-primary text-primary-foreground hover:opacity-90 shadow-glow h-12 px-8">
            Show diff & V2 comparison
          </Button>
        </div>

        {show && v2Compare && (
          <div className="mt-6 rounded-2xl border border-border bg-card p-5 space-y-2 text-xs" data-testid="diff-v2-delta">
            <div className="font-semibold text-sm">
              Measured Engine v{v2Compare.engineVersion} Delta (Config v{v2Compare.scoringConfigVersion})
            </div>
            <div className="flex flex-wrap gap-4 font-mono">
              {v2Compare.versionA.scores.jobCompatibility && v2Compare.versionB.scores.jobCompatibility && (
                <span>
                  Job Compatibility: {v2Compare.versionA.scores.jobCompatibility.score} → {v2Compare.versionB.scores.jobCompatibility.score}
                </span>
              )}
              <span>
                ATS Readiness: {v2Compare.versionA.scores.atsReadiness.score} → {v2Compare.versionB.scores.atsReadiness.score}
              </span>
              <span>
                Recruiter Quality: {v2Compare.versionA.scores.recruiterQuality?.score ?? "—"} → {v2Compare.versionB.scores.recruiterQuality?.score ?? "—"}
              </span>
            </div>
          </div>
        )}

        {show && (
          <div className="mt-6 rounded-2xl border border-border bg-card p-6 shadow-card">
            <h2 className="font-display font-semibold mb-4">Word-Level Diff</h2>
            <DiffView original={a} improved={b} />
          </div>
        )}
      </div>
    </div>
  );
}
