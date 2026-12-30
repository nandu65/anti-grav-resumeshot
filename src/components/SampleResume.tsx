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
      <div className="text-[2.1em] font-bold leading-tight">Asha Rao</div>
      <div className="text-[#66736d]">Product Analyst · Pune, India · asha.rao@example.com</div>
      <Head>Summary</Head>
      <p>Product analyst who builds <Hit>dashboards</Hit> and reports for retail teams.</p>
      <Head>Experience</Head>
      <Role what="Product Analyst, Bluefin Retail" when="Jan 2023 – Present" />
      <ul className="list-disc pl-[1.2em]">
        <li>Built <Hit>Power BI dashboards</Hit> used by 40 store managers</li>
        <li>Wrote <Hit>SQL</Hit> reports that cut weekly reporting from 6 hours to 2 hours</li>
      </ul>
      <Role what="Data Associate, Northwind Foods" when="Jul 2020 – Dec 2022" />
      <ul className="list-disc pl-[1.2em]">
        <li>Cleaned sales data for 12 regions in Excel and <Hit>SQL</Hit></li>
        <li>Trained 5 new associates on Excel reporting</li>
      </ul>
      <Head>Projects</Head>
      <Role what="Churn Predictor" when={<><Hit>Python</Hit>, scikit-learn</>} />
      <ul className="list-disc pl-[1.2em]">
        <li>Trained a model on 20,000 customer records to find customers likely to leave</li>
      </ul>
      <Head>Skills</Head>
      <p><Hit>SQL</Hit>, <Hit>Python</Hit>, Excel, <Hit>Power BI</Hit></p>
      <Head>Education</Head>
      <Role what="B.Com, Fergusson College" when="2017 – 2020" />
    </div>
  );
}
