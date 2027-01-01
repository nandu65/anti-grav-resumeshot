import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Stats {
  limit: number;
  used_free: number;
  wanted_more: number;
  then_paid: number;
  passes_sold: number;
  packs_sold?: number;
}

type Call = (action: string, extra?: Record<string, unknown>) => Promise<unknown>;

/** Sets how many resumes everyone may download free, and shows whether the limit makes people pay. */
export function FreeResumesPanel({ call }: { call: Call }) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState<number | null>(null);

  const load = async () => {
    const result = (await call("get_free_resumes")) as Stats | null;
    if (result) setStats(result);
    setFailed(!result);
  };
  useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const choose = async (limit: number) => {
    setSaving(limit);
    if (await call("set_free_resumes", { limit })) await load();
    setSaving(null);
  };

  if (!stats) {
    return failed
      ? <p className="py-6 text-center text-sm">Couldn't load this. <button type="button" onClick={load} className="font-semibold underline">Try again</button></p>
      : <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p>;
  }

  const numbers = [
    { label: "People who used a free resume", value: stats.used_free },
    { label: "People who wanted one more", value: stats.wanted_more },
    { label: "Of those, paid", value: stats.then_paid },
    { label: "₹49 resumes sold", value: stats.passes_sold },
    { label: "3-month packs sold", value: stats.packs_sold ?? 0 },
  ];

  return (
    <div className="space-y-6">
      <fieldset disabled={saving !== null}>
        <legend className="mb-2 text-sm font-medium">Free resumes for each person and device</legend>
        <div className="flex flex-wrap gap-2">
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <Button key={n} variant={stats.limit === n ? "default" : "outline"} aria-pressed={stats.limit === n} onClick={() => choose(n)} className="h-11 w-14">
              {saving === n ? <Loader2 className="h-4 w-4 animate-spin" /> : n}
            </Button>
          ))}
        </div>
        <p className="mt-2 text-sm text-muted-foreground">Changes the limit for everyone right away, and the wording on the website.</p>
      </fieldset>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {numbers.map((n) => (
          <div key={n.label} className="flex flex-col-reverse justify-end rounded-lg border border-border p-4">
            <dt className="text-sm text-muted-foreground">{n.label}</dt>
            <dd className="font-display text-3xl font-bold">{n.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
