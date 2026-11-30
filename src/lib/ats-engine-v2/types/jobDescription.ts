import { z } from "zod";
import { ExtractedStringFactSchema } from "./canonical.ts";

export const RequirementCategoryEnum = z.enum([
  "technical_skill",
  "functional_skill",
  "soft_skill",
  "tool",
  "experience",
  "education",
  "certification",
  "license",
  "language",
  "eligibility",
  "responsibility",
]);
export type RequirementCategory = z.infer<typeof RequirementCategoryEnum>;

export const RequirementPriorityEnum = z.enum([
  "mandatory",
  "preferred",
  "nice_to_have",
]);
export type RequirementPriority = z.infer<typeof RequirementPriorityEnum>;

export const JobRequirementSchema = z.object({
  id: z.string(),
  originalText: z.string(),
  normalizedLabel: z.string(),
  category: RequirementCategoryEnum,
  priority: RequirementPriorityEnum,
  logicalOperator: z.enum(["SINGLE", "OR", "AND"]).default("SINGLE"),
  alternatives: z.array(z.string()),
  canonicalTerms: z.array(z.string()),
  minYears: z.number().nonnegative().nullable().optional(),
  confidence: z.number().min(0).max(1),
});
export type JobRequirement = z.infer<typeof JobRequirementSchema>;

export const SeniorityLevelEnum = z.enum([
  "intern",
  "entry",
  "mid",
  "senior",
  "lead",
  "manager",
  "director",
  "executive",
  "unspecified",
]);
export type SeniorityLevel = z.infer<typeof SeniorityLevelEnum>;

export const StructuredJobDescriptionSchema = z.object({
  schemaVersion: z.string(),
  title: ExtractedStringFactSchema.nullable(),
  company: ExtractedStringFactSchema.nullable(),
  industry: z.string(),
  functionalDomain: z.string(),
  seniority: SeniorityLevelEnum,
  employmentType: z.enum([
    "full-time",
    "part-time",
    "contract",
    "internship",
    "freelance",
    "unspecified",
  ]),
  coreResponsibilities: z.array(ExtractedStringFactSchema),
  requirements: z.array(JobRequirementSchema),
  mandatorySkills: z.array(z.string()),
  preferredSkills: z.array(z.string()),
  technicalSkills: z.array(z.string()),
  softSkills: z.array(z.string()),
  toolsAndSoftware: z.array(z.string()),
  minExperienceYears: z.number().nonnegative().nullable(),
  preferredExperienceYears: z.number().nonnegative().nullable(),
  educationRequirements: z.array(
    z.object({
      level: z.string(),
      fields: z.array(z.string()),
      alternatives: z.array(z.string()),
      mandatory: z.boolean(),
      originalText: z.string(),
    })
  ),
  certifications: z.array(
    z.object({
      name: z.string(),
      mandatory: z.boolean(),
      originalText: z.string(),
    })
  ),
  professionalLicenses: z.array(
    z.object({
      name: z.string(),
      mandatory: z.boolean(),
      originalText: z.string(),
    })
  ),
  languageRequirements: z.array(
    z.object({
      language: z.string(),
      proficiency: z.string().optional(),
      mandatory: z.boolean(),
      originalText: z.string(),
    })
  ),
  explicitEligibility: z.array(
    z.object({
      condition: z.string(),
      mandatory: z.boolean(),
      originalText: z.string(),
    })
  ),
  ambiguities: z.array(z.string()),
  rawText: z.string(),
});
export type StructuredJobDescription = z.infer<typeof StructuredJobDescriptionSchema>;
