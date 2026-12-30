import { useState } from "react";

interface DemoRole {
  role: string;
  before: string;
  after: string;
  /** Words from the job that the new line shows. */
  marks: string[];
}

// Made-up examples. Each rewrite keeps to what the original line says, like the real tool.
const DEMO_ROLES: DemoRole[] = [
  {
    role: "Frontend engineer",
    before: "Worked on website frontend using React and fixed some performance bugs on checkout pages.",
    after: "Built website frontend features in React and fixed performance bugs on the checkout pages.",
    marks: ["frontend", "React", "performance"],
  },
  {
    role: "Product manager",
    before: "Was responsible for product roadmap for food delivery app and helped engineering teams with sprints.",
    after: "Managed the product roadmap for a food delivery app and supported engineering teams through sprints.",
    marks: ["product roadmap", "engineering teams", "sprints"],
  },
  {
    role: "Data analyst",
    before: "Did weekly sales reports in Excel, also used SQL for getting the data.",
    after: "Prepared weekly sales reports in Excel, using SQL to extract the data.",
    marks: ["sales reports", "Excel", "SQL"],
  },
];

const highlight = (text: string, marks: string[]) =>
  text.split(new RegExp(`(${marks.join("|")})`)).map((part, i) =>
    marks.includes(part) ? <mark key={i} className="bg-mark px-0.5 text-mark-foreground">{part}</mark> : part,
  );

export function InteractiveTailorDemo() {
  const [picked, setPicked] = useState(0);
  const demo = DEMO_ROLES[picked];

  return (
    <div>
      <div role="group" aria-label="Example role" className="flex flex-wrap gap-x-6 gap-y-1 border-b border-border">
        {DEMO_ROLES.map((r, i) => (
          <button
            key={r.role}
            type="button"
            aria-pressed={i === picked}
            onClick={() => setPicked(i)}
            className={`-mb-px min-h-11 border-b-[3px] text-base font-semibold transition-colors ${i === picked ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          >
            {r.role}
          </button>
        ))}
      </div>
      <dl className="mt-8 grid gap-6 md:grid-cols-2 md:gap-12">
        <div>
          <dt className="text-sm font-semibold text-muted-foreground">What you wrote</dt>
          <dd className="mt-2 text-[1.15rem] leading-relaxed text-muted-foreground">{demo.before}</dd>
        </div>
        <div>
          <dt className="text-sm font-semibold text-leaf">What we suggest</dt>
          <dd className="mt-2 text-[1.15rem] font-medium leading-relaxed text-foreground">{highlight(demo.after, demo.marks)}</dd>
        </div>
      </dl>
    </div>
  );
}
