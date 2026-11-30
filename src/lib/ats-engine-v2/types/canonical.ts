import { z } from "zod";

export const ATS_ENGINE_V2_VERSION = "2.0.0";
export const CANONICAL_SCHEMA_VERSION = "2.0.0";

export const SourceLocationSchema = z.object({
  page: z.number().int().positive().optional(),
  lineStart: z.number().int().nonnegative().optional(),
  lineEnd: z.number().int().nonnegative().optional(),
  charStart: z.number().int().nonnegative().optional(),
  charEnd: z.number().int().nonnegative().optional(),
});
export type SourceLocation = z.infer<typeof SourceLocationSchema>;

export function createExtractedFactSchema<T extends z.ZodTypeAny>(valueSchema: T) {
  return z.object({
    value: valueSchema,
    originalText: z.string(),
    normalizedValue: z.string(),
    sourceSection: z.string(),
    sourceLocation: SourceLocationSchema.optional(),
    confidence: z.number().min(0).max(1),
    isInferred: z.boolean(),
  });
}

export const ExtractedStringFactSchema = createExtractedFactSchema(z.string());
export type ExtractedStringFact = z.infer<typeof ExtractedStringFactSchema>;

export const DateIntervalSchema = z.object({
  rawStart: z.string(),
  rawEnd: z.string(),
  normalizedStart: z.string().nullable(), // YYYY-MM or YYYY
  normalizedEnd: z.string().nullable(),   // YYYY-MM, YYYY, or null if present
  isCurrent: z.boolean(),
  startPrecision: z.enum(["month", "year", "unknown"]),
  endPrecision: z.enum(["month", "year", "present", "unknown"]),
  durationMonths: z.number().nonnegative().nullable(),
  confidence: z.number().min(0).max(1),
});
export type DateInterval = z.infer<typeof DateIntervalSchema>;

export const ContactInfoSchema = z.object({
  name: ExtractedStringFactSchema.nullable(),
  headline: ExtractedStringFactSchema.nullable(),
  email: ExtractedStringFactSchema.nullable(),
  phone: ExtractedStringFactSchema.nullable(),
  location: ExtractedStringFactSchema.nullable(),
  linkedin: ExtractedStringFactSchema.nullable(),
  github: ExtractedStringFactSchema.nullable(),
  portfolio: ExtractedStringFactSchema.nullable(),
  links: z.array(
    z.object({
      label: z.string(),
      url: z.string(),
      sourceSection: z.string(),
      confidence: z.number().min(0).max(1),
    })
  ),
});
export type ContactInfo = z.infer<typeof ContactInfoSchema>;

export const ExperienceEntrySchema = z.object({
  id: z.string(),
  company: ExtractedStringFactSchema,
  role: ExtractedStringFactSchema,
  location: z.string().default(""),
  dates: DateIntervalSchema,
  employmentType: z.enum(["full-time", "part-time", "contract", "internship", "freelance", "unknown"]),
  bullets: z.array(ExtractedStringFactSchema),
  extractedSkills: z.array(z.string()),
  confidence: z.number().min(0).max(1),
});
export type ExperienceEntry = z.infer<typeof ExperienceEntrySchema>;

export const EducationLevelEnum = z.enum([
  "high_school",
  "diploma",
  "associate",
  "bachelors",
  "masters",
  "doctorate",
  "professional_charter",
  "bootcamp_certificate",
  "other",
]);
export type EducationLevel = z.infer<typeof EducationLevelEnum>;

export const EducationEntrySchema = z.object({
  id: z.string(),
  institution: ExtractedStringFactSchema,
  degree: ExtractedStringFactSchema,
  normalizedLevel: EducationLevelEnum,
  fieldOfStudy: z.string().default(""),
  location: z.string().default(""),
  dates: DateIntervalSchema,
  gpa: z.string().optional(),
  honors: z.string().optional(),
  details: z.string().default(""),
  confidence: z.number().min(0).max(1),
});
export type EducationEntry = z.infer<typeof EducationEntrySchema>;

export const ProjectEntrySchema = z.object({
  id: z.string(),
  name: ExtractedStringFactSchema,
  role: z.string().optional(),
  techStack: z.array(z.string()),
  dates: DateIntervalSchema.optional(),
  url: z.string().optional(),
  isAcademic: z.boolean(),
  bullets: z.array(ExtractedStringFactSchema),
  confidence: z.number().min(0).max(1),
});
export type ProjectEntry = z.infer<typeof ProjectEntrySchema>;

export const CertificationEntrySchema = z.object({
  id: z.string(),
  name: ExtractedStringFactSchema,
  issuer: z.string().optional(),
  issueDate: z.string().optional(),
  expiryDate: z.string().optional(),
  credentialId: z.string().optional(),
  confidence: z.number().min(0).max(1),
});
export type CertificationEntry = z.infer<typeof CertificationEntrySchema>;

export const LicenseEntrySchema = z.object({
  id: z.string(),
  name: ExtractedStringFactSchema,
  licensingBody: z.string().optional(),
  licenseNumber: z.string().optional(),
  status: z.enum(["active", "expired", "unspecified"]).default("unspecified"),
  confidence: z.number().min(0).max(1),
});
export type LicenseEntry = z.infer<typeof LicenseEntrySchema>;

export const OrganizationRoleEntrySchema = z.object({
  id: z.string(),
  organization: ExtractedStringFactSchema,
  role: ExtractedStringFactSchema,
  location: z.string().default(""),
  dates: DateIntervalSchema,
  bullets: z.array(ExtractedStringFactSchema),
  confidence: z.number().min(0).max(1),
});
export type OrganizationRoleEntry = z.infer<typeof OrganizationRoleEntrySchema>;

export const LanguageEntrySchema = z.object({
  language: ExtractedStringFactSchema,
  proficiency: z.string().optional(),
});
export type LanguageEntry = z.infer<typeof LanguageEntrySchema>;

export const PublicationEntrySchema = z.object({
  id: z.string(),
  title: ExtractedStringFactSchema,
  venue: z.string().optional(),
  date: z.string().optional(),
  url: z.string().optional(),
});
export type PublicationEntry = z.infer<typeof PublicationEntrySchema>;

export const AwardEntrySchema = z.object({
  id: z.string(),
  title: ExtractedStringFactSchema,
  issuer: z.string().optional(),
  date: z.string().optional(),
  description: z.string().optional(),
});
export type AwardEntry = z.infer<typeof AwardEntrySchema>;

export const CustomSectionSchema = z.object({
  heading: z.string(),
  normalizedHeading: z.string(),
  items: z.array(ExtractedStringFactSchema),
});
export type CustomSection = z.infer<typeof CustomSectionSchema>;

export const DocumentMetadataSchema = z.object({
  fileName: z.string().optional(),
  fileType: z.enum(["pdf", "docx", "txt", "builder_json", "raw_text"]),
  pageCount: z.number().int().nonnegative().optional(),
  wordCount: z.number().int().nonnegative(),
  charCount: z.number().int().nonnegative(),
  parsedAt: z.string(),
  parserUsed: z.string(),
  isBuilderData: z.boolean(),
});
export type DocumentMetadata = z.infer<typeof DocumentMetadataSchema>;

export const CanonicalResumeSchema = z.object({
  schemaVersion: z.string(),
  metadata: DocumentMetadataSchema,
  contact: ContactInfoSchema,
  summary: ExtractedStringFactSchema.nullable(),
  workExperience: z.array(ExperienceEntrySchema),
  internshipExperience: z.array(ExperienceEntrySchema),
  education: z.array(EducationEntrySchema),
  technicalSkills: z.array(ExtractedStringFactSchema),
  functionalSkills: z.array(ExtractedStringFactSchema),
  softSkills: z.array(ExtractedStringFactSchema),
  projects: z.array(ProjectEntrySchema),
  certifications: z.array(CertificationEntrySchema),
  professionalLicenses: z.array(LicenseEntrySchema),
  achievements: z.array(ExtractedStringFactSchema),
  leadership: z.array(OrganizationRoleEntrySchema),
  volunteering: z.array(OrganizationRoleEntrySchema),
  languages: z.array(LanguageEntrySchema),
  publications: z.array(PublicationEntrySchema),
  awards: z.array(AwardEntrySchema),
  customSections: z.array(CustomSectionSchema),
  rawText: z.string(),
  detectedSections: z.array(
    z.object({
      rawHeading: z.string(),
      canonicalSection: z.string(),
      lineStart: z.number().int().nonnegative(),
      lineEnd: z.number().int().nonnegative(),
      confidence: z.number().min(0).max(1),
    })
  ),
});
export type CanonicalResume = z.infer<typeof CanonicalResumeSchema>;
