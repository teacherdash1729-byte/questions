export type Section = {
  id: number;
  name: string;
  description: string | null;
  sort_order: number;
};

export type Topic = {
  id: number;
  section_id: number;
  code: string | null;
  name: string;
  sort_order: number;
};

/** The four Pearson Edexcel A level Mathematics textbooks, in order. */
export const PEARSON_BOOKS = [
  { key: "P1", title: "Pure Mathematics Year 1/AS", year: 1 },
  { key: "P2", title: "Pure Mathematics Year 2", year: 2 },
  { key: "SM1", title: "Statistics and Mechanics Year 1/AS", year: 1 },
  { key: "SM2", title: "Statistics and Mechanics Year 2", year: 2 },
] as const;

/** Which Pearson book a chapter code belongs to: P1, P2, SM1 or SM2. */
export function pearsonBook(code: string | null) {
  const info = chapterInfo(code);
  if (!info) return null;
  const key = info.book === "Pure" ? `P${info.year}` : `SM${info.year}`;
  return PEARSON_BOOKS.find((b) => b.key === key) ?? null;
}

/** "P1-CH2" -> "Pure Year 1 · Chapter 2" style parts. */
export function chapterInfo(code: string | null) {
  const m = code?.match(/^([PSM])([12])-CH(\d+)$/i);
  if (!m) return null;
  const book = { P: "Pure", S: "Statistics", M: "Mechanics" }[m[1].toUpperCase() as "P" | "S" | "M"];
  return { book, year: Number(m[2]), chapter: Number(m[3]) };
}

export type QuestionSummary = {
  id: string;
  topic_id: number;
  public_code: string | null;
  title: string | null;
  series: string | null;
  paper: string | null;
  question_number: string | null;
  marks: number | null;
  difficulty: number | null;
  sort_order: number;
};

export type Question = QuestionSummary & {
  question_text: string | null;
  question_image: string | null;
  mark_scheme_text: string | null;
  mark_scheme_image: string | null;
  solution_text: string | null;
  solution_image: string | null;
};

export const QUESTION_SUMMARY_COLUMNS =
  "id, topic_id, public_code, title, series, paper, question_number, marks, difficulty, sort_order";

/** e.g. "June 2022 · Paper 1 · Q5" */
export function questionSource(q: Pick<QuestionSummary, "series" | "paper" | "question_number">) {
  return [q.series, q.paper, q.question_number ? `Q${q.question_number}` : null]
    .filter(Boolean)
    .join(" · ");
}

export function questionLabel(q: QuestionSummary) {
  return q.title || q.public_code || questionSource(q) || "Question";
}

export const LEVELS = {
  1: { label: "Easy", className: "bg-emerald-100 text-emerald-800" },
  2: { label: "Medium", className: "bg-amber-100 text-amber-800" },
  3: { label: "Hard", className: "bg-rose-100 text-rose-800" },
} as const;

/**
 * 1 Easy, 2 Medium, 3 Hard. Uses the difficulty set on the question; if none,
 * goes by marks: up to 4 Easy, 5 to 8 Medium, 9 or more Hard.
 */
export function questionLevel(q: Pick<QuestionSummary, "difficulty" | "marks">): 1 | 2 | 3 {
  if (q.difficulty === 1 || q.difficulty === 2 || q.difficulty === 3) return q.difficulty;
  if (q.marks == null) return 2;
  return q.marks <= 4 ? 1 : q.marks <= 8 ? 2 : 3;
}

/**
 * Easy questions first, then medium, then hard, in a fresh random order
 * within each level every time.
 */
export function shuffleWithinLevels<T extends Pick<QuestionSummary, "difficulty" | "marks">>(questions: T[]): T[] {
  return questions
    .map((q) => ({ q, level: questionLevel(q), r: Math.random() }))
    .sort((a, b) => a.level - b.level || a.r - b.r)
    .map((x) => x.q);
}
