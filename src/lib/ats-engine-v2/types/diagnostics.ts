import { z } from "zod";

export const DiagnosticSeverityEnum = z.enum([
  "confirmed_error",
  "compatibility_risk",
  "info",
]);
export type DiagnosticSeverity = z.infer<typeof DiagnosticSeverityEnum>;

export const DiagnosticIssueSchema = z.object({
  code: z.string(),
  severity: DiagnosticSeverityEnum,
  category: z.enum([
    "text_layer",
    "encoding",
    "reading_order",
    "layout",
    "sections",
    "dates",
    "contact",
    "duplication",
    "file_integrity",
  ]),
  message: z.string(),
  detail: z.string(),
  remediation: z.string(),
  available: z.boolean().default(true),
});
export type DiagnosticIssue = z.infer<typeof DiagnosticIssueSchema>;

export const DocumentDiagnosticsSchema = z.object({
  status: z.enum(["ok", "degraded", "unreadable"]),
  parseConfidence: z.number().min(0).max(1),
  isImageOnlyPdf: z.boolean(),
  hasInsufficientTextLayer: z.boolean(),
  isCorrupted: z.boolean(),
  cidGlyphCount: z.number().int().nonnegative(),
  garbledGlyphRatio: z.number().min(0).max(1),
  fontEncodingIssues: z.boolean(),
  readingOrderConfidence: z.number().min(0).max(1).nullable(),
  multiColumnDetected: z.boolean(),
  multiColumnInterleavingRisk: z.boolean(),
  complexTablesDetected: z.boolean(),
  textInImagesSuspected: z.boolean(),
  textClippingSuspected: z.boolean(),
  missingSections: z.array(z.string()),
  ambiguousHeadings: z.array(z.string()),
  dateFormatConsistency: z.object({
    consistent: z.boolean(),
    formatsDetected: z.array(z.string()),
    issues: z.array(z.string()),
  }),
  contactExtractionStatus: z.object({
    emailFound: z.boolean(),
    phoneFound: z.boolean(),
    nameFound: z.boolean(),
    locationFound: z.boolean(),
  }),
  duplicateContentDetected: z.boolean(),
  headerFooterIssues: z.array(z.string()),
  issues: z.array(DiagnosticIssueSchema),
  unavailableDiagnostics: z.array(z.string()),
});
export type DocumentDiagnostics = z.infer<typeof DocumentDiagnosticsSchema>;
