import Link from "next/link";
import { questionLabel, questionSource, type QuestionSummary } from "@/lib/types";

const DIFFICULTY = ["", "Foundation", "Standard", "Challenge"];

export function QuestionList({
  questions,
  showTopic,
}: {
  questions: QuestionSummary[];
  showTopic?: Record<number, string>;
}) {
  if (questions.length === 0) {
    return <p className="rounded-lg bg-slate-100 p-4 text-slate-600">No questions here yet.</p>;
  }
  return (
    <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
      {questions.map((q) => {
        const source = questionSource(q);
        return (
          <li key={q.id}>
            <Link
              href={`/question/${q.id}`}
              className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-indigo-50"
            >
              <span className="min-w-0">
                <span className="block font-medium text-slate-900">{questionLabel(q)}</span>
                <span className="block text-sm text-slate-500">
                  {[q.title ? source : null, showTopic?.[q.topic_id]].filter(Boolean).join(" · ")}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-2 text-xs">
                {q.difficulty ? (
                  <span className="hidden rounded-full bg-slate-100 px-2 py-0.5 text-slate-600 sm:inline">
                    {DIFFICULTY[q.difficulty]}
                  </span>
                ) : null}
                {q.marks ? (
                  <span className="rounded-full bg-indigo-100 px-2 py-0.5 font-medium text-indigo-700">
                    {q.marks} {q.marks === 1 ? "mark" : "marks"}
                  </span>
                ) : null}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
