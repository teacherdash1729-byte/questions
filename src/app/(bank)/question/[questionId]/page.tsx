import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ContentBlock, type ContentImage } from "@/components/ContentBlock";
import type { AssetKind, QuestionAsset } from "@/lib/admin";
import { signImagePaths } from "@/lib/images";
import { createClient } from "@/lib/supabase/server";
import { questionLabel, questionSource, type Question } from "@/lib/types";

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

  const { data: assetRows } = await supabase
    .from("question_assets")
    .select("kind, page, storage_path, width, height")
    .eq("question_id", q.id)
    .order("page");
  const assets = (assetRows ?? []) as Pick<QuestionAsset, "kind" | "page" | "storage_path" | "width" | "height">[];

  const signed = await signImagePaths(supabase, [
    q.question_image,
    q.mark_scheme_image,
    q.solution_image,
    ...assets.map((a) => a.storage_path),
  ]);
  /** Page images for one part: uploaded pages, plus the older single-image column. */
  const imagesFor = (kind: AssetKind, legacy: string | null): ContentImage[] => [
    ...assets
      .filter((a) => a.kind === kind && signed[a.storage_path])
      .map((a) => ({ url: signed[a.storage_path], width: a.width, height: a.height })),
    ...(legacy && signed[legacy] ? [{ url: signed[legacy] }] : []),
  ];

  const source = questionSource(q);

  return (
    <div>
      <Breadcrumbs
        items={[
          { href: "/", label: "Topics" },
          ...(q.topics?.sections
            ? [{ href: `/section/${q.topics.sections.id}`, label: q.topics.sections.name }]
            : []),
          ...(q.topics ? [{ href: `/topic/${q.topics.id}`, label: q.topics.code ? `${q.topics.code} ${q.topics.name}` : q.topics.name }] : []),
          { label: questionLabel(q) },
        ]}
      />

      <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold sm:text-2xl">{questionLabel(q)}</h1>
            {q.title && source && <p className="mt-1 text-sm text-slate-500">{source}</p>}
          </div>
          {q.marks ? (
            <span className="rounded-full bg-indigo-100 px-3 py-1 text-sm font-medium text-indigo-700">
              {q.marks} {q.marks === 1 ? "mark" : "marks"}
            </span>
          ) : null}
        </div>

        <ContentBlock text={q.question_text} images={imagesFor("question", q.question_image)} alt="Question" />
      </article>

      <div className="mt-5 space-y-4">
        <Reveal title="Mark scheme" tone="amber">
          <ContentBlock
            text={q.mark_scheme_text}
            images={imagesFor("mark_scheme", q.mark_scheme_image)}
            alt="Mark scheme"
            lazy
          />
        </Reveal>
        <Reveal title="Worked solution" tone="emerald">
          <ContentBlock
            text={q.solution_text}
            images={imagesFor("solution", q.solution_image)}
            alt="Worked solution"
            lazy
          />
        </Reveal>
      </div>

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
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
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

const TONES = {
  amber: "border-amber-200 bg-amber-50 [&>summary]:text-amber-900",
  emerald: "border-emerald-200 bg-emerald-50 [&>summary]:text-emerald-900",
};

function Reveal({
  title,
  tone,
  children,
}: {
  title: string;
  tone: keyof typeof TONES;
  children: React.ReactNode;
}) {
  return (
    <details className={`reveal overflow-hidden rounded-2xl border ${TONES[tone]}`}>
      <summary className="flex items-center gap-2 px-5 py-4 font-semibold sm:px-8">
        <span className="chevron inline-block">▸</span>
        Show {title.toLowerCase()}
      </summary>
      <div className="border-t border-black/5 bg-white px-5 py-5 sm:px-8">{children}</div>
    </details>
  );
}
