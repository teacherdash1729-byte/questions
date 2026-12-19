import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { QuestionList } from "@/components/QuestionList";
import { createClient } from "@/lib/supabase/server";
import { QUESTION_SUMMARY_COLUMNS, type QuestionSummary, type Topic } from "@/lib/types";

export default async function SectionPage({ params }: PageProps<"/section/[sectionId]">) {
  const { sectionId } = await params;
  const id = Number(sectionId);
  if (!Number.isInteger(id)) notFound();

  const supabase = await createClient();
  const { data: section } = await supabase
    .from("sections")
    .select("id, name")
    .eq("id", id)
    .maybeSingle();
  if (!section) notFound();

  const { data: topicRows } = await supabase
    .from("topics")
    .select("id, section_id, code, name, sort_order")
    .eq("section_id", id)
    .order("sort_order");
  const topics = (topicRows ?? []) as Topic[];

  const { data: questionRows } = await supabase
    .from("questions")
    .select(`${QUESTION_SUMMARY_COLUMNS}, question_topics!inner(topic_id)`)
    .in(
      "question_topics.topic_id",
      topics.map((t) => t.id),
    )
    .order("sort_order")
    .order("created_at");
  const questions = (questionRows ?? []) as unknown as (QuestionSummary & {
    question_topics: { topic_id: number }[];
  })[];

  return (
    <div>
      <Breadcrumbs items={[{ href: "/", label: "Chapters" }, { label: section.name }]} />
      <h1 className="mb-6 text-2xl font-bold sm:text-3xl">{section.name}</h1>
      <div className="space-y-8">
        {topics.map((topic) => (
          <section key={topic.id}>
            <h2 className="mb-3 text-lg font-semibold">
              {topic.code && (
                <span className="mr-2 font-mono text-sm text-slate-500">{topic.code}</span>
              )}
              {topic.name}
            </h2>
            <QuestionList questions={questions.filter((q) => q.question_topics.some((t) => t.topic_id === topic.id))} />
          </section>
        ))}
      </div>
    </div>
  );
}
