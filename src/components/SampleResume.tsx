import type { ReactNode } from "react";

const Hit = ({ children }: { children: ReactNode }) => (
  <mark className="bg-[#ffe04a] px-[2px] text-inherit [box-decoration-break:clone]">{children}</mark>
);

const Head = ({ children }: { children: ReactNode }) => (
  <div className="mb-[.7em] mt-[1.5em] border-b border-[#0d3b2e] pb-[.25em] font-display text-[.86em] font-semibold text-[#0d3b2e]">{children}</div>
);

const Role = ({ what, when }: { what: string; when: ReactNode }) => (
  <div className="mt-[.8em] flex justify-between gap-3">
    <span className="font-bold">{what}</span>
    <span className="shrink-0 text-[#66736d]">{when}</span>
  </div>
);

/** Made-up resume with the words a job asks for highlighted. Always white paper, in light and dark. */
export function SampleResume({ className = "" }: { className?: string }) {
  return (
    <div
      role="img"
      aria-label="Sample resume with matching words highlighted in yellow"
      className={`bg-white px-[7%] pb-[10%] pt-[7%] text-[#13211c] ${className}`}
      style={{ fontFamily: "'Source Serif 4', Georgia, serif", lineHeight: 1.5 }}
    >
      <div className="text-[2.1em] font-bold leading-tight">Ananya Varma</div>
      <div className="text-[#66736d]">MBA, Marketing and Strategy · Hyderabad, India</div>
      <Head>Summary</Head>
      <p>MBA student with two years in retail sales and a summer internship in brand marketing.</p>
      <Head>Experience</Head>
      <Role what="Summer Intern, Saffron Foods" when="2026" />
      <ul className="list-disc pl-[1.2em]">
        <li>Built the <Hit>go-to-market</Hit> plan for a new snack in 3 cities</li>
        <li>Ran <Hit>market research</Hit> with 240 shoppers and 18 store owners</li>
      </ul>
      <Role what="Sales Executive, Bluefin Retail" when="2023 – 2025" />
      <ul className="list-disc pl-[1.2em]">
        <li>Grew monthly sales across 45 dealers from ₹18 lakh to ₹24 lakh</li>
        <li>Made the weekly <Hit>Excel</Hit> report used by 6 area managers</li>
      </ul>
      <Head>Projects</Head>
      <Role what="Cold Coffee Market Entry" when="2026" />
      <ul className="list-disc pl-[1.2em]">
        <li>Did <Hit>market sizing</Hit> for a ₹40 crore category in 4 cities</li>
      </ul>
      <Head>Skills</Head>
      <p><Hit>Go-to-market</Hit>, <Hit>market research</Hit>, <Hit>Excel</Hit>, <Hit>presentations</Hit></p>
      <Head>Education</Head>
      <Role what="MBA, Deccan Ridge School of Management" when="2025 – 2027" />
    </div>
  );
}
