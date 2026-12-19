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
