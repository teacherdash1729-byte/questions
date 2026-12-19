import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

type PaperRow = { series: string; paper: string | null; question_count: number };

export default async function PapersPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("paper_question_counts")
    .select("series, paper, question_count");
  const rows = ((data ?? []) as PaperRow[]).sort(
    (a, b) => seriesKey(b.series) - seriesKey(a.series) || (a.paper ?? "").localeCompare(b.paper ?? ""),
  );

  const bySeries = new Map<string, PaperRow[]>();
  for (const r of rows) {
    bySeries.set(r.series, [...(bySeries.get(r.series) ?? []), r]);
  }

  return (
    <div>
      <h1 className="text-2xl font-bold sm:text-3xl">Past papers</h1>
      <p className="mt-1 mb-6 text-slate-600">Browse questions by exam series and paper.</p>

      {bySeries.size === 0 && (
        <p className="rounded-lg bg-slate-100 p-4 text-slate-600">No papers added yet.</p>
      )}

      <div className="space-y-6">
        {[...bySeries.entries()].map(([series, papers]) => (
          <section key={series}>
            <h2 className="mb-2 text-lg font-semibold">{series}</h2>
            <ul className="grid gap-3 sm:grid-cols-3">
              {papers.map((p) => {
                const qs = new URLSearchParams({ series, ...(p.paper ? { paper: p.paper } : {}) });
                return (
                  <li key={`${series}-${p.paper}`}>
                    <Link
                      href={`/papers/questions?${qs}`}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm hover:border-indigo-300"
                    >
                      <span className="font-medium">{p.paper ?? "Other"}</span>
                      <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs text-indigo-700">
                        {p.question_count}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

/** "June 2022" -> 202206, so newer series sort first. */
function seriesKey(series: string) {
  const year = Number(series.match(/\d{4}/)?.[0] ?? 0);
  const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const m = months.findIndex((mo) => series.toLowerCase().includes(mo));
  return year * 100 + (m + 1);
}
