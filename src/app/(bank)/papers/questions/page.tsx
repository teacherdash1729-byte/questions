import { Breadcrumbs } from "@/components/Breadcrumbs";
import { QuestionList } from "@/components/QuestionList";
import { createClient } from "@/lib/supabase/server";
import { QUESTION_SUMMARY_COLUMNS, type QuestionSummary } from "@/lib/types";

export default async function PaperQuestionsPage({ searchParams }: PageProps<"/papers/questions">) {
  const sp = await searchParams;
  const series = typeof sp.series === "string" ? sp.series : "";
  const paper = typeof sp.paper === "string" ? sp.paper : null;

  const supabase = await createClient();
  let query = supabase.from("questions").select(QUESTION_SUMMARY_COLUMNS).eq("series", series);
  query = paper ? query.eq("paper", paper) : query.is("paper", null);
  const { data } = await query;
  const questions = ((data ?? []) as QuestionSummary[]).sort(
    (a, b) =>
      (parseFloat(a.question_number ?? "") || 0) - (parseFloat(b.question_number ?? "") || 0),
  );

  const { data: topics } = await supabase.from("topics").select("id, code, name");
  const topicNames = Object.fromEntries(
    (topics ?? []).map((t: { id: number; code: string | null; name: string }) => [
      t.id,
      t.code ? `${t.code} ${t.name}` : t.name,
    ]),
  );

  const heading = [series, paper].filter(Boolean).join(" · ");

  return (
    <div>
      <Breadcrumbs items={[{ href: "/papers", label: "Papers" }, { label: heading }]} />
      <h1 className="mb-6 text-2xl font-bold sm:text-3xl">{heading}</h1>
      <QuestionList questions={questions} showTopic={topicNames} />
    </div>
  );
}
