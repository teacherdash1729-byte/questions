import Link from "next/link";
import { ChapterTools, type FilterBook } from "@/components/ChapterTools";
import { isAdmin } from "@/lib/admin";
import { isCovered } from "@/lib/chapterFilter";
import { questionChapterCodes, readChapterPrefs } from "@/lib/chapterPrefs";
import { createClient } from "@/lib/supabase/server";
import { chapterInfo, PEARSON_BOOKS, pearsonBook, type Section, type Topic } from "@/lib/types";

const YEARS = [
  { key: "all", label: "All chapters" },
  { key: "1", label: "Year 1 (AS)" },
  { key: "2", label: "Year 2" },
] as const;

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const year = sp.year === "1" || sp.year === "2" ? Number(sp.year) : null;

  const supabase = await createClient();
  const [prefs, admin] = await Promise.all([readChapterPrefs(supabase), isAdmin(supabase)]);
  const { chosen, covered } = prefs;

  const [sectionsRes, topicsRes, countsRes] = await Promise.all([
    supabase.from("sections").select("id, name, description, sort_order").order("sort_order"),
    supabase.from("topics").select("id, section_id, code, name, sort_order").order("sort_order"),
    supabase.from("topic_question_counts").select("topic_id, question_count"),
  ]);

  if (sectionsRes.error) {
    return <SetupProblem message={sectionsRes.error.message} />;
  }

  const sections = (sectionsRes.data ?? []) as Section[];
  const allTopics = ((topicsRes.data ?? []) as Topic[]).sort(
    (a, b) => chapterSortKey(a) - chapterSortKey(b) || a.sort_order - b.sort_order,
  );
  const topics = allTopics.filter(
    (t) =>
      (!year || chapterInfo(t.code)?.year === year) &&
      (!chosen || (t.code && chosen.has(t.code.toUpperCase()))),
  );
  const filterBooks: FilterBook[] = PEARSON_BOOKS.map((book) => ({
    key: book.key,
    title: book.title,
    chapters: allTopics
      .filter((t) => t.code && pearsonBook(t.code)?.key === book.key)
      .map((t) => ({
        code: t.code!.toUpperCase(),
        book: t.code!.toUpperCase().split("-")[0],
        chapter: chapterInfo(t.code)?.chapter ?? null,
        name: t.name,
      })),
  })).filter((b) => b.chapters.length > 0);
  const counts = new Map<number, number>(
    (countsRes.data ?? []).map((r: { topic_id: number; question_count: number }) => [
      r.topic_id,
      r.question_count,
    ]),
  );
  // With "only questions I have been taught", count only the questions whose
  // chapters are all covered.
  if (covered) {
    const tags = await questionChapterCodes(supabase, null);
    const idOf = new Map(allTopics.map((t) => [(t.code ?? "").toUpperCase(), t.id]));
    counts.clear();
    for (const codes of tags.values()) {
      if (!isCovered(codes, covered)) continue;
      for (const code of codes) {
        const id = idOf.get(code);
        if (id !== undefined) counts.set(id, (counts.get(id) ?? 0) + 1);
      }
    }
  }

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
        <div className="mt-4">
          <ChapterTools
            books={filterBooks}
            selected={chosen ? [...chosen] : null}
            order={prefs.order}
            dependency={prefs.dependency}
            canEditOrder={admin}
          />
        </div>
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          {YEARS.map((y) => {
            const active = (y.key === "all" && !year) || y.key === String(year);
            return (
              <Link
                key={y.key}
                href={y.key === "all" ? "/" : `/?year=${y.key}`}
                className={`rounded-full border px-3 py-1 ${active ? "border-harrow-600 bg-harrow-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"}`}
              >
                {y.label}
              </Link>
            );
          })}
        </div>
      </div>

      {topics.length === 0 && (
        <p className="rounded-lg bg-slate-100 p-4 text-slate-600">
          None of your chosen chapters are in this year. Open “Choose your chapters” above to change them.
        </p>
      )}

      {PEARSON_BOOKS.filter((b) => !year || b.year === year).map((book) => {
        const chapters = topics.filter((t) => pearsonBook(t.code)?.key === book.key);
        if (chapters.length === 0) return null;
        return (
          <section key={book.key} id={book.key.toLowerCase()}>
            <div className="mb-3 flex items-end gap-4 border-b-2 border-gold-300 pb-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- small static book cover */}
              <img
                src={`/books/${book.key.toLowerCase()}.webp`}
                alt={`${book.title} textbook cover`}
                width={320}
                height={435}
                className="h-24 w-auto shrink-0 rounded-sm shadow-md ring-1 ring-black/10 sm:h-32"
              />
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-xs font-semibold tracking-widest text-gold-700 uppercase">
                  {/* eslint-disable-next-line @next/next/no-img-element -- small static logo */}
                  <img src="/pearson-logo.png" alt="Pearson" width={400} height={120} className="h-4 w-auto" />
                  Edexcel
                </p>
                <h2 className="text-2xl font-semibold text-harrow-800">{book.title}</h2>
              </div>
            </div>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {chapters.map((topic) => {
                const n = counts.get(topic.id) ?? 0;
                const info = chapterInfo(topic.code);
                return (
                  <li key={topic.id}>
                    <Link
                      href={`/topic/${topic.id}`}
                      title={topic.code ?? undefined}
                      className="group flex h-full items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 shadow-sm transition hover:border-harrow-400 hover:bg-harrow-50 active:scale-[0.99]"
                    >
                      <span className="flex w-10 shrink-0 flex-col items-center rounded-md bg-harrow-700 py-1 text-white">
                        <span className="text-[0.6rem] leading-none tracking-wide uppercase opacity-80">Ch</span>
                        <span className="font-serif text-lg leading-tight font-semibold">{info?.chapter ?? "?"}</span>
                      </span>
                      <span className="min-w-0 flex-1 font-medium leading-snug">{topic.name}</span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${n ? "bg-harrow-100 text-harrow-700" : "bg-slate-100 text-slate-400"}`}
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
