import Link from "next/link";
import { notFound } from "next/navigation";
import { AnswerViewer } from "@/components/AnswerViewer";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ContentBlock } from "@/components/ContentBlock";
import { DeleteButton } from "@/components/admin/DeleteButton";
import { isAdmin, type AssetKind } from "@/lib/admin";
import { loadQuestionImages } from "@/lib/questionImages";
import { createClient } from "@/lib/supabase/server";
import { pearsonBook, questionLabel, questionSource, type Question } from "@/lib/types";

const UUID = /^[0-9a-f-]{36}$/i;

export default async function QuestionPage({ params }: PageProps<"/question/[questionId]">) {
  const { questionId } = await params;
  if (!UUID.test(questionId)) notFound();

  const supabase = await createClient();
  // "topics!topic_id": questions reach topics both directly (main chapter) and
  // through question_topics, so name the direct link or the embed is ambiguous.
  const { data, error } = await supabase
    .from("questions")
    .select("*, topics!topic_id(id, code, name, sections(id, name))")
    .eq("id", questionId)
    .maybeSingle();
  if (error) throw new Error(`Could not load the question: ${error.message}`);
  if (!data) notFound();

  const q = data as Question & {
    topics: { id: number; code: string | null; name: string; sections: { id: number; name: string } | null } | null;
  };

  // Previous / next question in the same topic.
  const { data: siblings } = await supabase
    .from("questions")
    .select("id")
    .eq("topic_id", q.topic_id)
    .order("sort_order")
    .order("created_at");
  const ids = (siblings ?? []).map((s: { id: string }) => s.id);
  const index = ids.indexOf(q.id);
  const prevId = index > 0 ? ids[index - 1] : null;
  const nextId = index >= 0 && index < ids.length - 1 ? ids[index + 1] : null;

  const [imageMap, admin] = await Promise.all([loadQuestionImages(supabase, [q]), isAdmin(supabase)]);
  const images = imageMap.get(q.id)!;
  const imagesFor = (kind: AssetKind) => images[kind];

  const source = questionSource(q);
  const questionBlock = (
    <ContentBlock text={q.question_text} images={imagesFor("question")} alt="Question" />
  );

  const book = pearsonBook(q.topics?.code ?? null);

  return (
    <div>
      <Breadcrumbs
        items={[
          { href: "/", label: "Chapters" },
          ...(book ? [{ href: `/#${book.key.toLowerCase()}`, label: book.title }] : []),
          ...(q.topics ? [{ href: `/topic/${q.topics.id}`, label: q.topics.name }] : []),
          { label: questionLabel(q) },
        ]}
      />

      <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold sm:text-2xl">{questionLabel(q)}</h1>
            {q.title && source && <p className="mt-1 text-sm text-slate-500">{source}</p>}
            {admin && (
              <p className="mt-2 flex flex-wrap items-center gap-3 text-sm">
                <span className="rounded bg-gold-100 px-1.5 text-xs font-semibold text-gold-700">Admin</span>
                <Link href={`/admin/upload?id=${q.id}`} className="text-harrow-600 hover:underline">
                  Edit
                </Link>
                <DeleteButton
                  id={q.id}
                  code={q.public_code ?? q.id}
                  redirectTo={q.topics ? `/topic/${q.topics.id}` : "/admin"}
                />
              </p>
            )}
          </div>
          {q.marks ? (
            <span className="rounded-full bg-harrow-100 px-3 py-1 text-sm font-medium text-harrow-700">
              {q.marks} {q.marks === 1 ? "mark" : "marks"}
            </span>
          ) : null}
        </div>

        {questionBlock}
      </article>

      <AnswerViewer
        title={questionLabel(q)}
        question={questionBlock}
        markScheme={
          <ContentBlock
            text={q.mark_scheme_text}
            images={imagesFor("mark_scheme")}
            alt="Mark scheme"
            lazy
          />
        }
        solution={
          <ContentBlock
            text={q.solution_text}
            images={imagesFor("solution")}
            alt="Worked solution"
            lazy
          />
        }
      />

      <div className="mt-8 flex items-center justify-between gap-3">
        {prevId ? (
          <Link
            href={`/question/${prevId}`}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm hover:bg-slate-100"
          >
            ← Previous
          </Link>
        ) : (
          <span />
        )}
        {nextId ? (
          <Link
            href={`/question/${nextId}`}
            className="rounded-lg bg-harrow-600 px-4 py-2 text-sm font-medium text-white hover:bg-harrow-700"
          >
            Next question →
          </Link>
        ) : (
          <span />
        )}
      </div>
    </div>
  );
}
