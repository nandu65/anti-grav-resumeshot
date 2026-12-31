import { Check, Minus } from "lucide-react";
import {
  FREE_TRACKED_JOBS, PRO_BRIEFS, PRO_CHECKS, PRO_LETTERS, PRO_PRICE, PRO_SKILL_GAPS, RESUME_CHECKS, RESUME_PRICE,
} from "@/lib/prices";

type Cell = string | boolean;

const rows = (freeLimit: number): Array<[string, Cell, Cell, Cell]> => [
  ["Resumes to download", freeLimit > 0 ? `${freeLimit}` : false, "1 more", "Unlimited"],
  ["PDF", freeLimit > 0, true, true],
  ["Word", false, true, true],
  ["AI polish", "1", "That resume", "Every resume"],
  ["Job checks", "1 a month", `${RESUME_CHECKS}, no expiry`, `${PRO_CHECKS} a month`],
  ["Full score report", false, true, true],
  ["Recruiter view", "1", "That resume", "Unlimited"],
  ["Job tracker", `${FREE_TRACKED_JOBS} jobs`, `${FREE_TRACKED_JOBS} jobs`, "Unlimited"],
  ["AI rewrite for each job", false, false, true],
  ["Compare resumes", false, false, true],
  ["Cover letters", false, false, `${PRO_LETTERS} a month`],
  ["Skill gaps", false, false, `${PRO_SKILL_GAPS} a month`],
  ["Company briefs", false, false, `${PRO_BRIEFS} a month`],
];

const Value = ({ value }: { value: Cell }) => {
  if (typeof value === "string") return <>{value}</>;
  return value
    ? <><Check className="mx-auto h-5 w-5 text-leaf" aria-hidden="true" /><span className="sr-only">Yes</span></>
    : <><Minus className="mx-auto h-4 w-4 text-muted-foreground/60" aria-hidden="true" /><span className="sr-only">No</span></>;
};

/** Every feature side by side, below the plan cards. */
export function PlanTable({ freeLimit }: { freeLimit: number }) {
  return (
    <section className="mt-16">
      <h2 className="mb-5 font-display text-2xl font-bold md:text-3xl">What's in each one</h2>
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <table className="w-full table-fixed text-center text-sm sm:text-base">
          <colgroup><col className="w-[34%]" /><col /><col /><col /></colgroup>
          <thead>
            <tr className="border-b border-border align-bottom">
              <th scope="col" className="px-3 py-4 text-left font-semibold sm:px-5"><span className="sr-only">Feature</span></th>
              <th scope="col" className="px-1 py-4 font-semibold sm:px-3">Free</th>
              <th scope="col" className="px-1 py-4 font-semibold sm:px-3">One resume <span className="block text-xs font-normal text-muted-foreground sm:text-sm">{RESUME_PRICE} once</span></th>
              <th scope="col" className="bg-mark-soft px-1 py-4 font-semibold sm:px-3">Pro <span className="block text-xs font-normal text-muted-foreground sm:text-sm">{PRO_PRICE} a month</span></th>
            </tr>
          </thead>
          <tbody>
            {rows(freeLimit).map(([name, ...cells]) => (
              <tr key={name} className="border-b border-border last:border-b-0">
                <th scope="row" className="px-3 py-3 text-left font-medium sm:px-5">{name}</th>
                {cells.map((value, i) => (
                  <td key={i} className={`px-1 py-3 sm:px-3 ${i === 2 ? "bg-mark-soft font-medium" : ""}`}><Value value={value} /></td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
