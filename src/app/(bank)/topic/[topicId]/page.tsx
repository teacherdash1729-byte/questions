import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { AnswerViewer } from "@/components/AnswerViewer";
import { ContentBlock } from "@/components/ContentBlock";
import { createClient } from "@/lib/supabase/server";
import { isCovered } from "@/lib/chapterFilter";
import { questionChapterCodes, readChapterPrefs } from "@/lib/chapterPrefs";
import { loadQuestionImages } from "@/lib/questionImages";
import { chapterInfo, LEVELS, pearsonBook, QUESTION_SUMMARY_COLUMNS, questionLevel, shuffleWithinLevels, type Question } from "@/lib/types";

export default async function TopicPage({ params, searchParams }: PageProps<"/topic/[topicId]">) {
  const { topicId } = await params;
  const id = Number(topicId);
  if (!Number.isInteger(id)) notFound();
  const sp = await searchParams;
  const paperFilter = typeof sp.paper === "string" ? sp.paper : null;
  const levelFilter = LEVEL_KEYS.find((k) => k === sp.level) ?? null;
  /** Link to this page with one filter changed, keeping the other. */
  const href = (change: { paper?: string | null; level?: string | null }) => {
    const q = new URLSearchParams();
    const paper = "paper" in change ? change.paper : paperFilter;
    const level = "level" in change ? change.level : levelFilter;
    if (paper) q.set("paper", paper);
    if (level) q.set("level", level);
    const qs = q.toString();
    return `/topic/${id}${qs ? `?${qs}` : ""}`;
  };

  const supabase = await createClient();
  const { data: topic } = await supabase
    .from("topics")
    .select("id, code, name, sections(id, name)")
    .eq("id", id)
    .maybeSingle<{ id: number; code: string | null; name: string; sections: { id: number; name: string } | null }>();
  if (!topic) notFound();
  const book = pearsonBook(topic.code);
  const info = chapterInfo(topic.code);

  const { data } = await supabase
    .from("questions")
    // A question can sit in several chapters (question_topics).
    .select(
      `${QUESTION_SUMMARY_COLUMNS}, question_text, question_image, mark_scheme_text, mark_scheme_image, solution_text, solution_image, question_topics!inner(topic_id)`,
    )
    .eq("question_topics.topic_id", id)
    .order("sort_order")
    .order("created_at");
  // Easy, then medium, then hard (set difficulty, else from marks), each
  // level in a new random order on every visit.
  const everything = (data ?? []) as unknown as Question[];
  // Hide questions that also need chapters the student hasn't covered yet.
  const { covered } = await readChapterPrefs(supabase);
  const tags = covered ? await questionChapterCodes(supabase, everything.map((q) => q.id)) : null;
  const taught = tags ? everything.filter((q) => isCovered(tags.get(q.id) ?? [], covered)) : everything;
  const hidden = everything.length - taught.length;
  const all = shuffleWithinLevels(taught);
  const papers = [...new Set(all.map((q) => q.paper).filter((p): p is string => Boolean(p)))].sort();
  const inPaper = paperFilter ? all.filter((q) => q.paper === paperFilter) : all;
  const levelCount = (k: LevelKey) => inPaper.filter((q) => LEVEL_KEYS[questionLevel(q) - 1] === k).length;
  const questions = levelFilter
    ? inPaper.filter((q) => LEVEL_KEYS[questionLevel(q) - 1] === levelFilter)
    : inPaper;
  const images = await loadQuestionImages(supabase, questions);

  return (
    <div>
      <Breadcrumbs
        items={[
          { href: "/", label: "Chapters" },
          ...(book ? [{ href: `/#${book.key.toLowerCase()}`, label: book.title }] : []),
          { label: info ? `Chapter ${info.chapter}` : topic.name },
        ]}
      />
      {book && info && (
        <p className="flex flex-wrap items-center gap-1.5 text-xs font-semibold tracking-widest text-gold-700 uppercase">
          {/* eslint-disable-next-line @next/next/no-img-element -- small static logo */}
          <img src="/pearson-logo.png" alt="Pearson" width={400} height={120} className="h-4 w-auto" />
          Edexcel · {book.title} · Chapter {info.chapter}
        </p>
      )}
      <h1 className="text-3xl font-semibold text-harrow-800 sm:text-4xl">{topic.name}</h1>
      <p className="mt-1 mb-5 text-slate-600">
        {all.length} {all.length === 1 ? "question" : "questions"}
        {hidden > 0 && (
          <span className="block text-sm">
            {hidden} more {hidden === 1 ? "needs" : "need"} chapters you haven’t covered yet (see{" "}
            <Link href="/" className="underline hover:text-harrow-700">
              Choose your chapters
            </Link>
            ).
          </span>
        )}
      </p>

      {all.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2 text-sm">
          <FilterChip href={href({ level: null })} active={!levelFilter} label={`All (${inPaper.length})`} />
          {LEVEL_KEYS.map((k, i) => (
            <FilterChip
              key={k}
              href={href({ level: k })}
              active={levelFilter === k}
              label={`${LEVELS[(i + 1) as 1 | 2 | 3].label} (${levelCount(k)})`}
            />
          ))}
        </div>
      )}

      {papers.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2 text-sm">
          <FilterChip href={href({ paper: null })} active={!paperFilter} label="All papers" />
          {papers.map((p) => (
            <FilterChip key={p} href={href({ paper: p })} active={paperFilter === p} label={p} />
          ))}
        </div>
      )}

      {questions.length === 0 ? (
        <p className="rounded-lg bg-slate-100 p-4 text-slate-600">
          {all.length === 0 ? "No questions here yet." : "No questions match this filter."}
        </p>
      ) : (
        <div className="space-y-6">
          {questions.map((q, i) => {
            const img = images.get(q.id)!;
            const level = LEVELS[questionLevel(q)];
            const label = `Question ${i + 1} · ${level.label}`;
            return (
              <article
                key={q.id}
                id={`q-${q.id}`}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 font-semibold">
                    <span className="text-slate-400">{i + 1}.</span>
                    <Link
                      href={`/question/${q.id}`}
                      className={`rounded-full px-3 py-0.5 text-sm hover:underline ${level.className}`}
                    >
                      {level.label}
                    </Link>
                  </h2>
                  {q.marks ? (
                    <span className="rounded-full bg-harrow-100 px-2.5 py-0.5 text-sm font-medium text-harrow-700">
                      {q.marks} {q.marks === 1 ? "mark" : "marks"}
                    </span>
                  ) : null}
                </div>
                <ContentBlock text={q.question_text} images={img.question} alt={label} lazy={i > 1} />
                <AnswerViewer
                  title={label}
                  question={<ContentBlock text={q.question_text} images={img.question} alt="Question" lazy />}
                  markScheme={
                    <ContentBlock text={q.mark_scheme_text} images={img.mark_scheme} alt="Mark scheme" lazy />
                  }
                  solution={<ContentBlock text={q.solution_text} images={img.solution} alt="Worked solution" lazy />}
                />
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

const LEVEL_KEYS = ["easy", "medium", "hard"] as const;
type LevelKey = (typeof LEVEL_KEYS)[number];

function FilterChip({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      className={`rounded-full border px-3 py-1 ${active ? "border-harrow-600 bg-harrow-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"}`}
    >
      {label}
    </Link>
  );
}
