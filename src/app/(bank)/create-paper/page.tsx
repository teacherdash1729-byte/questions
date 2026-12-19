import type { Metadata } from "next";
import Link from "next/link";
import { AnswerViewer } from "@/components/AnswerViewer";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ContentBlock } from "@/components/ContentBlock";
import { PaperDownloads, type PaperQuestion } from "@/components/PaperDownloads";
import { publicCodesFrom } from "@/lib/codes";
import { loadQuestionImages } from "@/lib/questionImages";
import { createClient } from "@/lib/supabase/server";
import { QUESTION_SUMMARY_COLUMNS, type Question } from "@/lib/types";

export const metadata: Metadata = { title: "Create a question paper" };

const MAX_QUESTIONS = 40;

/**
 * Build a paper from question codes. The form uses GET, so a paper is just a
 * link (/create-paper?codes=JDA-55T,T9U-UTK) that can be shared with a class.
 */
export default async function PaperPage({ searchParams }: PageProps<"/create-paper">) {
  const sp = await searchParams;
  const typed = typeof sp.codes === "string" ? sp.codes : "";
  const title = (typeof sp.title === "string" ? sp.title.trim() : "").slice(0, 120);
  const parsed = publicCodesFrom(typed);
  const tooMany = parsed.codes.length > MAX_QUESTIONS;
  const codes = parsed.codes.slice(0, MAX_QUESTIONS);

  let questions: (Question & { public_code: string })[] = [];
  let missing: string[] = [];
  let paperQuestions: PaperQuestion[] = [];
  if (codes.length > 0) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("questions")
      .select(
        `${QUESTION_SUMMARY_COLUMNS}, question_text, question_image, mark_scheme_text, mark_scheme_image, solution_text, solution_image`,
      )
      .in("public_code", codes);
    if (error) throw new Error(`Could not load the questions: ${error.message}`);
    const byCode = new Map(((data ?? []) as Question[]).map((q) => [q.public_code?.toUpperCase(), q]));
    // Keep the order the codes were typed in.
    questions = codes.flatMap((c) => {
      const q = byCode.get(c);
      return q ? [{ ...q, public_code: c }] : [];
    });
    missing = codes.filter((c) => !byCode.has(c));
    const images = await loadQuestionImages(supabase, questions);
    paperQuestions = questions.map((q, i) => {
      const img = images.get(q.id)!;
      return {
        number: i + 1,
        code: q.public_code,
        marks: q.marks,
        hasText: { question: Boolean(q.question_text), mark_scheme: Boolean(q.mark_scheme_text), solution: Boolean(q.solution_text) },
        images: img,
      };
    });
  }
  const totalMarks = questions.reduce((sum, q) => sum + (q.marks ?? 0), 0);

  return (
    <div>
      <Breadcrumbs items={[{ href: "/", label: "Chapters" }, { label: "Create a question paper" }]} />
      <h1 className="text-3xl font-semibold text-harrow-800 sm:text-4xl">Create a question paper</h1>
      <p className="mt-1 mb-5 text-slate-600">
        Type the codes of the questions you want, in order. They will be numbered from 1 on one page, ready to
        download as PDFs.
      </p>

      <form action="/create-paper" method="get" className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div>
          <label htmlFor="codes" className="block text-sm font-medium text-slate-700">
            Question codes
          </label>
          <textarea
            id="codes"
            name="codes"
            rows={3}
            required
            defaultValue={codes.length ? codes.join(", ") : typed}
            placeholder="e.g. JDA-55T, T9U-UTK, PWC-5NS"
            spellCheck={false}
            autoCapitalize="characters"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase placeholder:font-sans placeholder:normal-case focus:border-harrow-500 focus:ring-2 focus:ring-harrow-200 focus:outline-none"
          />
          <p className="mt-1 text-xs text-slate-500">Separate codes with commas, spaces or new lines. Up to {MAX_QUESTIONS} questions.</p>
        </div>
        <div>
          <label htmlFor="title" className="block text-sm font-medium text-slate-700">
            Paper title <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <input
            id="title"
            name="title"
            defaultValue={title}
            maxLength={120}
            placeholder="e.g. Differentiation practice"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-harrow-500 focus:ring-2 focus:ring-harrow-200 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="rounded-lg bg-harrow-700 px-5 py-2 font-medium text-white hover:bg-harrow-800">
            OK
          </button>
          {typed && (
            <Link href="/create-paper" className="text-sm text-slate-600 underline hover:text-harrow-700">
              Start again
            </Link>
          )}
        </div>
      </form>

      {(missing.length > 0 || parsed.invalid.length > 0 || tooMany) && (
        <div role="alert" className="mt-4 space-y-1 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          {missing.length > 0 && <p>No question found for: {missing.join(", ")}.</p>}
          {parsed.invalid.length > 0 && <p>Not question codes, so left out: {parsed.invalid.join(", ")}.</p>}
          {tooMany && <p>Only the first {MAX_QUESTIONS} codes are used.</p>}
        </div>
      )}

      {questions.length > 0 && (
        <>
          <div className="mt-8 mb-4 border-b-2 border-gold-300 pb-2">
            <h2 className="text-2xl font-semibold text-harrow-800">{title || "Question paper"}</h2>
            <p className="text-sm text-slate-600">
              {questions.length} {questions.length === 1 ? "question" : "questions"}
              {totalMarks > 0 && ` · ${totalMarks} marks`}
            </p>
          </div>

          <PaperDownloads title={title || "Question paper"} questions={paperQuestions} />

          <div className="mt-6 space-y-6">
            {questions.map((q, i) => {
              const img = paperQuestions[i].images;
              const label = `Question ${i + 1}`;
              return (
                <article key={q.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-baseline gap-2 font-serif text-xl font-semibold text-harrow-800">
                      {label}
                      <Link href={`/question/${q.id}`} className="font-mono text-xs font-normal text-slate-400 hover:underline">
                        {q.public_code}
                      </Link>
                    </h3>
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
                    markScheme={<ContentBlock text={q.mark_scheme_text} images={img.mark_scheme} alt="Mark scheme" lazy />}
                    solution={<ContentBlock text={q.solution_text} images={img.solution} alt="Worked solution" lazy />}
                  />
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
