import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { chapterInfo, type Section, type Topic } from "@/lib/types";

const YEARS = [
  { key: "all", label: "All chapters" },
  { key: "1", label: "Year 1 (AS)" },
  { key: "2", label: "Year 2" },
] as const;

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const year = sp.year === "1" || sp.year === "2" ? Number(sp.year) : null;

  const supabase = await createClient();
  const [sectionsRes, topicsRes, countsRes] = await Promise.all([
    supabase.from("sections").select("id, name, description, sort_order").order("sort_order"),
    supabase.from("topics").select("id, section_id, code, name, sort_order").order("sort_order"),
    supabase.from("topic_question_counts").select("topic_id, question_count"),
  ]);

  if (sectionsRes.error) {
    return <SetupProblem message={sectionsRes.error.message} />;
  }

  const sections = (sectionsRes.data ?? []) as Section[];
  const topics = ((topicsRes.data ?? []) as Topic[]).filter(
    (t) => !year || chapterInfo(t.code)?.year === year,
  );
  const counts = new Map<number, number>(
    (countsRes.data ?? []).map((r: { topic_id: number; question_count: number }) => [
      r.topic_id,
      r.question_count,
    ]),
  );

  if (sections.length === 0) {
    return (
      <SetupProblem message="No topics are visible to your account. Either the chapters have not been added yet (run supabase/2026-12-19-chapters.sql), or your email is not allowed by the database (check allowed_emails)." />
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">Choose a chapter</h1>
        <p className="mt-1 text-slate-600">
          Pick a chapter, try a question, then check the mark scheme and worked solution.
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          {YEARS.map((y) => {
            const active = (y.key === "all" && !year) || y.key === String(year);
            return (
              <Link
                key={y.key}
                href={y.key === "all" ? "/" : `/?year=${y.key}`}
                className={`rounded-full border px-3 py-1 ${active ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"}`}
              >
                {y.label}
              </Link>
            );
          })}
        </div>
      </div>

      {sections.map((section) => {
        const chapters = topics
          .filter((t) => t.section_id === section.id)
          .sort((a, b) => chapterSortKey(a) - chapterSortKey(b) || a.sort_order - b.sort_order);
        if (chapters.length === 0) return null;
        return (
          <section key={section.id}>
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h2 className="text-xl font-semibold">
                <Link href={`/section/${section.id}`} className="hover:text-indigo-600">
                  {section.name}
                </Link>
              </h2>
              {section.description && (
                <span className="text-sm text-slate-500">{section.description}</span>
              )}
            </div>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {chapters.map((topic) => {
                const n = counts.get(topic.id) ?? 0;
                const info = chapterInfo(topic.code);
                return (
                  <li key={topic.id}>
                    <Link
                      href={`/topic/${topic.id}`}
                      className="group flex h-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 shadow-sm transition hover:border-indigo-400 hover:bg-indigo-50 active:scale-[0.99]"
                    >
                      {topic.code && (
                        <span
                          className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-600 group-hover:bg-indigo-100 group-hover:text-indigo-700"
                          title={info ? `${info.book} Year ${info.year}, Chapter ${info.chapter}` : undefined}
                        >
                          {topic.code}
                        </span>
                      )}
                      <span className="min-w-0 flex-1 font-medium leading-snug">{topic.name}</span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${n ? "bg-indigo-100 text-indigo-700" : "bg-slate-100 text-slate-400"}`}
                        title={`${n} ${n === 1 ? "question" : "questions"}`}
                      >
                        {n}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/** Year 1 chapters first, then Year 2, each in chapter order. */
function chapterSortKey(t: Topic) {
  const info = chapterInfo(t.code);
  return info ? info.year * 100 + info.chapter : 10_000;
}

function SetupProblem({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 text-amber-900">
      <h1 className="font-semibold">The question bank could not load</h1>
      <p className="mt-2 text-sm">{message}</p>
    </div>
  );
}
