import type { ReactNode } from "react";
import { Check, X } from "lucide-react";
import {
  FREE_TRACKED_JOBS, MAX_BRIEFS, MAX_CHECKS, MAX_LETTERS, MAX_NAMES, MAX_POLISHES, MAX_SKILL_GAPS, PRO_BRIEFS, PRO_CHECKS, PRO_LETTERS, PRO_NAMES, PRO_POLISHES, PRO_SKILL_GAPS, RESUME_CHECKS, RESUME_POLISHES,
} from "@/lib/prices";

export type PlanId = "free" | "resume" | "pro" | "max";

export interface PlanColumn {
  id: PlanId;
  name: string;
  price: string;
  cadence: string;
  /** One line on what the price means or who it's for. */
  note: string;
  badge?: string;
  action: ReactNode;
}

type Cell = string | boolean;
interface Row { name: string; hint: string; cells: [Cell, Cell, Cell, Cell] }

const groupsFor = (freeLimit: number): Array<{ title: string; rows: Row[] }> => [
  {
    title: "Your resume",
    rows: [
      { name: "Builder and all templates", hint: "Build, edit and preview as long as you like", cells: [true, true, true, true] },
      { name: "Download your resume", hint: "Edit it, change the template, download again", cells: [freeLimit > 0 ? "For 24 hours" : false, "No limit", "No limit", "No limit"] },
      { name: "People you can make resumes for", hint: "You, plus friends or family", cells: [freeLimit > 1 ? `Up to ${freeLimit}` : freeLimit > 0 ? "1" : false, "1 more", `${PRO_NAMES} a month`, `${MAX_NAMES} a month`] },
      { name: "PDF download", hint: "Clean text that hiring software can read", cells: [freeLimit > 0, true, true, true] },
      { name: "Word download", hint: "A file you can edit yourself", cells: [false, false, false, true] },
      { name: "AI polish", hint: "Clearer wording for your whole resume", cells: ["1 time", `${RESUME_POLISHES} a month`, `${PRO_POLISHES} a month`, `${MAX_POLISHES} a month`] },
    ],
  },
  {
    title: "Matching the job",
    rows: [
      { name: "Resume checks against a job", hint: "Your score, and the job's words you're missing", cells: ["1 a month", `${RESUME_CHECKS}, no expiry`, `${PRO_CHECKS} a month`, `${MAX_CHECKS} a month`] },
      { name: "Every missing keyword", hint: "The full score report, not only the first 2", cells: [false, true, true, true] },
      { name: "Recruiter view", hint: "What stands out in a 6-second look", cells: ["1 resume", "That resume", "No limit", "No limit"] },
      { name: "AI rewrite for each job", hint: "Your resume reworded for the job you want", cells: ["1 resume", "1 resume", true, true] },
      { name: "Compare resumes", hint: "Find out which version to send", cells: ["1 time", "1 time", true, true] },
    ],
  },
  {
    title: "Applying",
    rows: [
      { name: "Job tracker", hint: "Every application in one place", cells: [`${FREE_TRACKED_JOBS} jobs`, `${FREE_TRACKED_JOBS} jobs`, "No limit", "No limit"] },
      { name: "Cover letters", hint: "Written from your resume and the job", cells: [false, false, `${PRO_LETTERS} a month`, `${MAX_LETTERS} a month`] },
      { name: "Skill gap plans", hint: "What to learn next for the role", cells: ["1 time", "1 time", `${PRO_SKILL_GAPS} a month`, `${MAX_SKILL_GAPS} a month`] },
      { name: "Company briefs", hint: "What to know before the interview", cells: [false, false, `${PRO_BRIEFS} a month`, `${MAX_BRIEFS} a month`] },
    ],
  },
];

const Value = ({ value }: { value: Cell }) => {
  if (typeof value === "string") return <>{value}</>;
  return value
    ? <><Check className="mx-auto h-5 w-5 text-leaf" strokeWidth={2.5} aria-hidden="true" /><span className="sr-only">Included</span></>
    : <><X className="mx-auto h-4 w-4 text-destructive/70" aria-hidden="true" /><span className="sr-only">Not included</span></>;
};

const Badge = ({ children }: { children: ReactNode }) => (
  <span className="inline-block bg-mark px-1.5 py-0.5 text-sm font-semibold text-mark-foreground">{children}</span>
);

/**
 * The plans as one table: price and button on top, then what each one includes and leaves out.
 * On a phone the columns are too narrow for buttons, so the plan is picked above the table.
 */
export function PlanTable({ freeLimit, plans, picked, onPick }: {
  freeLimit: number;
  plans: PlanColumn[];
  picked: PlanId;
  onPick: (id: PlanId) => void;
}) {
  const chosen = plans.find((p) => p.id === picked) ?? plans[plans.length - 1];
  const groups = groupsFor(freeLimit);

  return (
    <section aria-label="Plans">
      <div className="mb-5 lg:hidden">
        <fieldset className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <legend className="sr-only">Plan</legend>
          {plans.map((p) => (
            <label key={p.id} className={`flex cursor-pointer flex-col rounded-[8px] border p-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${p.id === chosen.id ? "border-primary bg-surface-selected" : "border-input bg-card"}`}>
              <input type="radio" name="plan" value={p.id} className="sr-only" checked={p.id === chosen.id} onChange={() => onPick(p.id)} />
              <span className="text-sm font-medium leading-tight">{p.name}</span>
              <span className="mt-auto pt-1 font-display text-2xl font-bold">{p.price}</span>
            </label>
          ))}
        </fieldset>
        <div className="mt-3 rounded-lg border border-primary bg-card p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-display text-xl font-bold">{chosen.name}</p>
            {chosen.badge && <Badge>{chosen.badge}</Badge>}
          </div>
          <p className="mt-1"><span className="font-display text-4xl font-bold">{chosen.price}</span> <span className="text-muted-foreground">{chosen.cadence}</span></p>
          <p className="mb-4 mt-1 text-muted-foreground">{chosen.note}</p>
          {chosen.action}
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <table className="w-full table-fixed text-center text-[13px] sm:text-sm lg:text-base">
          <caption className="sr-only">What each plan includes</caption>
          <colgroup><col className="w-[30%] lg:w-[24%]" /><col /><col /><col /><col /></colgroup>
          <thead>
            <tr className="align-top">
              <td className="px-3 py-3 text-left lg:p-6">
                <p className="hidden font-display text-2xl font-bold leading-tight lg:block">See what you get</p>
                <div className="mt-3 hidden space-y-1 text-muted-foreground lg:block">
                  <p><Check className="mr-2 inline h-5 w-5 text-leaf" strokeWidth={2.5} aria-hidden="true" />Included</p>
                  <p><X className="mr-2 inline h-5 w-5 p-0.5 text-destructive/70" aria-hidden="true" />Not included</p>
                </div>
              </td>
              {plans.map((p) => (
                <th key={p.id} scope="col" className={`h-px px-1 py-3 font-normal lg:p-4 ${p.id === "pro" ? "bg-mark-soft" : ""}`}>
                  <span className="font-semibold lg:hidden">{p.name}</span>
                  <div className="hidden h-full flex-col text-left lg:flex">
                    <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-xl font-bold">{p.name}</span>
                      {p.badge && <Badge>{p.badge}</Badge>}
                    </div>
                    <p className="mt-2"><span className="font-display text-4xl font-bold">{p.price}</span> <span className="text-sm text-muted-foreground">{p.cadence}</span></p>
                    <p className="mb-5 mt-1 text-sm leading-snug text-muted-foreground">{p.note}</p>
                    <div className="mt-auto">{p.action}</div>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          {groups.map((group) => (
            <tbody key={group.title}>
              <tr className="border-t border-border bg-muted/60">
                <th scope="rowgroup" colSpan={3} className="px-3 py-2.5 text-left font-display font-bold lg:px-6">{group.title}</th>
                <td className="bg-mark-soft" />
                <td />
              </tr>
              {group.rows.map((row) => (
                <tr key={row.name} className="border-t border-border">
                  <th scope="row" className="px-3 py-3 text-left font-medium leading-snug lg:px-6">
                    {row.name}
                    <span className="hidden text-sm font-normal text-muted-foreground lg:block">{row.hint}</span>
                  </th>
                  {row.cells.map((value, i) => (
                    <td key={i} className={`px-1 py-3 lg:px-3 ${i === 2 ? "bg-mark-soft font-semibold" : ""}`}><Value value={value} /></td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </section>
  );
}
