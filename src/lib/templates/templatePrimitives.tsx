/**
 * Shared Template Rendering Primitives (P4C)
 *
 * Reusable, null-safe building blocks for resume headers, contact lines,
 * academic tables, experience/education entries, bullet lists, and custom sections.
 */
import React from "react";
import type { ResumeData } from "@/lib/resumeTemplates";

const INVALID_LITERALS = new Set(["undefined", "null", "nan", "invalid date"]);

export function safeStr(value: unknown): string {
  if (value === undefined || value === null) return "";
  const s = String(value).trim();
  if (INVALID_LITERALS.has(s.toLowerCase())) return "";
  return s;
}

export function formatDateRange(start?: unknown, end?: unknown): string {
  const s = safeStr(start);
  const e = safeStr(end);
  if (s && e) return `${s} – ${e}`;
  return s || e || "";
}

export function joinNonEmpty(parts: Array<unknown>, separator = " · "): string {
  return parts.map(safeStr).filter(Boolean).join(separator);
}

export function isSectionHidden(data: ResumeData, sectionKey: string): boolean {
  const hidden = data.settings?.hiddenSections || [];
  return hidden.includes(sectionKey);
}

export const SectionHeadingPrimitive: React.FC<{
  title: string;
  accentColor?: string;
  uppercase?: boolean;
  borderBottom?: boolean;
  className?: string;
}> = ({ title, accentColor = "#1E293B", uppercase = true, borderBottom = true, className = "" }) => (
  <h2
    className={`font-bold tracking-wider mb-1.5 ${uppercase ? "uppercase" : ""} ${borderBottom ? "pb-0.5 border-b" : ""} ${className}`}
    style={{
      color: accentColor,
      borderColor: borderBottom ? accentColor : undefined,
      fontSize: "11px",
    }}
  >
    {safeStr(title)}
  </h2>
);

export const BulletListPrimitive: React.FC<{
  bullets?: Array<unknown>;
  className?: string;
}> = ({ bullets, className = "" }) => {
  const clean = (bullets || []).map(safeStr).filter(Boolean);
  if (clean.length === 0) return null;
  return (
    <ul className={`list-disc pl-4 space-y-0.5 text-[10px] leading-snug text-slate-700 ${className}`}>
      {clean.map((b, idx) => (
        <li key={idx}>{b}</li>
      ))}
    </ul>
  );
};

export const AcademicTablePrimitive: React.FC<{
  education: ResumeData["education"];
  accentColor?: string;
}> = ({ education, accentColor = "#1E293B" }) => {
  if (!education || education.length === 0) return null;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[9.5px] leading-tight">
        <thead>
          <tr style={{ backgroundColor: `${accentColor}12`, color: accentColor }}>
            <th className="border border-slate-300 px-2 py-1 text-left font-bold">Qualification / Degree</th>
            <th className="border border-slate-300 px-2 py-1 text-left font-bold">Institution / University / Board</th>
            <th className="border border-slate-300 px-2 py-1 text-center font-bold">Year</th>
            <th className="border border-slate-300 px-2 py-1 text-right font-bold">Score / Status</th>
          </tr>
        </thead>
        <tbody>
          {education.map((ed, idx) => {
            const anyEd = ed as Record<string, unknown>;
            const rawDegree = safeStr(ed.degree);
            const rawSpec = safeStr(anyEd.specialization);
            const degreeText = rawSpec && !rawDegree.toLowerCase().includes(rawSpec.toLowerCase())
              ? `${rawDegree} (${rawSpec})`
              : rawDegree;

            const rawSchool = safeStr(ed.school);
            const rawUniv = safeStr(anyEd.university || anyEd.board);
            const rawLoc = safeStr(ed.location);
            const schoolParts = [rawSchool];
            if (rawUniv && !rawSchool.toLowerCase().includes(rawUniv.toLowerCase())) schoolParts.push(rawUniv);
            if (rawLoc && !rawSchool.toLowerCase().includes(rawLoc.toLowerCase())) schoolParts.push(rawLoc);
            const schoolText = schoolParts.filter(Boolean).join(", ");

            const yearText = formatDateRange(ed.start, ed.end || anyEd.academicYear || anyEd.expectedCompletion);

            const rawDetails = safeStr(ed.details);
            const cleanScoreCandidate = rawDetails.includes("|")
              ? (rawDetails.split("|").pop() || "").trim()
              : rawDetails;
            const baseScore =
              cleanScoreCandidate ||
              (safeStr(anyEd.cgpa) ? `${safeStr(anyEd.cgpa)} CGPA` : "") ||
              safeStr(anyEd.percentage) ||
              safeStr(anyEd.grade);
            const statusText =
              anyEd.status === "pursuing" && !/pursuing|expected|ongoing/i.test(baseScore)
                ? "Pursuing"
                : "";
            const scoreText = joinNonEmpty([baseScore, statusText]);
            return (
              <tr key={idx} className="border-b border-slate-200">
                <td className="border border-slate-300 px-2 py-1 font-semibold text-slate-900">{degreeText}</td>
                <td className="border border-slate-300 px-2 py-1 text-slate-700">{schoolText}</td>
                <td className="border border-slate-300 px-2 py-1 text-center text-slate-700 whitespace-nowrap">{yearText}</td>
                <td className="border border-slate-300 px-2 py-1 text-right font-medium text-slate-800">{scoreText}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export const CustomSectionsPrimitive: React.FC<{
  customSections?: ResumeData["customSections"];
  accentColor?: string;
}> = ({ customSections, accentColor = "#1E293B" }) => {
  if (!customSections || customSections.length === 0) return null;
  return (
    <>
      {customSections.map((sec, idx) => {
        const items = (sec.bullets && sec.bullets.length > 0
          ? sec.bullets
          : sec.content
          ? [sec.content]
          : []
        ).map(safeStr).filter(Boolean);
        if (!safeStr(sec.title) && items.length === 0) return null;
        return (
          <section key={sec.id || idx} className="mb-3" data-custom-section-id={sec.id}>
            <SectionHeadingPrimitive title={sec.title || "Additional Information"} accentColor={accentColor} />
            <BulletListPrimitive bullets={items} />
          </section>
        );
      })}
    </>
  );
};
