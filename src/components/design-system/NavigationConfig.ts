import {
  Briefcase,
  Building2,
  CreditCard,
  FileCheck2,
  FileEdit,
  GitCompare,
  History,
  LayoutDashboard,
  Mail,
  SlidersHorizontal,
  Sparkles,
  Target,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface NavItemConfig {
  id: string;
  label: string;
  to: string;
  icon: LucideIcon;
  requiresAuth?: boolean;
}

export interface NavGroupConfig {
  id: string;
  label: string;
  items: NavItemConfig[];
}

export const WORKSPACE_NAV_GROUPS: NavGroupConfig[] = [
  {
    id: "workspace",
    label: "Workspace",
    items: [
      { id: "overview", label: "Overview", to: "/dashboard", icon: LayoutDashboard, requiresAuth: true },
      { id: "applications", label: "Applications", to: "/applications", icon: Briefcase, requiresAuth: true },
      { id: "history", label: "History", to: "/history", icon: History, requiresAuth: true },
    ],
  },
  {
    id: "resume_studio",
    label: "Resume Studio",
    items: [
      { id: "builder", label: "Resume Builder", to: "/tools/resume-builder", icon: FileEdit },
      { id: "ats_compare", label: "ATS Compare", to: "/tools/ats-compare", icon: FileCheck2 },
      { id: "diff", label: "Compare Versions", to: "/tools/diff", icon: GitCompare },
      { id: "recruiter_view", label: "Recruiter View", to: "/tools/recruiter-view", icon: SlidersHorizontal },
    ],
  },
  {
    id: "career_intelligence",
    label: "Career Intelligence",
    items: [
      { id: "cover_letter", label: "Cover Letters", to: "/tools/cover-letter", icon: Mail },
      { id: "company_brief", label: "Company Research", to: "/tools/company-brief", icon: Building2 },
      { id: "career_intel", label: "Career Planning", to: "/tools/career-intelligence", icon: Sparkles },
      { id: "skill_gap", label: "Skill Gap", to: "/tools/skill-gap", icon: Target },
    ],
  },
  {
    id: "account",
    label: "Account",
    items: [
      { id: "pricing", label: "Plan & Billing", to: "/pricing", icon: CreditCard },
    ],
  },
];
