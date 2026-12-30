/**
 * P4C Professional Templates (6 Genuinely Distinct Layouts)
 *
 * - HarvardClassicPreview ("harvard-classic")
 * - IndianMbaPlacementPreview ("indian-mba-placement")
 * - IndianFresherPreview ("indian-fresher")
 * - IbConsultingPreview ("ib-consulting")
 * - TechSpecialistPreview ("tech-specialist")
 * - AcademicCvPreview ("academic-cv")
 *
 * Every text is editable in place. Each template keeps its own section order until the user moves a section.
 */
import React from "react";
import {
  BulletsEditor,
  Editable,
  getChosenSectionOrder,
  getSectionTitle,
  updateSectionTitle,
  type ResumeData,
} from "@/lib/resumeTemplates";
import {
  AcademicTablePrimitive,
  SectionHeadingPrimitive,
  isSectionHidden,
  safeStr,
} from "./templatePrimitives";

type Update = ((patch: Partial<ResumeData>) => void) | undefined;
type Props = { r: ResumeData; update?: Update };
type SectionKey = "summary" | "experience" | "education" | "projects" | "leadership" | "skills" | "certifications";
type ListKey = "experience" | "education" | "projects" | "leadership" | "skills";

/** Saves one field of one entry in a list section. */
function saveItem(r: ResumeData, update: Update, key: ListKey, index: number) {
  if (!update) return undefined;
  return (patch: Record<string, unknown>) =>
    update({ [key]: ((r[key] || []) as unknown[]).map((x, i) => (i === index ? { ...(x as object), ...patch } : x)) });
}

const Text: React.FC<{
  value: unknown;
  save?: (patch: Record<string, unknown>) => void;
  field: string;
  className?: string;
}> = ({ value, save, field, className }) => (
  <Editable value={safeStr(value)} onChange={save && ((v) => save({ [field]: v }))} className={className} />
);

/** Non-empty fields next to each other with a separator between them. */
const Fields: React.FC<{
  item: Record<string, unknown>;
  fields: string[];
  separator: string;
  save?: (patch: Record<string, unknown>) => void;
}> = ({ item, fields, separator, save }) => (
  <>
    {fields.filter((f) => safeStr(item[f])).map((f, i) => (
      <React.Fragment key={f}>
        {i > 0 && separator}
        <Text value={item[f]} save={save} field={f} />
      </React.Fragment>
    ))}
  </>
);

const Bullets: React.FC<{ bullets?: string[]; onChange?: (v: string[]) => void }> = ({ bullets, onChange }) => {
  const clean = (bullets || []).filter((b) => safeStr(b));
  if (clean.length === 0) return null;
  return (
    <BulletsEditor
      bullets={clean}
      onChange={onChange}
      className="list-disc pl-4 space-y-0.5 text-[10px] leading-snug text-slate-700"
    />
  );
};

const EducationList: React.FC<Props> = ({ r, update }) => (
  <div className="space-y-1.5">
    {r.education.map((ed, idx) => {
      const item = ed as unknown as Record<string, unknown>;
      const save = saveItem(r, update, "education", idx);
      const place = safeStr(item.university) || safeStr(item.board);
      const placeShown = place && !safeStr(ed.school).toLowerCase().includes(place.toLowerCase());
      const specialization = safeStr(item.specialization);
      const specShown = specialization && !safeStr(ed.degree).toLowerCase().includes(specialization.toLowerCase());
      const endField = safeStr(ed.end) ? "end" : safeStr(item.academicYear) ? "academicYear" : "expectedCompletion";
      const score = safeStr(ed.details) || safeStr(item.gpa) || (safeStr(item.cgpa) ? `${safeStr(item.cgpa)} CGPA` : "") || safeStr(item.percentage);
      const pursuing = item.status === "pursuing" && !/pursuing|expected/i.test(score);
      const hasSchool = Boolean(safeStr(ed.school));
      return (
        <div key={idx} className="text-[10px]">
          <div className="flex justify-between items-baseline gap-2">
            <span className="font-bold text-slate-900">
              {hasSchool ? <Text value={ed.school} save={save} field="school" /> : <Text value={ed.degree} save={save} field="degree" />}
              {placeShown ? `, ${place}` : ""}
              {safeStr(ed.location) ? <>, <Text value={ed.location} save={save} field="location" /></> : null}
            </span>
            <span className="text-[9.5px] text-slate-600 whitespace-nowrap">
              <Fields item={item} fields={["start", endField]} separator=" – " save={save} />
            </span>
          </div>
          <div className="flex justify-between items-baseline gap-2 text-slate-700">
            <span>
              {hasSchool ? <Text value={ed.degree} save={save} field="degree" /> : null}
              {specShown ? ` (${specialization})` : ""}
            </span>
            <span className="text-[9.5px] font-medium text-slate-800">
              {score ? <Text value={score} save={save} field="details" /> : null}
              {pursuing ? `${score ? " · " : ""}Pursuing` : ""}
            </span>
          </div>
        </div>
      );
    })}
  </div>
);

const ExperienceList: React.FC<Props & { compact?: boolean }> = ({ r, update, compact }) => (
  <div className={compact ? "space-y-2" : "space-y-2.5"}>
    {r.experience.map((exp, idx) => {
      const item = exp as unknown as Record<string, unknown>;
      const save = saveItem(r, update, "experience", idx);
      const hasDates = safeStr(exp.start) || safeStr(exp.end);
      return (
        <div key={idx}>
          <div className="flex justify-between items-baseline gap-2 text-[10.5px]">
            <span className="font-bold text-slate-900"><Fields item={item} fields={["role", "company"]} separator=" — " save={save} /></span>
            <span className="text-[9.5px] text-slate-600 whitespace-nowrap">
              <Fields item={item} fields={["location"]} separator="" save={save} />
              {safeStr(exp.location) && hasDates ? " · " : ""}
              <Fields item={item} fields={["start", "end"]} separator=" – " save={save} />
            </span>
          </div>
          <Bullets bullets={exp.bullets} onChange={save && ((v) => save({ bullets: v }))} />
        </div>
      );
    })}
  </div>
);

const LeadershipList: React.FC<Props> = ({ r, update }) => (
  <div className="space-y-2">
    {(r.leadership || []).map((l, idx) => {
      const item = l as unknown as Record<string, unknown>;
      const save = saveItem(r, update, "leadership", idx);
      const hasDates = safeStr(l.start) || safeStr(l.end);
      return (
        <div key={idx}>
          <div className="flex justify-between items-baseline gap-2 text-[10px]">
            <span className="font-bold text-slate-900"><Fields item={item} fields={["role", "organization"]} separator=" — " save={save} /></span>
            <span className="text-[9.5px] text-slate-600 whitespace-nowrap">
              <Fields item={item} fields={["location"]} separator="" save={save} />
              {safeStr(l.location) && hasDates ? " · " : ""}
              <Fields item={item} fields={["start", "end"]} separator=" – " save={save} />
            </span>
          </div>
          <Bullets bullets={l.bullets} onChange={save && ((v) => save({ bullets: v }))} />
        </div>
      );
    })}
  </div>
);

const ProjectList: React.FC<Props> = ({ r, update }) => (
  <div className="space-y-2">
    {r.projects.map((p, idx) => {
      const save = saveItem(r, update, "projects", idx);
      return (
        <div key={idx}>
          <div className="text-[10.5px] font-bold text-slate-900">
            <Text value={p.name} save={save} field="name" />
            {safeStr(p.tech) ? <> (<Text value={p.tech} save={save} field="tech" />)</> : null}
          </div>
          <Bullets bullets={p.bullets} onChange={save && ((v) => save({ bullets: v }))} />
        </div>
      );
    })}
  </div>
);

const SkillList: React.FC<Props> = ({ r, update }) => (
  <div className="space-y-1 text-[10px] text-slate-800">
    {r.skills.map((group, idx) => {
      const items = (group.items || []).map(safeStr).filter(Boolean);
      if (items.length === 0) return null;
      const save = saveItem(r, update, "skills", idx);
      return (
        <div key={idx}>
          <span className="font-bold text-slate-900">
            <Text value={safeStr(group.category) || "Skills"} save={save} field="category" />:{" "}
          </span>
          <Editable
            value={items.join(", ")}
            onChange={save && ((v) => save({ items: v.split(",").map((x) => x.trim()).filter(Boolean) }))}
          />
        </div>
      );
    })}
  </div>
);

function headerLinkList(r: ResumeData) {
  const extra = r as unknown as Record<string, unknown>;
  const seen = new Set<string>();
  const out: { value: string; save: (v: string) => Partial<ResumeData> }[] = [];
  const add = (raw: unknown, save: (v: string) => Partial<ResumeData>) => {
    const value = safeStr(raw);
    const norm = value.toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/+$/, "");
    if (!value || seen.has(norm)) return;
    seen.add(norm);
    out.push({ value, save });
  };
  (r.links || []).forEach((l, i) => {
    const field = l?.url ? "url" : "label";
    add(l?.[field], (v) => ({ links: r.links.map((x, j) => (j === i ? { ...x, [field]: v } : x)) }));
  });
  for (const field of ["linkedin", "github", "portfolio"]) {
    add(extra[field], (v) => ({ [field]: v }) as Partial<ResumeData>);
  }
  return out;
}

const Header: React.FC<Props & { centered?: boolean; serif?: boolean; accent: string; showLogo?: boolean }> = ({
  r, update, centered, serif, accent, showLogo,
}) => {
  const contact = [
    ...(["email", "phone", "location"] as const)
      .filter((f) => safeStr(r[f]))
      .map((f) => ({ key: f as string, value: safeStr(r[f]), save: (v: string): Partial<ResumeData> => ({ [f]: v }) })),
    ...headerLinkList(r).map((l, i) => ({ key: `link_${i}`, ...l })),
  ];
  return (
    <header
      className={`mb-3 pb-2 border-b-2 ${centered ? "text-center" : "flex justify-between items-start gap-3"}`}
      style={{ borderColor: accent, fontFamily: serif ? "Georgia, serif" : undefined }}
    >
      <div className="min-w-0 flex-1">
        <Editable
          as="h1"
          value={safeStr(r.name)}
          onChange={update && ((v) => update({ name: v }))}
          className="text-[20px] font-bold tracking-tight text-slate-950 leading-tight"
        />
        {safeStr(r.title) && (
          <Editable as="p" value={r.title} onChange={update && ((v) => update({ title: v }))} className="text-[11px] font-medium text-slate-700 mt-0.5" />
        )}
        {contact.length > 0 && (
          <p className="text-[9.5px] text-slate-600 mt-1 break-words">
            {contact.map((c, i) => (
              <React.Fragment key={c.key}>
                {i > 0 && " · "}
                <Editable value={c.value} onChange={update && ((v) => update(c.save(v)))} />
              </React.Fragment>
            ))}
          </p>
        )}
      </div>
      {showLogo && safeStr(r.logoUrl) && (
        <img src={safeStr(r.logoUrl)} alt="Institution logo" className="h-12 w-12 object-contain shrink-0" />
      )}
    </header>
  );
};

interface Layout {
  accent: string;
  className: string;
  fontFamily?: string;
  serif?: boolean;
  centered?: boolean;
  showLogo?: boolean;
  compact?: boolean;
  educationTable?: boolean;
  summaryClass?: string;
  sectionClass?: string;
  order: SectionKey[];
  titles: Record<SectionKey, string>;
}

const POSITIONS = "positions of responsibility";
const customKeyOf = (id: string) => (id.startsWith("custom_") ? id : `custom_${id}`);

const LayoutPreview: React.FC<Props & { layout: Layout }> = ({ r, update, layout }) => {
  const { accent } = layout;
  const customSections = r.customSections || [];
  const chosen = getChosenSectionOrder(r);
  const customKeys = customSections.map((cs, i) => customKeyOf(cs.id || String(i)));
  const order: string[] = chosen
    ? [...new Set([...chosen.map((k) => (customSections.some((cs) => cs.id === k) ? customKeyOf(k) : k)), ...layout.order, ...customKeys])]
    : [...layout.order, ...customKeys];

  const leadershipShown = !isSectionHidden(r, "leadership") && (r.leadership?.length || 0) > 0;
  // "Positions of Responsibility" may come both as leadership entries and as a custom section: print one heading.
  const mergedPositions = layout.titles.leadership.toLowerCase() === POSITIONS && leadershipShown;

  const customBullets = (index: number) => {
    const cs = customSections[index];
    const bullets = (cs.bullets?.length ? cs.bullets : cs.content ? [cs.content] : []).filter((b) => safeStr(b));
    const save = update && ((v: string[]) =>
      update({ customSections: customSections.map((x, i) => (i === index ? { ...x, bullets: v, content: v.join("\n") } : x)) }));
    return bullets.length ? <Bullets bullets={bullets} onChange={save} /> : null;
  };

  const body = (key: SectionKey): React.ReactNode => {
    switch (key) {
      case "summary":
        return safeStr(r.summary) ? (
          <Editable
            as="p"
            multiline
            value={r.summary}
            onChange={update && ((v) => update({ summary: v }))}
            className={`whitespace-pre-wrap ${layout.summaryClass || "text-[10px] leading-snug text-slate-800"}`}
          />
        ) : null;
      case "experience":
        return r.experience?.length ? <ExperienceList r={r} update={update} compact={layout.compact} /> : null;
      case "education":
        if (!r.education?.length) return null;
        return layout.educationTable
          ? <AcademicTablePrimitive education={r.education} accentColor={accent} saveItem={(i) => saveItem(r, update, "education", i)} />
          : <EducationList r={r} update={update} />;
      case "projects":
        return r.projects?.length ? <ProjectList r={r} update={update} /> : null;
      case "leadership":
        if (!r.leadership?.length) return null;
        return (
          <>
            <LeadershipList r={r} update={update} />
            {mergedPositions && customSections.map((cs, i) =>
              safeStr(cs.title).toLowerCase() === POSITIONS ? <div key={cs.id || i} className="mt-1">{customBullets(i)}</div> : null
            )}
          </>
        );
      case "skills":
        return r.skills?.some((s) => (s.items || []).some((x) => safeStr(x))) ? <SkillList r={r} update={update} /> : null;
      case "certifications": {
        const certs = (r.certifications || []).filter((c) => safeStr(c));
        return certs.length ? <Bullets bullets={certs} onChange={update && ((v) => update({ certifications: v }))} /> : null;
      }
      default:
        return null;
    }
  };

  const renderCustom = (index: number) => {
    const cs = customSections[index];
    if (mergedPositions && safeStr(cs.title).toLowerCase() === POSITIONS) return null;
    if (isSectionHidden(r, cs.id) || isSectionHidden(r, customKeyOf(cs.id || String(index)))) return null;
    const bullets = customBullets(index);
    if (!safeStr(cs.title) && !bullets) return null;
    return (
      <section key={customKeys[index]} data-rs-sec="custom" data-custom-section-id={cs.id} className={layout.sectionClass || "mb-3"}>
        <SectionHeadingPrimitive
          title={cs.title || "Additional Information"}
          accentColor={accent}
          onChange={update && ((v) => update({ customSections: customSections.map((x, i) => (i === index ? { ...x, title: v } : x)) }))}
        />
        {bullets}
      </section>
    );
  };

  return (
    <div
      className={layout.className}
      style={{ fontFamily: layout.fontFamily, fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined }}
    >
      <Header r={r} update={update} centered={layout.centered} serif={layout.serif} accent={accent} showLogo={layout.showLogo} />
      {order.map((key) => {
        const customIndex = customKeys.indexOf(key);
        if (customIndex !== -1) return renderCustom(customIndex);
        if (!layout.order.includes(key as SectionKey) || isSectionHidden(r, key)) return null;
        const content = body(key as SectionKey);
        if (!content) return null;
        return (
          <section key={key} data-rs-sec={key} className={layout.sectionClass || "mb-3"}>
            <SectionHeadingPrimitive
              title={getSectionTitle(r, key, layout.titles[key as SectionKey])}
              accentColor={accent}
              onChange={update && ((v) => updateSectionTitle(r, update, key, v))}
            />
            {content}
          </section>
        );
      })}
    </div>
  );
};

const accentOf = (r: ResumeData, fallback: string) => safeStr(r.settings?.primaryColor) || fallback;

export const HarvardClassicPreview: React.FC<Props> = ({ r, update }) => (
  <LayoutPreview r={r} update={update} layout={{
    accent: accentOf(r, "#111827"),
    className: "p-7 text-slate-900 bg-white",
    fontFamily: "Georgia, 'Times New Roman', serif",
    centered: true,
    serif: true,
    summaryClass: "text-[10px] leading-relaxed text-slate-800",
    order: ["summary", "education", "experience", "leadership", "projects", "skills", "certifications"],
    titles: {
      summary: "Summary", education: "Education", experience: "Experience", leadership: "Leadership & Activities",
      projects: "Projects", skills: "Skills & Additional", certifications: "Certifications",
    },
  }} />
);

export const IndianMbaPlacementPreview: React.FC<Props> = ({ r, update }) => (
  <LayoutPreview r={r} update={update} layout={{
    accent: accentOf(r, "#1E40AF"),
    className: "p-6 text-slate-900 bg-white font-sans",
    showLogo: true,
    compact: true,
    educationTable: true,
    order: ["summary", "education", "experience", "projects", "leadership", "certifications", "skills"],
    titles: {
      summary: "Profile Summary", education: "Academic Qualifications", experience: "Summer Internships & Work Experience",
      projects: "Academic Projects & Case Competitions", leadership: "Positions of Responsibility",
      certifications: "Certifications & Awards", skills: "Core Competencies & Tools",
    },
  }} />
);

export const IndianFresherPreview: React.FC<Props> = ({ r, update }) => (
  <LayoutPreview r={r} update={update} layout={{
    accent: accentOf(r, "#059669"),
    className: "p-6 text-slate-900 bg-white font-sans",
    educationTable: true,
    order: ["summary", "education", "skills", "experience", "projects", "leadership", "certifications"],
    titles: {
      summary: "Career Objective", education: "Education", skills: "Technical & Core Skills", experience: "Internships & Training",
      projects: "Academic Projects", leadership: "Leadership & Extracurriculars", certifications: "Certifications",
    },
  }} />
);

export const IbConsultingPreview: React.FC<Props> = ({ r, update }) => (
  <LayoutPreview r={r} update={update} layout={{
    accent: "#000000",
    className: "p-6 text-black bg-white",
    fontFamily: "'Times New Roman', Georgia, serif",
    centered: true,
    serif: true,
    compact: true,
    summaryClass: "text-[9.5px] leading-snug",
    sectionClass: "mb-2.5",
    order: ["summary", "experience", "education", "leadership", "projects", "skills", "certifications"],
    titles: {
      summary: "Executive Profile", experience: "Professional & Deal Experience", education: "Education", leadership: "Leadership",
      projects: "Selected Transactions & Projects", skills: "Technical Skills", certifications: "Certifications",
    },
  }} />
);

export const TechSpecialistPreview: React.FC<Props> = ({ r, update }) => (
  <LayoutPreview r={r} update={update} layout={{
    accent: accentOf(r, "#0284C7"),
    className: "p-6 text-slate-900 bg-white font-sans",
    order: ["summary", "skills", "experience", "projects", "education", "leadership", "certifications"],
    titles: {
      summary: "Engineering Summary", skills: "Technical Stack", experience: "Engineering Experience",
      projects: "Systems & Open-Source Projects", education: "Education", leadership: "Engineering Leadership", certifications: "Certifications",
    },
  }} />
);

export const AcademicCvPreview: React.FC<Props> = ({ r, update }) => (
  <LayoutPreview r={r} update={update} layout={{
    accent: accentOf(r, "#1E293B"),
    className: "p-7 text-slate-900 bg-white",
    fontFamily: "Georgia, serif",
    centered: true,
    serif: true,
    summaryClass: "text-[10px] leading-relaxed text-slate-800",
    order: ["summary", "education", "experience", "projects", "leadership", "certifications", "skills"],
    titles: {
      summary: "Research Interests & Profile", education: "Academic Qualifications",
      experience: "Academic Appointments & Research Experience", projects: "Research Projects & Grants",
      leadership: "Teaching & Academic Service", certifications: "Fellowships, Awards & Memberships",
      skills: "Methodologies & Technical Skills",
    },
  }} />
);
