/**
 * Shared Template Rendering Primitives (P4C)
 *
 * Reusable, null-safe building blocks for resume headers, contact lines,
 * academic tables, experience/education entries, bullet lists, and custom sections.
 */
import React from "react";
import { Editable, type ResumeData } from "@/lib/resumeTemplates";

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
  onChange?: (title: string) => void;
}> = ({ title, accentColor = "#1E293B", uppercase = true, borderBottom = true, className = "", onChange }) => (
  <h2
    data-rs-head="1"
    className={`font-bold tracking-wider mb-1.5 ${uppercase ? "uppercase" : ""} ${borderBottom ? "pb-0.5 border-b" : ""} ${className}`}
    style={{
      color: accentColor,
      borderColor: borderBottom ? accentColor : undefined,
      fontSize: "11px",
    }}
  >
    <Editable value={safeStr(title)} onChange={onChange} />
  </h2>
);

export const AcademicTablePrimitive: React.FC<{
  education: ResumeData["education"];
  accentColor?: string;
  saveItem?: (index: number) => ((patch: Record<string, unknown>) => void) | undefined;
}> = ({ education, accentColor = "#1E293B", saveItem }) => {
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
            const save = saveItem?.(idx);
            const field = (name: string, value: unknown) => (
              <Editable value={safeStr(value)} onChange={save && ((v) => save({ [name]: v }))} />
            );
            const rawDegree = safeStr(ed.degree);
            const rawSpec = safeStr(anyEd.specialization);
            const specText = rawSpec && !rawDegree.toLowerCase().includes(rawSpec.toLowerCase()) ? ` (${rawSpec})` : "";

            const rawSchool = safeStr(ed.school);
            const rawUniv = safeStr(anyEd.university || anyEd.board);
            const rawLoc = safeStr(ed.location);
            const univText = rawUniv && !rawSchool.toLowerCase().includes(rawUniv.toLowerCase()) ? `, ${rawUniv}` : "";
            const showLoc = rawLoc && !rawSchool.toLowerCase().includes(rawLoc.toLowerCase());

            const start = safeStr(ed.start);
            const endField = safeStr(ed.end) ? "end" : safeStr(anyEd.academicYear) ? "academicYear" : "expectedCompletion";
            const end = safeStr(anyEd[endField]);

            const score =
              safeStr(ed.details) ||
              (safeStr(anyEd.cgpa) ? `${safeStr(anyEd.cgpa)} CGPA` : "") ||
              safeStr(anyEd.percentage) ||
              safeStr(anyEd.grade);
            const statusText =
              anyEd.status === "pursuing" && !/pursuing|expected|ongoing/i.test(score) ? "Pursuing" : "";
            return (
              <tr key={idx} className="border-b border-slate-200">
                <td className="border border-slate-300 px-2 py-1 font-semibold text-slate-900">{field("degree", rawDegree)}{specText}</td>
                <td className="border border-slate-300 px-2 py-1 text-slate-700">
                  {field("school", rawSchool)}{univText}{showLoc ? <>, {field("location", rawLoc)}</> : null}
                </td>
                <td className="border border-slate-300 px-2 py-1 text-center text-slate-700 whitespace-nowrap">
                  {start && field("start", start)}{start && end ? " – " : ""}{end && field(endField, end)}
                </td>
                <td className="border border-slate-300 px-2 py-1 text-right font-medium text-slate-800">
                  {score && field("details", score)}{score && statusText ? " · " : ""}{statusText}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
