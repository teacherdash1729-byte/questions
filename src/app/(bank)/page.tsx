import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import type { Section, Topic } from "@/lib/types";

export default async function HomePage() {
  const supabase = await createClient();
  const [sectionsRes, topicsRes, countsRes] = await Promise.all([
    supabase.from("sections").select("id, name, description, sort_order").order("sort_order"),
    supabase.from("topics").select("id, section_id, name, sort_order").order("sort_order"),
    supabase.from("topic_question_counts").select("topic_id, question_count"),
  ]);

  if (sectionsRes.error) {
    return <SetupProblem message={sectionsRes.error.message} />;
  }

  const sections = (sectionsRes.data ?? []) as Section[];
  const topics = (topicsRes.data ?? []) as Topic[];
  const counts = new Map<number, number>(
    (countsRes.data ?? []).map((r: { topic_id: number; question_count: number }) => [
      r.topic_id,
      r.question_count,
    ]),
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">Choose a topic</h1>
        <p className="mt-1 text-slate-600">
          Pick a topic, try a question, then check the mark scheme and worked solution.
        </p>
      </div>

      {sections.map((section) => {
        const sectionTopics = topics.filter((t) => t.section_id === section.id);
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
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {sectionTopics.map((topic) => {
                const n = counts.get(topic.id) ?? 0;
                return (
                  <li key={topic.id}>
                    <Link
                      href={`/topic/${topic.id}`}
                      className="flex h-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm transition hover:border-indigo-300 hover:shadow"
                    >
                      <span className="font-medium">{topic.name}</span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${n ? "bg-indigo-100 text-indigo-700" : "bg-slate-100 text-slate-400"}`}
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

function SetupProblem({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 text-amber-900">
      <h1 className="font-semibold">The question bank could not load</h1>
      <p className="mt-2 text-sm">
        Check that the SQL in <code>supabase/schema.sql</code> has been run in Supabase.
      </p>
      <p className="mt-2 text-xs opacity-75">{message}</p>
    </div>
  );
}
