/**
 * P4C Professional Templates (6 Genuinely Distinct Layouts)
 *
 * - HarvardClassicPreview ("harvard-classic")
 * - IndianMbaPlacementPreview ("indian-mba-placement")
 * - IndianFresherPreview ("indian-fresher")
 * - IbConsultingPreview ("ib-consulting")
 * - TechSpecialistPreview ("tech-specialist")
 * - AcademicCvPreview ("academic-cv")
 */
import React from "react";
import type { ResumeData } from "@/lib/resumeTemplates";
import {
  AcademicTablePrimitive,
  BulletListPrimitive,
  CustomSectionsPrimitive,
  SectionHeadingPrimitive,
  formatDateRange,
  isSectionHidden,
  joinNonEmpty,
  safeStr,
} from "./templatePrimitives";

type Props = { r: ResumeData };

const StandardEducationList: React.FC<{ education: ResumeData["education"]; accent?: string }> = ({ education }) => {
  if (!education || education.length === 0) return null;
  return (
    <div className="space-y-1.5">
      {education.map((ed, idx) => {
        const anyEd = ed as Record<string, unknown>;
        const degreeLine = joinNonEmpty([ed.degree, anyEd.specialization ? `(${safeStr(anyEd.specialization)})` : ""], " ");
        const schoolLine = joinNonEmpty([ed.school, anyEd.university || anyEd.board, ed.location], ", ");
        const dateLine = formatDateRange(ed.start, ed.end || anyEd.academicYear || anyEd.expectedCompletion);
        const scoreLine = joinNonEmpty([
          ed.details || anyEd.gpa || (anyEd.cgpa ? `${safeStr(anyEd.cgpa)} CGPA` : "") || anyEd.percentage,
          anyEd.status === "pursuing" && !/pursuing|expected/i.test(safeStr(ed.details)) ? "Pursuing" : "",
        ]);
        return (
          <div key={idx} className="text-[10px]">
            <div className="flex justify-between items-baseline gap-2">
              <span className="font-bold text-slate-900">{schoolLine || degreeLine}</span>
              <span className="text-[9.5px] text-slate-600 whitespace-nowrap">{dateLine}</span>
            </div>
            {(degreeLine || scoreLine) && (
              <div className="flex justify-between items-baseline gap-2 text-slate-700">
                <span>{schoolLine ? degreeLine : ""}</span>
                <span className="text-[9.5px] font-medium text-slate-800">{scoreLine}</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

const StandardExperienceList: React.FC<{ experience: ResumeData["experience"]; compact?: boolean }> = ({ experience, compact }) => {
  if (!experience || experience.length === 0) return null;
  return (
    <div className={compact ? "space-y-2" : "space-y-2.5"}>
      {experience.map((exp, idx) => (
        <div key={idx}>
          <div className="flex justify-between items-baseline gap-2 text-[10.5px]">
            <span className="font-bold text-slate-900">
              {joinNonEmpty([exp.role, exp.company], " — ")}
            </span>
            <span className="text-[9.5px] text-slate-600 whitespace-nowrap">
              {joinNonEmpty([exp.location, formatDateRange(exp.start, exp.end)], " · ")}
            </span>
          </div>
          <BulletListPrimitive bullets={exp.bullets} />
        </div>
      ))}
    </div>
  );
};

const StandardSkillsBlock: React.FC<{ skills: ResumeData["skills"] }> = ({ skills }) => {
  if (!skills || skills.length === 0) return null;
  return (
    <div className="space-y-1 text-[10px] text-slate-800">
      {skills.map((sg, idx) => {
        const items = (sg.items || []).map(safeStr).filter(Boolean);
        if (items.length === 0) return null;
        return (
          <div key={idx}>
            <span className="font-bold text-slate-900">{safeStr(sg.category) || "Skills"}: </span>
            <span>{items.join(", ")}</span>
          </div>
        );
      })}
    </div>
  );
};

const StandardProjectsBlock: React.FC<{ projects: ResumeData["projects"] }> = ({ projects }) => {
  if (!projects || projects.length === 0) return null;
  return (
    <div className="space-y-2">
      {projects.map((p, idx) => (
        <div key={idx}>
          <div className="text-[10.5px] font-bold text-slate-900">
            {joinNonEmpty([p.name, p.tech ? `(${safeStr(p.tech)})` : ""], " ")}
          </div>
          <BulletListPrimitive bullets={p.bullets} />
        </div>
      ))}
    </div>
  );
};

const StandardLeadershipBlock: React.FC<{ leadership: ResumeData["leadership"] }> = ({ leadership }) => {
  if (!leadership || leadership.length === 0) return null;
  return (
    <div className="space-y-2">
      {leadership.map((l, idx) => (
        <div key={idx}>
          <div className="flex justify-between items-baseline gap-2 text-[10px]">
            <span className="font-bold text-slate-900">{joinNonEmpty([l.role, l.organization], " — ")}</span>
            <span className="text-[9.5px] text-slate-600 whitespace-nowrap">{formatDateRange(l.start, l.end)}</span>
          </div>
          <BulletListPrimitive bullets={l.bullets} />
        </div>
      ))}
    </div>
  );
};

function collectHeaderLinks(r: ResumeData): string[] {
  const anyR = r as unknown as Record<string, unknown>;
  const rawUrls: string[] = [];
  const seen = new Set<string>();
  const addUrl = (val: unknown) => {
    const s = safeStr(val);
    if (!s) return;
    const norm = s.toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/+$/, "");
    if (seen.has(norm)) return;
    seen.add(norm);
    rawUrls.push(s);
  };
  (r.links || []).forEach((l) => addUrl(l?.url || l?.label));
  addUrl(anyR.linkedin);
  addUrl(anyR.github);
  addUrl(anyR.portfolio);
  return rawUrls;
}

function renderHeader(r: ResumeData, opts: { centered?: boolean; serif?: boolean; accent?: string; showLogo?: boolean }) {
  const contactLine = joinNonEmpty([
    r.email,
    r.phone,
    r.location,
    ...collectHeaderLinks(r),
  ]);
  return (
    <header
      className={`mb-3 pb-2 border-b-2 ${opts.centered ? "text-center" : "flex justify-between items-start gap-3"}`}
      style={{ borderColor: opts.accent || "#111827", fontFamily: opts.serif ? "Georgia, serif" : undefined }}
    >
      <div className="min-w-0 flex-1">
        <h1 className="text-[20px] font-bold tracking-tight text-slate-950 leading-tight">
          {safeStr(r.name)}
        </h1>
        {safeStr(r.title) && (
          <p className="text-[11px] font-medium text-slate-700 mt-0.5">{safeStr(r.title)}</p>
        )}
        {contactLine && (
          <p className="text-[9.5px] text-slate-600 mt-1 break-words">{contactLine}</p>
        )}
      </div>
      {opts.showLogo && safeStr(r.logoUrl) && (
        <img src={safeStr(r.logoUrl)} alt="Institution logo" className="h-12 w-12 object-contain shrink-0" />
      )}
    </header>
  );
}

export const HarvardClassicPreview: React.FC<Props> = ({ r }) => {
  const accent = safeStr(r.settings?.primaryColor) || "#111827";
  return (
    <div className="p-7 text-slate-900 bg-white" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
      {renderHeader(r, { centered: true, serif: true, accent })}
      {!isSectionHidden(r, "summary") && safeStr(r.summary) && (
        <section className="mb-3">
          <SectionHeadingPrimitive title="Summary" accentColor={accent} />
          <p className="text-[10px] leading-relaxed text-slate-800">{safeStr(r.summary)}</p>
        </section>
      )}
      {!isSectionHidden(r, "education") && r.education.length > 0 && (
        <section className="mb-3">
          <SectionHeadingPrimitive title="Education" accentColor={accent} />
          <StandardEducationList education={r.education} />
        </section>
      )}
      {!isSectionHidden(r, "experience") && r.experience.length > 0 && (
        <section className="mb-3">
          <SectionHeadingPrimitive title="Experience" accentColor={accent} />
          <StandardExperienceList experience={r.experience} />
        </section>
      )}
      {!isSectionHidden(r, "leadership") && (r.leadership?.length || 0) > 0 && (
        <section className="mb-3">
          <SectionHeadingPrimitive title="Leadership & Activities" accentColor={accent} />
          <StandardLeadershipBlock leadership={r.leadership} />
        </section>
      )}
      {!isSectionHidden(r, "projects") && r.projects.length > 0 && (
        <section className="mb-3">
          <SectionHeadingPrimitive title="Projects" accentColor={accent} />
          <StandardProjectsBlock projects={r.projects} />
        </section>
      )}
      {!isSectionHidden(r, "skills") && r.skills.length > 0 && (
        <section className="mb-3">
          <SectionHeadingPrimitive title="Skills & Additional" accentColor={accent} />
          <StandardSkillsBlock skills={r.skills} />
        </section>
      )}
      {!isSectionHidden(r, "certifications") && r.certifications.length > 0 && (
        <section className="mb-3">
          <SectionHeadingPrimitive title="Certifications" accentColor={accent} />
          <BulletListPrimitive bullets={r.certifications} />
        </section>
      )}
      <CustomSectionsPrimitive customSections={r.customSections} accentColor={accent} />
    </div>
  );
};

export const IndianMbaPlacementPreview: React.FC<Props> = ({ r }) => {
  const accent = safeStr(r.settings?.primaryColor) || "#1E40AF";
  return (
    <div className="p-6 text-slate-900 bg-white font-sans">
      {renderHeader(r, { centered: false, accent, showLogo: true })}
      {!isSectionHidden(r, "summary") && safeStr(r.summary) && (
        <section className="mb-2.5">
          <SectionHeadingPrimitive title="Profile Summary" accentColor={accent} />
          <p className="text-[10px] leading-snug text-slate-800">{safeStr(r.summary)}</p>
        </section>
      )}
      {!isSectionHidden(r, "education") && r.education.length > 0 && (
        <section className="mb-3">
          <SectionHeadingPrimitive title="Academic Qualifications" accentColor={accent} />
          <AcademicTablePrimitive education={r.education} accentColor={accent} />
        </section>
      )}
      {!isSectionHidden(r, "experience") && r.experience.length > 0 && (
        <section className="mb-3">
          <SectionHeadingPrimitive title="Summer Internships & Work Experience" accentColor={accent} />
          <StandardExperienceList experience={r.experience} compact />
        </section>
      )}
      {!isSectionHidden(r, "projects") && r.projects.length > 0 && (
        <section className="mb-3">
          <SectionHeadingPrimitive title="Academic Projects & Case Competitions" accentColor={accent} />
          <StandardProjectsBlock projects={r.projects} />
        </section>
      )}
      {!isSectionHidden(r, "leadership") && (r.leadership?.length || 0) > 0 && (
        <section className="mb-3">
          <SectionHeadingPrimitive title="Positions of Responsibility" accentColor={accent} />
          <StandardLeadershipBlock leadership={r.leadership} />
          {(r.customSections || [])
            .filter((cs) => safeStr(cs.title).toLowerCase() === "positions of responsibility")
            .map((cs, ci) => {
              const items = (cs.bullets?.length ? cs.bullets : cs.content ? [cs.content] : []).map(safeStr).filter(Boolean);
              return items.length > 0 ? (
                <div key={cs.id || `por_${ci}`} className="mt-1">
                  <BulletListPrimitive bullets={items} />
                </div>
              ) : null;
            })}
        </section>
      )}
      {!isSectionHidden(r, "certifications") && r.certifications.length > 0 && (
        <section className="mb-2.5">
          <SectionHeadingPrimitive title="Certifications & Awards" accentColor={accent} />
          <BulletListPrimitive bullets={r.certifications} />
        </section>
      )}
      {!isSectionHidden(r, "skills") && r.skills.length > 0 && (
        <section className="mb-2.5">
          <SectionHeadingPrimitive title="Core Competencies & Tools" accentColor={accent} />
          <StandardSkillsBlock skills={r.skills} />
        </section>
      )}
      <CustomSectionsPrimitive
        customSections={
          !isSectionHidden(r, "leadership") && (r.leadership?.length || 0) > 0
            ? (r.customSections || []).filter(
                (cs) => safeStr(cs.title).toLowerCase() !== "positions of responsibility"
              )
            : r.customSections
        }
        accentColor={accent}
      />
    </div>
  );
};

export const IndianFresherPreview: React.FC<Props> = ({ r }) => {
  const accent = safeStr(r.settings?.primaryColor) || "#059669";
  return (
    <div className="p-6 text-slate-900 bg-white font-sans">
      {renderHeader(r, { centered: false, accent })}
      {!isSectionHidden(r, "summary") && safeStr(r.summary) && (
        <section className="mb-2.5">
          <SectionHeadingPrimitive title="Career Objective" accentColor={accent} />
          <p className="text-[10px] leading-snug text-slate-800">{safeStr(r.summary)}</p>
        </section>
      )}
      {!isSectionHidden(r, "education") && r.education.length > 0 && (
        <section className="mb-3">
          <SectionHeadingPrimitive title="Education" accentColor={accent} />
          <AcademicTablePrimitive education={r.education} accentColor={accent} />
        </section>
      )}
      {!isSectionHidden(r, "skills") && r.skills.length > 0 && (
        <section className="mb-3">
          <SectionHeadingPrimitive title="Technical & Core Skills" accentColor={accent} />
          <StandardSkillsBlock skills={r.skills} />
        </section>
      )}
      {!isSectionHidden(r, "experience") && r.experience.length > 0 && (
        <section className="mb-3">
          <SectionHeadingPrimitive title="Internships & Training" accentColor={accent} />
          <StandardExperienceList experience={r.experience} />
        </section>
      )}
      {!isSectionHidden(r, "projects") && r.projects.length > 0 && (
        <section className="mb-3">
          <SectionHeadingPrimitive title="Academic Projects" accentColor={accent} />
          <StandardProjectsBlock projects={r.projects} />
        </section>
      )}
      {!isSectionHidden(r, "leadership") && (r.leadership?.length || 0) > 0 && (
        <section className="mb-3">
          <SectionHeadingPrimitive title="Leadership & Extracurriculars" accentColor={accent} />
          <StandardLeadershipBlock leadership={r.leadership} />
        </section>
      )}
      {!isSectionHidden(r, "certifications") && r.certifications.length > 0 && (
        <section className="mb-2.5">
          <SectionHeadingPrimitive title="Certifications" accentColor={accent} />
          <BulletListPrimitive bullets={r.certifications} />
        </section>
      )}
      <CustomSectionsPrimitive customSections={r.customSections} accentColor={accent} />
    </div>
  );
};

export const IbConsultingPreview: React.FC<Props> = ({ r }) => {
  const accent = "#000000";
  return (
    <div className="p-6 text-black bg-white" style={{ fontFamily: "'Times New Roman', Georgia, serif" }}>
      {renderHeader(r, { centered: true, serif: true, accent })}
      {!isSectionHidden(r, "summary") && safeStr(r.summary) && (
        <section className="mb-2">
          <SectionHeadingPrimitive title="Executive Profile" accentColor={accent} />
          <p className="text-[9.5px] leading-snug">{safeStr(r.summary)}</p>
        </section>
      )}
      {!isSectionHidden(r, "experience") && r.experience.length > 0 && (
        <section className="mb-2.5">
          <SectionHeadingPrimitive title="Professional & Deal Experience" accentColor={accent} />
          <StandardExperienceList experience={r.experience} compact />
        </section>
      )}
      {!isSectionHidden(r, "education") && r.education.length > 0 && (
        <section className="mb-2.5">
          <SectionHeadingPrimitive title="Education" accentColor={accent} />
          <StandardEducationList education={r.education} />
        </section>
      )}
      {!isSectionHidden(r, "leadership") && (r.leadership?.length || 0) > 0 && (
        <section className="mb-2.5">
          <SectionHeadingPrimitive title="Leadership" accentColor={accent} />
          <StandardLeadershipBlock leadership={r.leadership} />
        </section>
      )}
      {!isSectionHidden(r, "projects") && r.projects.length > 0 && (
        <section className="mb-2.5">
          <SectionHeadingPrimitive title="Selected Transactions & Projects" accentColor={accent} />
          <StandardProjectsBlock projects={r.projects} />
        </section>
      )}
      {!isSectionHidden(r, "skills") && r.skills.length > 0 && (
        <section className="mb-2">
          <SectionHeadingPrimitive title="Technical Skills & Certifications" accentColor={accent} />
          <StandardSkillsBlock skills={r.skills} />
        </section>
      )}
      {!isSectionHidden(r, "certifications") && r.certifications.length > 0 && (
        <section className="mb-2">
          <BulletListPrimitive bullets={r.certifications} />
        </section>
      )}
      <CustomSectionsPrimitive customSections={r.customSections} accentColor={accent} />
    </div>
  );
};

export const TechSpecialistPreview: React.FC<Props> = ({ r }) => {
  const accent = safeStr(r.settings?.primaryColor) || "#0284C7";
  return (
    <div className="p-6 text-slate-900 bg-white font-sans">
      {renderHeader(r, { centered: false, accent })}
      {!isSectionHidden(r, "summary") && safeStr(r.summary) && (
        <section className="mb-2.5">
          <SectionHeadingPrimitive title="Engineering Summary" accentColor={accent} />
          <p className="text-[10px] leading-snug text-slate-800">{safeStr(r.summary)}</p>
        </section>
      )}
      {!isSectionHidden(r, "skills") && r.skills.length > 0 && (
        <section className="mb-3">
          <SectionHeadingPrimitive title="Technical Stack" accentColor={accent} />
          <StandardSkillsBlock skills={r.skills} />
        </section>
      )}
      {!isSectionHidden(r, "experience") && r.experience.length > 0 && (
        <section className="mb-3">
          <SectionHeadingPrimitive title="Engineering Experience" accentColor={accent} />
          <StandardExperienceList experience={r.experience} />
        </section>
      )}
      {!isSectionHidden(r, "projects") && r.projects.length > 0 && (
        <section className="mb-3">
          <SectionHeadingPrimitive title="Systems & Open-Source Projects" accentColor={accent} />
          <StandardProjectsBlock projects={r.projects} />
        </section>
      )}
      {!isSectionHidden(r, "education") && r.education.length > 0 && (
        <section className="mb-3">
          <SectionHeadingPrimitive title="Education" accentColor={accent} />
          <StandardEducationList education={r.education} />
        </section>
      )}
      {!isSectionHidden(r, "leadership") && (r.leadership?.length || 0) > 0 && (
        <section className="mb-2.5">
          <SectionHeadingPrimitive title="Engineering Leadership" accentColor={accent} />
          <StandardLeadershipBlock leadership={r.leadership} />
        </section>
      )}
      {!isSectionHidden(r, "certifications") && r.certifications.length > 0 && (
        <section className="mb-2.5">
          <SectionHeadingPrimitive title="Certifications" accentColor={accent} />
          <BulletListPrimitive bullets={r.certifications} />
        </section>
      )}
      <CustomSectionsPrimitive customSections={r.customSections} accentColor={accent} />
    </div>
  );
};

export const AcademicCvPreview: React.FC<Props> = ({ r }) => {
  const accent = safeStr(r.settings?.primaryColor) || "#1E293B";
  return (
    <div className="p-7 text-slate-900 bg-white" style={{ fontFamily: "Georgia, serif" }}>
      {renderHeader(r, { centered: true, serif: true, accent })}
      {!isSectionHidden(r, "summary") && safeStr(r.summary) && (
        <section className="mb-3">
          <SectionHeadingPrimitive title="Research Interests & Profile" accentColor={accent} />
          <p className="text-[10px] leading-relaxed text-slate-800">{safeStr(r.summary)}</p>
        </section>
      )}
      {!isSectionHidden(r, "education") && r.education.length > 0 && (
        <section className="mb-3">
          <SectionHeadingPrimitive title="Academic Qualifications" accentColor={accent} />
          <StandardEducationList education={r.education} />
        </section>
      )}
      {!isSectionHidden(r, "experience") && r.experience.length > 0 && (
        <section className="mb-3">
          <SectionHeadingPrimitive title="Academic Appointments & Research Experience" accentColor={accent} />
          <StandardExperienceList experience={r.experience} />
        </section>
      )}
      {!isSectionHidden(r, "projects") && r.projects.length > 0 && (
        <section className="mb-3">
          <SectionHeadingPrimitive title="Research Projects & Grants" accentColor={accent} />
          <StandardProjectsBlock projects={r.projects} />
        </section>
      )}
      {!isSectionHidden(r, "leadership") && (r.leadership?.length || 0) > 0 && (
        <section className="mb-3">
          <SectionHeadingPrimitive title="Teaching & Academic Service" accentColor={accent} />
          <StandardLeadershipBlock leadership={r.leadership} />
        </section>
      )}
      {!isSectionHidden(r, "certifications") && r.certifications.length > 0 && (
        <section className="mb-3">
          <SectionHeadingPrimitive title="Fellowships, Awards & Memberships" accentColor={accent} />
          <BulletListPrimitive bullets={r.certifications} />
        </section>
      )}
      {!isSectionHidden(r, "skills") && r.skills.length > 0 && (
        <section className="mb-3">
          <SectionHeadingPrimitive title="Methodologies & Technical Skills" accentColor={accent} />
          <StandardSkillsBlock skills={r.skills} />
        </section>
      )}
      <CustomSectionsPrimitive customSections={r.customSections} accentColor={accent} />
    </div>
  );
};
