/**
 * Versioned Template Registry V2 & Recommendation Intelligence (P4C)
 *
 * Preserves all 29 original template IDs and introduces 6 genuinely distinct
 * professional templates (35 total). Separates template configuration from
 * candidate content and provides honest structural ATS assessments.
 */

import type { TemplateId } from "@/lib/resumeTemplates";

export type LayoutFamily =
  | "single-column"
  | "two-column"
  | "sidebar-left"
  | "sidebar-right"
  | "academic-table"
  | "timeline";

export type TemplateCategoryId =
  | "ats-focused"
  | "classic-professional"
  | "finance-consulting"
  | "banking-accounting"
  | "executive"
  | "modern-professional"
  | "technology"
  | "marketing-creative"
  | "academic-research"
  | "campus-placement"
  | "fresh-graduate"
  | "internship"
  | "international-cv";

export type CareerLevel = "fresher" | "internship" | "mid-level" | "senior" | "executive" | "academic";

export interface StructuralAtsAssessment {
  singleColumn: boolean;
  standardHeadings: boolean;
  nativeSelectableText: boolean;
  simpleReadingOrder: boolean;
  usesTables: boolean;
  hasOptionalPhoto: boolean;
  summary: string;
}

export interface TemplateMetadataV2 {
  id: TemplateId;
  name: string;
  desc: string;
  version: string;
  isNewInP4C?: boolean;
  layoutFamily: LayoutFamily;
  categories: TemplateCategoryId[];
  recommendedCareerLevels: CareerLevel[];
  recommendedUseCases: string[];
  supportedPaperSizes: ("A4" | "LETTER")[];
  supportedSections: string[];
  supportsPhoto: boolean;
  supportsLogo: boolean;
  supportsAcademicTable: boolean;
  typographyDefaults: {
    fontFamily: string;
    headingFontFamily?: string;
    bodyFontSizePt: number;
    headingFontSizePt: number;
    lineHeight: number;
  };
  colorDefaults: {
    primaryColor: string;
    accentColor: string;
  };
  spacingDefaults: {
    sectionSpacing: number;
    paragraphSpacing: number;
    marginTopBottom: number;
    marginSide: number;
  };
  structuralAtsAssessment: StructuralAtsAssessment;
  knownLimitations: string[];
}

export const TEMPLATE_CATEGORY_LABELS: Record<TemplateCategoryId, string> = {
  "ats-focused": "ATS-Focused Structure",
  "classic-professional": "Classic Professional",
  "finance-consulting": "Finance & Consulting",
  "banking-accounting": "Banking & Accounting",
  "executive": "Executive",
  "modern-professional": "Modern Professional",
  "technology": "Technology",
  "marketing-creative": "Marketing & Creative",
  "academic-research": "Academic & Research",
  "campus-placement": "Campus Placement",
  "fresh-graduate": "Fresh Graduate",
  "internship": "Internship",
  "international-cv": "International CV",
};

const STANDARD_SECTIONS = [
  "summary",
  "experience",
  "leadership",
  "education",
  "projects",
  "skills",
  "certifications",
  "customSections",
];

function makeEntry(
  partial: Omit<
    TemplateMetadataV2,
    "version" | "supportedPaperSizes" | "supportedSections" | "spacingDefaults"
  > & { version?: string }
): TemplateMetadataV2 {
  return {
    version: partial.version || "2.0.0",
    supportedPaperSizes: ["A4", "LETTER"],
    supportedSections: STANDARD_SECTIONS,
    spacingDefaults: {
      sectionSpacing: 14,
      paragraphSpacing: 6,
      marginTopBottom: 18,
      marginSide: 20,
    },
    ...partial,
  };
}

export const TEMPLATE_REGISTRY_V2: TemplateMetadataV2[] = [
  makeEntry({
    id: "modern",
    name: "Modern Professional",
    desc: "Clean sidebar layout with emerald accents, ideal for technology and design roles.",
    layoutFamily: "sidebar-left",
    categories: ["modern-professional", "technology"],
    recommendedCareerLevels: ["mid-level", "senior"],
    recommendedUseCases: ["Software & Product roles", "Tech startups"],
    supportsPhoto: false,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Inter", bodyFontSizePt: 10.5, headingFontSizePt: 13, lineHeight: 1.4 },
    colorDefaults: { primaryColor: "#047857", accentColor: "#10B981" },
    structuralAtsAssessment: {
      singleColumn: false,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: false,
      usesTables: false,
      hasOptionalPhoto: false,
      summary: "Two-column sidebar structure; readable visually, though strict single-column parsers prefer single-column layouts.",
    },
    knownLimitations: ["Two-column sidebar may reflow differently across legacy ATS parsers."],
  }),
  makeEntry({
    id: "classic",
    name: "Classic ATS-Optimized",
    desc: "Single-column format with standard headings and linear reading order.",
    layoutFamily: "single-column",
    categories: ["ats-focused", "classic-professional", "finance-consulting"],
    recommendedCareerLevels: ["fresher", "internship", "mid-level", "senior"],
    recommendedUseCases: ["Corporate portals", "General applications"],
    supportsPhoto: false,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Inter", bodyFontSizePt: 10.5, headingFontSizePt: 12.5, lineHeight: 1.4 },
    colorDefaults: { primaryColor: "#1E293B", accentColor: "#334155" },
    structuralAtsAssessment: {
      singleColumn: true,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: true,
      usesTables: false,
      hasOptionalPhoto: false,
      summary: "Single-column linear reading order with standard headings and no decorative tables or photos.",
    },
    knownLimitations: [],
  }),
  makeEntry({
    id: "compact",
    name: "Compact Density",
    desc: "High-density single-column layout suited for 1-page technical resumes.",
    layoutFamily: "single-column",
    categories: ["ats-focused", "technology", "modern-professional"],
    recommendedCareerLevels: ["fresher", "mid-level", "senior"],
    recommendedUseCases: ["1-page engineering resumes"],
    supportsPhoto: false,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Inter", bodyFontSizePt: 9.5, headingFontSizePt: 11.5, lineHeight: 1.3 },
    colorDefaults: { primaryColor: "#0F172A", accentColor: "#334155" },
    structuralAtsAssessment: {
      singleColumn: true,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: true,
      usesTables: false,
      hasOptionalPhoto: false,
      summary: "Single-column compact layout with linear reading order.",
    },
    knownLimitations: ["Dense spacing requires careful line-height tuning for multi-page CVs."],
  }),
  makeEntry({
    id: "executive",
    name: "Executive Serif",
    desc: "Distinguished serif typography with amber-toned rules for senior leadership.",
    layoutFamily: "single-column",
    categories: ["executive", "classic-professional", "finance-consulting"],
    recommendedCareerLevels: ["senior", "executive"],
    recommendedUseCases: ["Director/VP/CXO profiles"],
    supportsPhoto: false,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Georgia", headingFontFamily: "Georgia", bodyFontSizePt: 10.5, headingFontSizePt: 13, lineHeight: 1.45 },
    colorDefaults: { primaryColor: "#92400E", accentColor: "#D97706" },
    structuralAtsAssessment: {
      singleColumn: true,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: true,
      usesTables: false,
      hasOptionalPhoto: false,
      summary: "Single-column serif layout with clean reading order.",
    },
    knownLimitations: [],
  }),
  makeEntry({
    id: "creative",
    name: "Creative Indigo",
    desc: "Bold indigo header and two-column structure for marketing and creative roles.",
    layoutFamily: "two-column",
    categories: ["marketing-creative", "modern-professional"],
    recommendedCareerLevels: ["fresher", "mid-level", "senior"],
    recommendedUseCases: ["Marketing, Design, Brand"],
    supportsPhoto: false,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Inter", bodyFontSizePt: 10.5, headingFontSizePt: 13, lineHeight: 1.4 },
    colorDefaults: { primaryColor: "#4338CA", accentColor: "#6366F1" },
    structuralAtsAssessment: {
      singleColumn: false,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: false,
      usesTables: false,
      hasOptionalPhoto: false,
      summary: "Two-column visual layout optimized for human design review.",
    },
    knownLimitations: ["Header banner and two-column split are visually oriented."],
  }),
  makeEntry({
    id: "minimal",
    name: "Ultra Minimal",
    desc: "Generous whitespace and light typographic weights for clean presentation.",
    layoutFamily: "single-column",
    categories: ["classic-professional", "ats-focused", "modern-professional"],
    recommendedCareerLevels: ["fresher", "mid-level", "senior"],
    recommendedUseCases: ["Product, Design, Consulting"],
    supportsPhoto: false,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Inter", bodyFontSizePt: 10.5, headingFontSizePt: 12, lineHeight: 1.45 },
    colorDefaults: { primaryColor: "#18181B", accentColor: "#52525B" },
    structuralAtsAssessment: {
      singleColumn: true,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: true,
      usesTables: false,
      hasOptionalPhoto: false,
      summary: "Single-column minimal layout with simple reading order.",
    },
    knownLimitations: [],
  }),
  makeEntry({
    id: "timeline",
    name: "Timeline Rail",
    desc: "Left date rail layout highlighting career progression.",
    layoutFamily: "timeline",
    categories: ["modern-professional", "technology"],
    recommendedCareerLevels: ["mid-level", "senior"],
    recommendedUseCases: ["Chronological career growth"],
    supportsPhoto: false,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Inter", bodyFontSizePt: 10.5, headingFontSizePt: 12.5, lineHeight: 1.4 },
    colorDefaults: { primaryColor: "#0F766E", accentColor: "#14B8A6" },
    structuralAtsAssessment: {
      singleColumn: false,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: false,
      usesTables: false,
      hasOptionalPhoto: false,
      summary: "Timeline rail places dates in a left track alongside experience details.",
    },
    knownLimitations: ["Left date rail uses flex columns."],
  }),
  makeEntry({
    id: "elegant",
    name: "Warm Editorial",
    desc: "Centered serif header with warm stone tones and editorial spacing.",
    layoutFamily: "single-column",
    categories: ["classic-professional", "marketing-creative", "executive"],
    recommendedCareerLevels: ["mid-level", "senior", "executive"],
    recommendedUseCases: ["Editorial, Communications, Leadership"],
    supportsPhoto: false,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Georgia", headingFontFamily: "Georgia", bodyFontSizePt: 10.5, headingFontSizePt: 13, lineHeight: 1.45 },
    colorDefaults: { primaryColor: "#78350F", accentColor: "#B45309" },
    structuralAtsAssessment: {
      singleColumn: true,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: true,
      usesTables: false,
      hasOptionalPhoto: false,
      summary: "Single-column editorial layout with standard headings.",
    },
    knownLimitations: [],
  }),
  makeEntry({
    id: "sidebar-dark",
    name: "Dark Sidebar Pro",
    desc: "Deep teal right sidebar with optional avatar and structured skills.",
    layoutFamily: "sidebar-right",
    categories: ["modern-professional", "international-cv"],
    recommendedCareerLevels: ["mid-level", "senior"],
    recommendedUseCases: ["International applications", "Design & PM"],
    supportsPhoto: true,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Inter", bodyFontSizePt: 10, headingFontSizePt: 12.5, lineHeight: 1.4 },
    colorDefaults: { primaryColor: "#0F3D3E", accentColor: "#0D9488" },
    structuralAtsAssessment: {
      singleColumn: false,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: false,
      usesTables: false,
      hasOptionalPhoto: true,
      summary: "Right-sidebar layout with optional photo; intended for direct recruiter review.",
    },
    knownLimitations: ["Dark sidebar background may consume extra ink when printed."],
  }),
  makeEntry({
    id: "photo-header",
    name: "Header Slate & Photo",
    desc: "Slate header banner with optional avatar circle and balanced two-column body.",
    layoutFamily: "two-column",
    categories: ["modern-professional", "international-cv"],
    recommendedCareerLevels: ["fresher", "mid-level"],
    recommendedUseCases: ["European/International CVs"],
    supportsPhoto: true,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Inter", bodyFontSizePt: 10, headingFontSizePt: 12.5, lineHeight: 1.4 },
    colorDefaults: { primaryColor: "#1E293B", accentColor: "#475569" },
    structuralAtsAssessment: {
      singleColumn: false,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: false,
      usesTables: false,
      hasOptionalPhoto: true,
      summary: "Banner header with optional photo and two-column content.",
    },
    knownLimitations: [],
  }),
  makeEntry({
    id: "centered-serif",
    name: "Centered Classic Serif",
    desc: "Traditional centered serif header with crisp dividing rules.",
    layoutFamily: "single-column",
    categories: ["classic-professional", "ats-focused", "finance-consulting", "banking-accounting"],
    recommendedCareerLevels: ["fresher", "mid-level", "senior", "executive"],
    recommendedUseCases: ["Finance, Law, Consulting"],
    supportsPhoto: false,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Georgia", headingFontFamily: "Georgia", bodyFontSizePt: 10.5, headingFontSizePt: 12.5, lineHeight: 1.4 },
    colorDefaults: { primaryColor: "#111827", accentColor: "#374151" },
    structuralAtsAssessment: {
      singleColumn: true,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: true,
      usesTables: false,
      hasOptionalPhoto: false,
      summary: "Single-column serif format with linear reading order.",
    },
    knownLimitations: [],
  }),
  makeEntry({
    id: "banner-photo",
    name: "Navy Banner Modern",
    desc: "Navy header banner with optional profile photo or initials badge.",
    layoutFamily: "two-column",
    categories: ["modern-professional", "international-cv"],
    recommendedCareerLevels: ["mid-level", "senior"],
    recommendedUseCases: ["Business & Operations"],
    supportsPhoto: true,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Inter", bodyFontSizePt: 10, headingFontSizePt: 12.5, lineHeight: 1.4 },
    colorDefaults: { primaryColor: "#1E3A5F", accentColor: "#2563EB" },
    structuralAtsAssessment: {
      singleColumn: false,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: false,
      usesTables: false,
      hasOptionalPhoto: true,
      summary: "Two-column layout with navy header banner.",
    },
    knownLimitations: [],
  }),
  makeEntry({
    id: "teal-left",
    name: "Teal Split Sidebar",
    desc: "Solid teal left rail with structured skills and clean main column.",
    layoutFamily: "sidebar-left",
    categories: ["modern-professional", "marketing-creative"],
    recommendedCareerLevels: ["fresher", "mid-level"],
    recommendedUseCases: ["Product, Marketing, HR"],
    supportsPhoto: true,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Inter", bodyFontSizePt: 10, headingFontSizePt: 12.5, lineHeight: 1.4 },
    colorDefaults: { primaryColor: "#0F766E", accentColor: "#0D9488" },
    structuralAtsAssessment: {
      singleColumn: false,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: false,
      usesTables: false,
      hasOptionalPhoto: true,
      summary: "Left-rail sidebar layout.",
    },
    knownLimitations: [],
  }),
  makeEntry({
    id: "photo-grid",
    name: "Grid & Highlights",
    desc: "Centered header with 3-column achievement highlights and clean sections.",
    layoutFamily: "two-column",
    categories: ["marketing-creative", "modern-professional"],
    recommendedCareerLevels: ["mid-level", "senior"],
    recommendedUseCases: ["Growth, Sales, Marketing"],
    supportsPhoto: true,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Inter", bodyFontSizePt: 10, headingFontSizePt: 12.5, lineHeight: 1.4 },
    colorDefaults: { primaryColor: "#1E293B", accentColor: "#0EA5E9" },
    structuralAtsAssessment: {
      singleColumn: false,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: false,
      usesTables: false,
      hasOptionalPhoto: true,
      summary: "Grid highlight layout designed for direct visual scanning.",
    },
    knownLimitations: [],
  }),
  makeEntry({
    id: "logo-boxed",
    name: "Brand Boxed",
    desc: "Centered header with optional organization logo or initials badge.",
    layoutFamily: "single-column",
    categories: ["classic-professional", "campus-placement"],
    recommendedCareerLevels: ["fresher", "internship", "mid-level"],
    recommendedUseCases: ["Campus & corporate applications"],
    supportsPhoto: false,
    supportsLogo: true,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Inter", bodyFontSizePt: 10.5, headingFontSizePt: 12.5, lineHeight: 1.4 },
    colorDefaults: { primaryColor: "#1E293B", accentColor: "#3B82F6" },
    structuralAtsAssessment: {
      singleColumn: true,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: true,
      usesTables: false,
      hasOptionalPhoto: false,
      summary: "Single-column layout with optional header logo.",
    },
    knownLimitations: [],
  }),
  makeEntry({
    id: "nordic",
    name: "Nordic Crisp Minimal",
    desc: "Scandinavian-inspired clean layout with slate-gray accents and skill tags.",
    layoutFamily: "single-column",
    categories: ["modern-professional", "ats-focused", "technology"],
    recommendedCareerLevels: ["fresher", "mid-level", "senior"],
    recommendedUseCases: ["Tech, Product, Consulting"],
    supportsPhoto: false,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Inter", bodyFontSizePt: 10.5, headingFontSizePt: 12, lineHeight: 1.45 },
    colorDefaults: { primaryColor: "#334155", accentColor: "#64748B" },
    structuralAtsAssessment: {
      singleColumn: true,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: true,
      usesTables: false,
      hasOptionalPhoto: false,
      summary: "Single-column clean layout with linear reading order.",
    },
    knownLimitations: [],
  }),
  makeEntry({
    id: "ivy-league",
    name: "Ivy League Academic",
    desc: "Traditional academic serif layout with centered header and formal hierarchy.",
    layoutFamily: "single-column",
    categories: ["academic-research", "finance-consulting", "classic-professional", "ats-focused"],
    recommendedCareerLevels: ["fresher", "internship", "academic", "mid-level"],
    recommendedUseCases: ["University applications", "Consulting & Finance"],
    supportsPhoto: false,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Georgia", headingFontFamily: "Georgia", bodyFontSizePt: 10.5, headingFontSizePt: 12.5, lineHeight: 1.38 },
    colorDefaults: { primaryColor: "#111827", accentColor: "#1F2937" },
    structuralAtsAssessment: {
      singleColumn: true,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: true,
      usesTables: false,
      hasOptionalPhoto: false,
      summary: "Single-column formal serif layout.",
    },
    knownLimitations: [],
  }),
  makeEntry({
    id: "tech-dark",
    name: "Modern Tech Lead",
    desc: "Charcoal slate header with cyan accents for engineering leads.",
    layoutFamily: "single-column",
    categories: ["technology", "modern-professional"],
    recommendedCareerLevels: ["mid-level", "senior", "executive"],
    recommendedUseCases: ["Staff/Principal Engineers, Architects"],
    supportsPhoto: false,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Inter", bodyFontSizePt: 10, headingFontSizePt: 12.5, lineHeight: 1.4 },
    colorDefaults: { primaryColor: "#0F172A", accentColor: "#06B6D4" },
    structuralAtsAssessment: {
      singleColumn: true,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: true,
      usesTables: false,
      hasOptionalPhoto: false,
      summary: "Single-column engineering layout with dark header banner.",
    },
    knownLimitations: [],
  }),
  makeEntry({
    id: "monogram-blue-frame",
    name: "Classic Monogram Blue Frame",
    desc: "Centered circular monogram with subtle royal blue frame.",
    layoutFamily: "two-column",
    categories: ["classic-professional", "international-cv"],
    recommendedCareerLevels: ["fresher", "mid-level"],
    recommendedUseCases: ["Business & Management"],
    supportsPhoto: true,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Inter", bodyFontSizePt: 10, headingFontSizePt: 12.5, lineHeight: 1.4 },
    colorDefaults: { primaryColor: "#1D4ED8", accentColor: "#2563EB" },
    structuralAtsAssessment: {
      singleColumn: false,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: false,
      usesTables: false,
      hasOptionalPhoto: true,
      summary: "Framed two-column layout.",
    },
    knownLimitations: [],
  }),
  makeEntry({
    id: "emerald-timeline",
    name: "Emerald Left Timeline",
    desc: "Two-tone emerald header with left date rail.",
    layoutFamily: "timeline",
    categories: ["modern-professional", "technology"],
    recommendedCareerLevels: ["mid-level", "senior"],
    recommendedUseCases: ["Product & Engineering"],
    supportsPhoto: false,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Inter", bodyFontSizePt: 10, headingFontSizePt: 12.5, lineHeight: 1.4 },
    colorDefaults: { primaryColor: "#047857", accentColor: "#10B981" },
    structuralAtsAssessment: {
      singleColumn: false,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: false,
      usesTables: false,
      hasOptionalPhoto: false,
      summary: "Timeline two-column layout.",
    },
    knownLimitations: [],
  }),
  makeEntry({
    id: "hexagon-editorial",
    name: "Hexagon Monogram Editorial",
    desc: "Geometric initials badge with serif headings and 35/65 split.",
    layoutFamily: "sidebar-left",
    categories: ["marketing-creative", "modern-professional"],
    recommendedCareerLevels: ["mid-level", "senior"],
    recommendedUseCases: ["Creative & Brand Strategy"],
    supportsPhoto: false,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Georgia", bodyFontSizePt: 10, headingFontSizePt: 12.5, lineHeight: 1.4 },
    colorDefaults: { primaryColor: "#1E40AF", accentColor: "#3B82F6" },
    structuralAtsAssessment: {
      singleColumn: false,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: false,
      usesTables: false,
      hasOptionalPhoto: false,
      summary: "35/65 sidebar split layout.",
    },
    knownLimitations: [],
  }),
  makeEntry({
    id: "slate-node-timeline",
    name: "Slate Node Timeline Spine",
    desc: "Slate header bar with central timeline spine.",
    layoutFamily: "timeline",
    categories: ["modern-professional", "executive"],
    recommendedCareerLevels: ["mid-level", "senior"],
    recommendedUseCases: ["Program & Project Management"],
    supportsPhoto: false,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Inter", bodyFontSizePt: 10, headingFontSizePt: 12.5, lineHeight: 1.4 },
    colorDefaults: { primaryColor: "#334155", accentColor: "#475569" },
    structuralAtsAssessment: {
      singleColumn: false,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: false,
      usesTables: false,
      hasOptionalPhoto: false,
      summary: "Timeline spine layout.",
    },
    knownLimitations: [],
  }),
  makeEntry({
    id: "centered-dual-column",
    name: "Centered Minimalist Dual-Column",
    desc: "Centered title with balanced dual-column content.",
    layoutFamily: "two-column",
    categories: ["modern-professional", "classic-professional"],
    recommendedCareerLevels: ["mid-level", "senior"],
    recommendedUseCases: ["General corporate & consulting"],
    supportsPhoto: false,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Inter", bodyFontSizePt: 10, headingFontSizePt: 12.5, lineHeight: 1.4 },
    colorDefaults: { primaryColor: "#1F2937", accentColor: "#4B5563" },
    structuralAtsAssessment: {
      singleColumn: false,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: false,
      usesTables: false,
      hasOptionalPhoto: false,
      summary: "Dual-column centered layout.",
    },
    knownLimitations: [],
  }),
  makeEntry({
    id: "teal-duo-banner",
    name: "Teal Duo-Tone Executive",
    desc: "Charcoal and teal top banner with left-aligned section labels.",
    layoutFamily: "two-column",
    categories: ["executive", "modern-professional"],
    recommendedCareerLevels: ["senior", "executive"],
    recommendedUseCases: ["Senior management"],
    supportsPhoto: false,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Inter", bodyFontSizePt: 10, headingFontSizePt: 12.5, lineHeight: 1.4 },
    colorDefaults: { primaryColor: "#0F766E", accentColor: "#14B8A6" },
    structuralAtsAssessment: {
      singleColumn: false,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: false,
      usesTables: false,
      hasOptionalPhoto: false,
      summary: "Two-column executive banner layout.",
    },
    knownLimitations: [],
  }),
  makeEntry({
    id: "taupe-header-split",
    name: "Warm Taupe Executive Split",
    desc: "Warm taupe header block with vertical divider.",
    layoutFamily: "sidebar-left",
    categories: ["executive", "marketing-creative"],
    recommendedCareerLevels: ["senior", "executive"],
    recommendedUseCases: ["Hospitality, Luxury, Executive"],
    supportsPhoto: false,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Georgia", bodyFontSizePt: 10, headingFontSizePt: 12.5, lineHeight: 1.4 },
    colorDefaults: { primaryColor: "#57534E", accentColor: "#78716C" },
    structuralAtsAssessment: {
      singleColumn: false,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: false,
      usesTables: false,
      hasOptionalPhoto: false,
      summary: "Split sidebar layout with warm taupe palette.",
    },
    knownLimitations: [],
  }),
  makeEntry({
    id: "amber-ribbon",
    name: "Amber Gold Ribbon Classic",
    desc: "Golden amber accent ribbon with deep wine typography.",
    layoutFamily: "single-column",
    categories: ["classic-professional", "executive"],
    recommendedCareerLevels: ["mid-level", "senior"],
    recommendedUseCases: ["Management & Advisory"],
    supportsPhoto: false,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Georgia", bodyFontSizePt: 10.5, headingFontSizePt: 12.5, lineHeight: 1.4 },
    colorDefaults: { primaryColor: "#7C2D12", accentColor: "#D97706" },
    structuralAtsAssessment: {
      singleColumn: true,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: true,
      usesTables: false,
      hasOptionalPhoto: false,
      summary: "Single-column ribbon accent layout.",
    },
    knownLimitations: [],
  }),
  makeEntry({
    id: "slate-frame-sidebar",
    name: "Slate Frame Modern Sidebar",
    desc: "Full slate border frame with compact 35% left sidebar.",
    layoutFamily: "sidebar-left",
    categories: ["modern-professional", "international-cv"],
    recommendedCareerLevels: ["fresher", "mid-level"],
    recommendedUseCases: ["International & Design roles"],
    supportsPhoto: true,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Inter", bodyFontSizePt: 10, headingFontSizePt: 12, lineHeight: 1.4 },
    colorDefaults: { primaryColor: "#334155", accentColor: "#64748B" },
    structuralAtsAssessment: {
      singleColumn: false,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: false,
      usesTables: false,
      hasOptionalPhoto: true,
      summary: "Framed sidebar layout.",
    },
    knownLimitations: [],
  }),
  makeEntry({
    id: "burgundy-boxed-monogram",
    name: "Burgundy Boxed Monogram",
    desc: "Deep burgundy header banner with square monogram box.",
    layoutFamily: "two-column",
    categories: ["executive", "classic-professional"],
    recommendedCareerLevels: ["mid-level", "senior", "executive"],
    recommendedUseCases: ["Legal, Finance, Leadership"],
    supportsPhoto: false,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Georgia", bodyFontSizePt: 10, headingFontSizePt: 12.5, lineHeight: 1.4 },
    colorDefaults: { primaryColor: "#881337", accentColor: "#BE123C" },
    structuralAtsAssessment: {
      singleColumn: false,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: false,
      usesTables: false,
      hasOptionalPhoto: false,
      summary: "Two-column burgundy monogram layout.",
    },
    knownLimitations: [],
  }),
  makeEntry({
    id: "christ-template",
    name: "University & Campus Format",
    desc: "Academic & campus placement format supporting optional photo, user-provided institution logo, and structured education.",
    layoutFamily: "academic-table",
    categories: ["campus-placement", "fresh-graduate", "internship", "academic-research"],
    recommendedCareerLevels: ["fresher", "internship", "academic"],
    recommendedUseCases: ["Indian campus placements", "MBA/BBA/B.Com/B.Tech"],
    supportsPhoto: true,
    supportsLogo: true,
    supportsAcademicTable: true,
    typographyDefaults: { fontFamily: "Inter", bodyFontSizePt: 10, headingFontSizePt: 11.5, lineHeight: 1.35 },
    colorDefaults: { primaryColor: "#1E3A8A", accentColor: "#1D4ED8" },
    structuralAtsAssessment: {
      singleColumn: true,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: true,
      usesTables: true,
      hasOptionalPhoto: true,
      summary: "Campus placement format with optional user logo/photo and structured academic table; not affiliated with any specific university.",
    },
    knownLimitations: ["Academic table cells require concise degree/institution names on narrow margins."],
  }),

  // --- 6 NEW P4C PROFESSIONAL TEMPLATES ---
  makeEntry({
    id: "harvard-classic",
    name: "Harvard-Style Professional",
    desc: "Traditional single-column layout with crisp horizontal rules, right-aligned dates, and restrained finance/consulting hierarchy.",
    isNewInP4C: true,
    layoutFamily: "single-column",
    categories: ["ats-focused", "classic-professional", "finance-consulting", "banking-accounting"],
    recommendedCareerLevels: ["fresher", "internship", "mid-level", "senior"],
    recommendedUseCases: ["Management Consulting", "Corporate Finance", "Accounting"],
    supportsPhoto: false,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Georgia", headingFontFamily: "Georgia", bodyFontSizePt: 10.5, headingFontSizePt: 12, lineHeight: 1.35 },
    colorDefaults: { primaryColor: "#111827", accentColor: "#111827" },
    structuralAtsAssessment: {
      singleColumn: true,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: true,
      usesTables: false,
      hasOptionalPhoto: false,
      summary: "Pure single-column layout with standard headings, native selectable text, and zero tables or photos.",
    },
    knownLimitations: [],
  }),
  makeEntry({
    id: "indian-mba-placement",
    name: "Indian MBA Placement",
    desc: "Structured academic qualification table (Degree, Institution/Board, Year, CGPA/%) with Summer Internships, Projects, and PORs.",
    isNewInP4C: true,
    layoutFamily: "academic-table",
    categories: ["campus-placement", "internship", "finance-consulting", "banking-accounting"],
    recommendedCareerLevels: ["internship", "fresher"],
    recommendedUseCases: ["MBA / PGDM / B-School Campus Placements"],
    supportsPhoto: false,
    supportsLogo: true,
    supportsAcademicTable: true,
    typographyDefaults: { fontFamily: "Inter", bodyFontSizePt: 10, headingFontSizePt: 11.5, lineHeight: 1.32 },
    colorDefaults: { primaryColor: "#0F172A", accentColor: "#1E40AF" },
    structuralAtsAssessment: {
      singleColumn: true,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: true,
      usesTables: true,
      hasOptionalPhoto: false,
      summary: "Single-column reading order with an explicit academic qualification table for campus placement committees.",
    },
    knownLimitations: ["Uses an HTML table for academic qualifications as expected by Indian B-school placement formats."],
  }),
  makeEntry({
    id: "indian-fresher",
    name: "Indian Undergraduate / Fresher",
    desc: "Education-first layout highlighting academic scores, internships, capstone projects, skills, and leadership without requiring a photo.",
    isNewInP4C: true,
    layoutFamily: "single-column",
    categories: ["fresh-graduate", "campus-placement", "internship", "ats-focused"],
    recommendedCareerLevels: ["fresher", "internship"],
    recommendedUseCases: ["B.Tech / BE / B.Com / BBA / B.Sc Fresh Graduates"],
    supportsPhoto: false,
    supportsLogo: false,
    supportsAcademicTable: true,
    typographyDefaults: { fontFamily: "Inter", bodyFontSizePt: 10, headingFontSizePt: 12, lineHeight: 1.35 },
    colorDefaults: { primaryColor: "#065F46", accentColor: "#059669" },
    structuralAtsAssessment: {
      singleColumn: true,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: true,
      usesTables: true,
      hasOptionalPhoto: false,
      summary: "Single-column education-first layout with clear headings and optional academic table.",
    },
    knownLimitations: [],
  }),
  makeEntry({
    id: "ib-consulting",
    name: "Investment Banking & Advisory",
    desc: "Dense single-column layout with crisp 10pt typography, right-aligned dates, and achievement-focused deal/impact bullets.",
    isNewInP4C: true,
    layoutFamily: "single-column",
    categories: ["finance-consulting", "banking-accounting", "ats-focused", "classic-professional"],
    recommendedCareerLevels: ["internship", "mid-level", "senior"],
    recommendedUseCases: ["Investment Banking", "Private Equity", "M&A", "Audit & Valuation"],
    supportsPhoto: false,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Times New Roman", headingFontFamily: "Times New Roman", bodyFontSizePt: 10, headingFontSizePt: 11.5, lineHeight: 1.28 },
    colorDefaults: { primaryColor: "#000000", accentColor: "#1F2937" },
    structuralAtsAssessment: {
      singleColumn: true,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: true,
      usesTables: false,
      hasOptionalPhoto: false,
      summary: "Single-column high-density financial layout with monochrome typography and linear reading order.",
    },
    knownLimitations: [],
  }),
  makeEntry({
    id: "tech-specialist",
    name: "Technology Specialist",
    desc: "Engineering-focused single-column layout featuring technical skills matrix, GitHub/portfolio links, experience, and system projects.",
    isNewInP4C: true,
    layoutFamily: "single-column",
    categories: ["technology", "ats-focused", "modern-professional"],
    recommendedCareerLevels: ["fresher", "mid-level", "senior"],
    recommendedUseCases: ["Software Engineering", "DevOps", "ML/AI", "Data Engineering"],
    supportsPhoto: false,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Inter", bodyFontSizePt: 10, headingFontSizePt: 12, lineHeight: 1.35 },
    colorDefaults: { primaryColor: "#0F172A", accentColor: "#0284C7" },
    structuralAtsAssessment: {
      singleColumn: true,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: true,
      usesTables: false,
      hasOptionalPhoto: false,
      summary: "Single-column engineering layout with standard headings and native selectable text.",
    },
    knownLimitations: [],
  }),
  makeEntry({
    id: "academic-cv",
    name: "Academic & Research CV",
    desc: "Multi-page-ready academic CV highlighting qualifications, publications, research, conferences, teaching, and memberships.",
    isNewInP4C: true,
    layoutFamily: "single-column",
    categories: ["academic-research", "international-cv", "classic-professional"],
    recommendedCareerLevels: ["academic", "senior"],
    recommendedUseCases: ["PhD / Postdoc / Faculty", "Research Fellowships"],
    supportsPhoto: false,
    supportsLogo: false,
    supportsAcademicTable: false,
    typographyDefaults: { fontFamily: "Georgia", headingFontFamily: "Georgia", bodyFontSizePt: 10.5, headingFontSizePt: 12.5, lineHeight: 1.4 },
    colorDefaults: { primaryColor: "#1E293B", accentColor: "#334155" },
    structuralAtsAssessment: {
      singleColumn: true,
      standardHeadings: true,
      nativeSelectableText: true,
      simpleReadingOrder: true,
      usesTables: false,
      hasOptionalPhoto: false,
      summary: "Single-column multi-page academic CV format with clear section dividers.",
    },
    knownLimitations: [],
  }),
];

export const TEMPLATE_DEFAULT_SECTION_TITLES: Partial<Record<TemplateId, Record<string, string>>> = {
  "harvard-classic": {
    summary: "Summary",
    education: "Education",
    experience: "Experience",
    leadership: "Leadership & Activities",
    projects: "Projects",
    skills: "Skills & Additional",
    certifications: "Certifications",
  },
  "indian-mba-placement": {
    summary: "Profile Summary",
    education: "Academic Qualifications",
    experience: "Summer Internships & Work Experience",
    projects: "Academic Projects & Case Competitions",
    leadership: "Positions of Responsibility",
    certifications: "Certifications & Awards",
    skills: "Core Competencies & Tools",
  },
  "indian-fresher": {
    summary: "Career Objective",
    education: "Education",
    skills: "Technical & Core Skills",
    experience: "Internships & Training",
    projects: "Academic Projects",
    leadership: "Leadership & Extracurriculars",
    certifications: "Certifications",
  },
  "ib-consulting": {
    summary: "Executive Profile",
    experience: "Professional & Deal Experience",
    education: "Education",
    leadership: "Leadership",
    projects: "Selected Transactions & Projects",
    skills: "Technical Skills & Certifications",
    certifications: "Certifications",
  },
  "tech-specialist": {
    summary: "Engineering Summary",
    skills: "Technical Stack",
    experience: "Engineering Experience",
    projects: "Systems & Open-Source Projects",
    education: "Education",
    leadership: "Engineering Leadership",
    certifications: "Certifications",
  },
  "academic-cv": {
    summary: "Research Interests & Profile",
    education: "Academic Qualifications",
    experience: "Academic Appointments & Research Experience",
    projects: "Research Projects & Grants",
    leadership: "Teaching & Academic Service",
    certifications: "Fellowships, Awards & Memberships",
    skills: "Methodologies & Technical Skills",
  },
};

export function resolveTemplateSectionTitle(
  templateId: TemplateId,
  sectionKey: string,
  customTitles?: Record<string, string>,
  fallback?: string
): string {
  const userCustom = customTitles?.[sectionKey];
  if (typeof userCustom === "string" && userCustom.trim()) {
    return userCustom.trim();
  }
  const tplDefault = TEMPLATE_DEFAULT_SECTION_TITLES[templateId]?.[sectionKey];
  if (tplDefault) return tplDefault;
  const genericDefaults: Record<string, string> = {
    summary: "Summary",
    education: "Education",
    experience: "Experience",
    leadership: "Leadership",
    projects: "Projects",
    skills: "Skills",
    certifications: "Certifications",
  };
  return fallback || genericDefaults[sectionKey] || sectionKey;
}

export const TEMPLATE_REGISTRY_BY_ID: Record<TemplateId, TemplateMetadataV2> = TEMPLATE_REGISTRY_V2.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<TemplateId, TemplateMetadataV2>
);

export interface TemplateRecommendationNeeds {
  careerLevel?: CareerLevel;
  category?: TemplateCategoryId;
  singleColumnOnly?: boolean;
  requiresAcademicTable?: boolean;
  includePhoto?: boolean;
  expectedLength?: "1-page" | "2-plus-pages";
}

export interface TemplateRecommendationResult {
  template: TemplateMetadataV2;
  score: number;
  reasons: string[];
}

export function recommendTemplatesV2(needs: TemplateRecommendationNeeds): TemplateRecommendationResult[] {
  const results: TemplateRecommendationResult[] = [];
  for (const tpl of TEMPLATE_REGISTRY_V2) {
    if (needs.singleColumnOnly && !tpl.structuralAtsAssessment.singleColumn) continue;
    if (needs.requiresAcademicTable && !tpl.supportsAcademicTable) continue;

    let score = 0;
    const reasons: string[] = [];

    if (needs.careerLevel && tpl.recommendedCareerLevels.includes(needs.careerLevel)) {
      score += 3;
      reasons.push(`Designed for ${needs.careerLevel} profiles`);
    }
    if (needs.category && tpl.categories.includes(needs.category)) {
      score += 4;
      reasons.push(`Matches ${TEMPLATE_CATEGORY_LABELS[needs.category]}`);
    }
    if (needs.singleColumnOnly && tpl.structuralAtsAssessment.singleColumn) {
      score += 2;
      reasons.push("Single-column linear reading order");
    }
    if (needs.requiresAcademicTable && tpl.supportsAcademicTable) {
      score += 3;
      reasons.push("Includes structured academic qualification table");
    }
    if (needs.includePhoto && tpl.supportsPhoto) {
      score += 2;
      reasons.push("Supports optional candidate photograph");
    }
    if (needs.expectedLength === "2-plus-pages" && tpl.layoutFamily === "single-column") {
      score += 1;
      reasons.push("Cleanly flows across multiple pages");
    }

    if (reasons.length === 0) {
      reasons.push(tpl.desc);
    }

    results.push({ template: tpl, score, reasons });
  }

  return results.sort((a, b) => b.score - a.score || a.template.name.localeCompare(b.template.name));
}
