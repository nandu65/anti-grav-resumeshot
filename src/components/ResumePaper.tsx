import { useMemo, type ReactNode } from "react";
import type { ResumeData } from "@/lib/resumeTemplates";

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function useMarker(words: string[]) {
  return useMemo(() => {
    const list = [...new Set(words.map((w) => w?.trim()).filter((w) => w && w.length > 1))].sort((a, b) => b.length - a.length);
    if (!list.length) return (text: string): ReactNode => text;
    const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(${list.map(escapeRegex).join("|")})(?![\\p{L}\\p{N}])`, "giu");
    return (text: string): ReactNode =>
      (text || "").split(pattern).map((part, i) => (i % 2 ? <mark key={i} className="bg-[#ffe04a] px-[2px] text-inherit [box-decoration-break:clone]">{part}</mark> : part));
  }, [words]);
}

const Head = ({ children }: { children: ReactNode }) => (
  <h3 className="mb-[.6em] mt-[1.4em] border-b border-[#0d3b2e] pb-[.2em] text-[.9em] font-semibold tracking-normal text-[#0d3b2e]">{children}</h3>
);

const Row = ({ what, when }: { what: ReactNode; when?: ReactNode }) => (
  <div className="mt-[.8em] flex flex-wrap justify-between gap-x-4">
    <span className="font-bold">{what}</span>
    {when && <span className="text-[#66736d]">{when}</span>}
  </div>
);

const join = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(", ");
const span = (start?: string, end?: string) => [start, end].filter(Boolean).join(" – ");

/** A resume as plain white paper with the job's words highlighted. For reading only: downloads use the real templates. */
export function ResumePaper({ resume, words, plainText, className = "" }: {
  resume: ResumeData | null;
  words: string[];
  /** Shown instead when the resume has no sections we recognise. */
  plainText?: string | null;
  className?: string;
}) {
  const mark = useMarker(words);
  const lines = (bullets?: string[]) => !!bullets?.length && (
    <ul className="list-disc pl-[1.2em]">{bullets.map((b, i) => <li key={i}>{mark(b)}</li>)}</ul>
  );
  const shell = `bg-white px-[7%] py-[7%] text-[#13211c] ${className}`;
  const style = { fontFamily: "'Source Serif 4', Georgia, serif", lineHeight: 1.5 };

  if (!resume) {
    return <div className={`${shell} whitespace-pre-wrap break-words`} style={style}>{plainText ? mark(plainText) : "The text of this resume wasn't saved."}</div>;
  }
  const r = resume;
  const contact = [r.title, r.location, r.email, r.phone].filter(Boolean).join(" · ");
  return (
    <div className={`${shell} break-words`} style={style}>
      <div className="text-[2em] font-bold leading-tight">{r.name || "Your resume"}</div>
      {contact && <div className="text-[#66736d]">{contact}</div>}
      {r.summary && <><Head>Summary</Head><p>{mark(r.summary)}</p></>}
      {!!r.experience?.length && <><Head>Experience</Head>{r.experience.map((e, i) => <div key={i}><Row what={mark(join(e.role, e.company))} when={span(e.start, e.end)} />{lines(e.bullets)}</div>)}</>}
      {!!r.leadership?.length && <><Head>Leadership</Head>{r.leadership.map((e, i) => <div key={i}><Row what={mark(join(e.role, e.organization))} when={span(e.start, e.end)} />{lines(e.bullets)}</div>)}</>}
      {!!r.projects?.length && <><Head>Projects</Head>{r.projects.map((p, i) => <div key={i}><Row what={mark(p.name)} when={mark(p.tech)} />{lines(p.bullets)}</div>)}</>}
      {!!r.skills?.length && <><Head>Skills</Head>{r.skills.map((s, i) => <p key={i}>{s.category && !/^skills?$/i.test(s.category) && <span className="font-bold">{s.category}: </span>}{mark((s.items ?? []).join(", "))}</p>)}</>}
      {!!r.education?.length && <><Head>Education</Head>{r.education.map((e, i) => <div key={i}><Row what={mark(join(e.degree, e.school))} when={span(e.start, e.end)} />{e.details && <p>{mark(e.details)}</p>}</div>)}</>}
      {!!r.certifications?.length && <><Head>Certifications</Head>{r.certifications.map((c, i) => <p key={i}>{mark(c)}</p>)}</>}
    </div>
  );
}
