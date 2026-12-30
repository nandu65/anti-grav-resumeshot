import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const HOME = "ResumeShot — Resume Builder & Job Match Checker";
const BUILDER = "Resume Builder";

// First match wins.
const TITLES: [RegExp, string][] = [
  [/^\/auth/, "Sign in"],
  [/^\/reset-password/, "Reset password"],
  [/^\/dashboard/, "Dashboard"],
  [/^\/history/, "History"],
  [/^\/notifications/, "Notifications"],
  [/^\/results/, "Your tailored resume"],
  [/cover-?letter/, "Cover Letter Generator"],
  [/company-brief/, "Company Brief"],
  [/career-intelligence/, "Career Intelligence"],
  [/skill-gap/, "Skill Gap Analysis"],
  [/keyword-density/, "ATS Score & Keyword Meter"],
  [/^(\/tools)?\/diff/, "Before / After Compare"],
  [/ats-compare/, "Compare Resumes"],
  [/recruiter-view/, "Recruiter View"],
  [/resume|builder/, BUILDER],
  [/^\/pricing/, "Pricing"],
  [/^\/terms/, "Terms of Service"],
  [/^\/privacy/, "Privacy Policy"],
  [/^\/refund/, "Refund Policy"],
  [/^\/applications/, "Applications"],
  [/^\/admin/, "Admin"],
];

/** Gives every page its own browser-tab title and address for search engines. */
export function PageTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    // Shared score pages set their own title.
    if (!pathname.startsWith("/share/")) {
      const name = TITLES.find(([path]) => path.test(pathname))?.[1];
      document.title = pathname === "/" ? HOME : `${name ?? "Page not found"} — ResumeShot`;
      const isBuilder = name === BUILDER;
      document.querySelector('link[rel="canonical"]')?.setAttribute("href", isBuilder ? "/tools/resume-builder" : pathname);
    }
  }, [pathname]);
  return null;
}
