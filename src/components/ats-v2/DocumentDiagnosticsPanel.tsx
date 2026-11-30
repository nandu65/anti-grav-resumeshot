import { AlertOctagon, AlertTriangle, CheckCircle2, FileWarning, Info, Slash } from "lucide-react";
import type { AtsEngineV2Result } from "@/lib/ats-engine-v2";

const DIAGNOSTIC_LABELS: Record<string, string> = {
  pdf_text_layer_check: "PDF / DOCX text layer verification (requires uploaded file)",
  font_encoding_check: "Embedded font & Unicode glyph encoding check",
  image_only_pdf_check: "Scanned / image-only PDF detection",
  pdf_text_clipping_check: "Page margin & text clipping geometry check",
  pdf_column_geometry_check: "Multi-column bounding-box & reading-order geometry",
  physical_table_layout_check: "Physical PDF/DOCX table layout detection",
  reading_order_check: "Document reading-order verification",
  section_extraction_check: "Section heading recognition",
  date_format_check: "Date format extraction & consistency",
  contact_extraction_check: "Contact header extraction",
};

function formatDiagnosticLabel(code: string): string {
  return DIAGNOSTIC_LABELS[code] || code.replace(/_/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
}

export function DocumentDiagnosticsPanel({ result }: { result: AtsEngineV2Result }) {
  const diag = result.documentDiagnostics;
  const confirmedErrors = diag.issues.filter((i) => i.severity === "confirmed_error");
  const risks = diag.issues.filter((i) => i.severity === "compatibility_risk");
  const infos = diag.issues.filter((i) => i.severity === "info");

  const isUnreadable = diag.status === "unreadable";
  const isBinaryDoc =
    result.canonicalResume.metadata.fileType === "pdf" ||
    result.canonicalResume.metadata.fileType === "docx";

  const passedChecks: string[] = [];
  if (!isUnreadable) {
    if (isBinaryDoc) {
      if (!diag.isCorrupted && !diag.fontEncodingIssues) {
        passedChecks.push("Physical document text layer parsed without font or structure corruption");
      }
      if (!diag.isImageOnlyPdf && !diag.hasInsufficientTextLayer) {
        passedChecks.push("Extractable PDF/DOCX text layer verified");
      }
      if (diag.readingOrderConfidence !== null && !diag.multiColumnInterleavingRisk) {
        passedChecks.push(
          diag.multiColumnDetected
            ? "Multi-column layout separated cleanly without interleaving risk"
            : "Clean single-stream physical reading order"
        );
      }
      if (!diag.complexTablesDetected) passedChecks.push("No complex document layout tables detected");
    } else {
      passedChecks.push("Text / structured content readable (content-structure check only)");
      if (diag.missingSections.length === 0) {
        passedChecks.push("Standard content sections detected (Experience, Education, Skills)");
      }
    }
    if (diag.contactExtractionStatus.emailFound && diag.contactExtractionStatus.phoneFound) {
      passedChecks.push("Contact email and phone extracted from content");
    }
    if (diag.dateFormatConsistency.consistent) passedChecks.push("Date formatting is consistent across entries");
  }

  return (
    <div className="space-y-5" data-testid="document-diagnostics-panel">
      {/* Status Banner */}
      <div className="rounded-xl border border-border bg-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs text-muted-foreground">Document Parse Status</div>
          <div className="text-xl font-bold text-foreground capitalize mt-0.5 flex items-center gap-2">
            {diag.status === "ok" && <CheckCircle2 className="h-5 w-5 text-emerald-500" />}
            {diag.status === "degraded" && <AlertTriangle className="h-5 w-5 text-amber-500" />}
            {diag.status === "unreadable" && <AlertOctagon className="h-5 w-5 text-rose-500" />}
            <span>{diag.status}</span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Source: {result.canonicalResume.metadata.fileType.toUpperCase()} · Parser: {result.canonicalResume.metadata.parserUsed} · {result.canonicalResume.metadata.wordCount} words
          </p>
        </div>

        <div className="text-right">
          <div className="text-xs text-muted-foreground">Est. Parse Confidence (Uncalibrated)</div>
          <div className="text-2xl font-bold font-mono text-foreground">{Math.round(diag.parseConfidence * 100)}%</div>
          <div className="text-[11px] text-muted-foreground">
            Reading order: {diag.readingOrderConfidence !== null ? `${Math.round(diag.readingOrderConfidence * 100)}%` : "Unavailable"}
          </div>
        </div>
      </div>

      {/* OCR Limitation Notice for Image-Only PDFs */}
      {diag.isImageOnlyPdf && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-800 dark:text-rose-200 space-y-1.5">
          <div className="font-semibold flex items-center gap-1.5">
            <FileWarning className="h-4 w-4" /> Image-Only / Scanned PDF Detected (OCR Not Enabled)
          </div>
          <p>
            ResumeShot does not currently perform Optical Character Recognition (OCR) on scanned image PDFs. Because no text layer could be extracted, Job Compatibility scoring has been withheld rather than guessed.
          </p>
          <p className="font-medium">
            Next step: Re-export your resume directly from Word, Google Docs, or the ResumeShot Builder as a text-selectable PDF or DOCX file.
          </p>
        </div>
      )}

      {/* Confirmed Errors */}
      {confirmedErrors.length > 0 && (
        <div className="rounded-xl border border-rose-500/30 bg-card p-5 space-y-3">
          <h3 className="text-sm font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
            <AlertOctagon className="h-4 w-4" /> Confirmed Parsing Errors ({confirmedErrors.length})
          </h3>
          <div className="space-y-2">
            {confirmedErrors.map((err) => (
              <div key={err.code} className="rounded-lg border border-rose-500/20 bg-rose-500/5 p-3 text-xs space-y-1">
                <div className="font-semibold text-foreground">{err.message}</div>
                <p className="text-muted-foreground">{err.detail}</p>
                <p className="text-primary font-medium">Fix: {err.remediation}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Compatibility Risks */}
      {risks.length > 0 && (
        <div className="rounded-xl border border-amber-500/30 bg-card p-5 space-y-3">
          <h3 className="text-sm font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4" /> Potential Compatibility Risks ({risks.length})
          </h3>
          <div className="space-y-2">
            {risks.map((r) => (
              <div key={r.code} className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-xs space-y-1">
                <div className="font-semibold text-foreground">{r.message}</div>
                <p className="text-muted-foreground">{r.detail}</p>
                <p className="text-foreground/90">Suggestion: {r.remediation}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Passed Checks, Informational & Unavailable Checks */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-border bg-card p-5 space-y-2.5">
          <h3 className="text-sm font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4" /> Passed Checks ({passedChecks.length})
          </h3>
          <ul className="space-y-1.5 text-xs text-foreground/90">
            {passedChecks.map((c, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                <span>{c}</span>
              </li>
            ))}
          </ul>
          {infos.length > 0 && (
            <div className="pt-2 border-t border-border space-y-1">
              {infos.map((inf) => (
                <div key={inf.code} className="flex items-start gap-1.5 text-xs text-muted-foreground">
                  <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>{inf.message}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-border bg-card p-5 space-y-2.5">
          <h3 className="text-sm font-semibold text-muted-foreground flex items-center gap-1.5">
            <Slash className="h-4 w-4" /> Unavailable Checks ({diag.unavailableDiagnostics.length})
          </h3>
          {diag.unavailableDiagnostics.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              All binary layout and text-layer diagnostics were executed for this document.
            </p>
          ) : (
            <div className="space-y-1.5 text-xs text-muted-foreground">
              <p>
                Because this analysis used <span className="font-medium text-foreground">{result.canonicalResume.metadata.fileType}</span> input instead of an uploaded PDF/DOCX file, the following checks were not applicable:
              </p>
              <ul className="list-disc pl-4 space-y-1 text-xs">
                {diag.unavailableDiagnostics.map((u) => (
                  <li key={u}>{formatDiagnosticLabel(u)}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
