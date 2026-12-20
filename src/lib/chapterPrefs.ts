import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import {
  CHAPTER_COOKIE,
  coveredChapters,
  DEPENDENCY_COOKIE,
  ORDER_SETTING,
  parseChapterCookie,
  syllabusOrder,
} from "./chapterFilter";

export type ChapterPrefs = {
  /** Chosen chapter codes, or null for every chapter. */
  chosen: Set<string> | null;
  order: string[];
  dependency: boolean;
  /** Chapters a question may use, or null when nothing restricts it. */
  covered: Set<string> | null;
};

/** The site-wide syllabus order an admin saved, or null if none yet. */
export async function savedSyllabusOrder(supabase: SupabaseClient): Promise<string[] | null> {
  const { data } = await supabase.from("site_settings").select("value").eq("key", ORDER_SETTING).maybeSingle();
  return Array.isArray(data?.value) ? (data.value as string[]) : null;
}

/** Reads the student's chapter cookies and the site's syllabus order (server only). */
export async function readChapterPrefs(supabase: SupabaseClient, allCodes?: string[]): Promise<ChapterPrefs> {
  const jar = await cookies();
  const chosen = parseChapterCookie(jar.get(CHAPTER_COOKIE)?.value);
  const order = syllabusOrder(await savedSyllabusOrder(supabase), allCodes);
  const dependency = jar.get(DEPENDENCY_COOKIE)?.value !== "0";
  const covered = chosen && dependency ? coveredChapters(chosen, order) : null;
  return { chosen, order, dependency, covered };
}

/** Every chapter code each question is tagged with, by question id. */
export async function questionChapterCodes(
  supabase: SupabaseClient,
  questionIds: string[] | null,
): Promise<Map<string, string[]>> {
  const { data: topics } = await supabase.from("topics").select("id, code");
  const codeOf = new Map(
    ((topics ?? []) as { id: number; code: string | null }[]).map((t) => [t.id, (t.code ?? "").toUpperCase()]),
  );
  const out = new Map<string, string[]>();
  const add = (rows: { question_id: string; topic_id: number }[]) => {
    for (const r of rows) {
      const code = codeOf.get(r.topic_id);
      if (code) out.set(r.question_id, [...(out.get(r.question_id) ?? []), code]);
    }
  };
  if (questionIds) {
    for (let i = 0; i < questionIds.length; i += 150) {
      const { data, error } = await supabase
        .from("question_topics")
        .select("question_id, topic_id")
        .in("question_id", questionIds.slice(i, i + 150));
      if (error) throw new Error(`Could not load question chapters: ${error.message}`);
      add(data ?? []);
    }
  } else {
    // Every question: page past the 1000-row cap.
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from("question_topics")
        .select("question_id, topic_id")
        .order("question_id")
        .order("topic_id")
        .range(from, from + 999);
      if (error) throw new Error(`Could not load question chapters: ${error.message}`);
      add(data ?? []);
      if (!data || data.length < 1000) break;
    }
  }
  return out;
}
