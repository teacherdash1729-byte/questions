import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CodeSearch } from "@/components/CodeSearch";
import { isCovered } from "@/lib/chapterFilter";
import { questionChapterCodes, readChapterPrefs } from "@/lib/chapterPrefs";
import { createClient } from "@/lib/supabase/server";
import { shuffleWithinLevels } from "@/lib/types";

export const metadata: Metadata = { title: "Papers" };

const SIZES = [5, 10, 15, 20] as const;

type PoolQuestion = { id: string; public_code: string | null; marks: number | null; difficulty: number | null };

/**
 * Papers hub: a random practice paper from the student's chosen chapters,
 * a paper built from codes, and find-by-code. ?make=10 builds a random paper
 * and sends the student to /create-paper with those codes.
 */
export default async function PapersPage({ searchParams }: PageProps<"/papers">) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { chosen, covered } = await readChapterPrefs(supabase);

  const { data: topicRows } = await supabase.from("topics").select("id, code");
  const topicIds = ((topicRows ?? []) as { id: number; code: string | null }[])
    .filter((t) => !chosen || (t.code && chosen.has(t.code.toUpperCase())))
    .map((t) => t.id);

  const make = SIZES.find((n) => String(n) === sp.make);
  let notEnough = false;
  if (make) {
    let pool = await questionsIn(supabase, chosen ? topicIds : null);
    if (covered) {
      // Only questions whose chapters have all been taught.
      const tags = await questionChapterCodes(supabase, null);
      pool = pool.filter((q) => isCovered(tags.get(q.id) ?? [], covered));
    }
    if (pool.length === 0) {
      notEnough = true;
    } else {
      const picked = shuffle(pool).slice(0, make);
      const codes = shuffleWithinLevels(picked).map((q) => q.public_code);
      const title = chosen ? "Practice paper (your chapters)" : "Practice paper";
      redirect(`/create-paper?${new URLSearchParams({ codes: codes.join(","), title })}`);
    }
  }

  return (
    <div>
      <h1 className="text-3xl font-semibold text-harrow-800 sm:text-4xl">Papers</h1>
      <p className="mt-1 mb-6 text-slate-600">
        Make a practice paper in one click, build your own from question codes, or look up a single question.
      </p>

      <section className="relative overflow-hidden rounded-2xl bg-harrow-700 p-5 text-white shadow-md sm:p-7">
        <div className="absolute inset-x-0 top-0 h-1 bg-gold-500" aria-hidden />
        <p className="text-xs font-semibold tracking-widest text-gold-300 uppercase">Quick practice</p>
        <h2 className="mt-1 font-serif text-2xl font-semibold">🎲 Random practice paper</h2>
        <p className="mt-2 max-w-xl text-harrow-100">
          Questions picked at random from{" "}
          {chosen ? (
            <>
              your <strong className="text-white">{topicIds.length} chosen chapters</strong>
            </>
          ) : (
            <>every chapter</>
          )}
          {covered && ", using only chapters you have covered"}, easy first, then medium, then hard. You get the mark scheme and worked solutions too.
        </p>
        <form action="/papers" method="get" className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-sm text-harrow-100">How many questions?</span>
          {SIZES.map((n) => (
            <button
              key={n}
              type="submit"
              name="make"
              value={n}
              className="rounded-lg border-2 border-gold-500 bg-white px-4 py-1.5 font-semibold text-harrow-800 hover:bg-gold-100"
            >
              {n}
            </button>
          ))}
        </form>
        {notEnough && (
          <p role="alert" className="mt-3 rounded-lg bg-white/10 p-2 text-sm">
            No questions match your chosen chapters yet. Choose more chapters, or change your syllabus order, on the home page.
          </p>
        )}
        <p className="mt-3 text-sm text-harrow-200">
          <Link href="/" className="underline hover:text-white">
            Change your chapters
          </Link>{" "}
          with “Choose your chapters” on the home page.
        </p>
      </section>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-serif text-xl font-semibold text-harrow-800">📝 Create a question paper</h2>
          <p className="mt-1 flex-1 text-sm text-slate-600">
            Choose exactly which questions go in, by their codes, in your own order. Download the paper, mark
            scheme and worked solutions as PDFs.
          </p>
          <Link
            href="/create-paper"
            className="mt-4 inline-flex items-center justify-center gap-2 self-start rounded-lg border-2 border-gold-500 bg-white px-4 py-2 text-sm font-semibold text-harrow-800 shadow-sm hover:bg-gold-100"
          >
            Create a question paper
          </Link>
        </section>

        <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-serif text-xl font-semibold text-harrow-800">🔍 Find a question</h2>
          <p className="mt-1 flex-1 text-sm text-slate-600">
            Got a question code from your teacher? Type it here to go straight to that question.
          </p>
          <div className="mt-4">
            <CodeSearch />
          </div>
        </section>
      </div>
    </div>
  );
}

/** Questions with a public code in these chapters (null = all), paged past the 1000-row cap. */
async function questionsIn(
  supabase: Awaited<ReturnType<typeof createClient>>,
  topicIds: number[] | null,
): Promise<(PoolQuestion & { public_code: string })[]> {
  if (topicIds && topicIds.length === 0) return [];
  const byId = new Map<string, PoolQuestion & { public_code: string }>();
  for (let from = 0; ; from += 1000) {
    let query = supabase
      .from("questions")
      .select(topicIds ? "id, public_code, marks, difficulty, question_topics!inner(topic_id)" : "id, public_code, marks, difficulty")
      .not("public_code", "is", null)
      .order("id")
      .range(from, from + 999);
    if (topicIds) query = query.in("question_topics.topic_id", topicIds);
    const { data, error } = await query;
    if (error) throw new Error(`Could not load questions: ${error.message}`);
    const rows = (data ?? []) as unknown as PoolQuestion[];
    for (const q of rows) if (q.public_code) byId.set(q.id, q as PoolQuestion & { public_code: string });
    if (rows.length < 1000) break;
  }
  return [...byId.values()];
}

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
