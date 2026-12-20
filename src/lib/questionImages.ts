import type { SupabaseClient } from "@supabase/supabase-js";
import type { ContentImage } from "@/components/ContentBlock";
import type { AssetKind } from "./admin";
import { imageUrl } from "./images";

type WithLegacy = {
  id: string;
  question_image?: string | null;
  mark_scheme_image?: string | null;
  solution_image?: string | null;
};

export type QuestionImages = Record<AssetKind, ContentImage[]>;

type AssetRow = {
  question_id: string;
  kind: AssetKind;
  page: number;
  storage_path: string;
  width: number | null;
  height: number | null;
};

/** Questions per request (keeps the request URL short). */
const IDS_PER_REQUEST = 100;
/** Supabase returns at most 1000 rows per request, so read in pages. */
const ROWS_PER_PAGE = 1000;

async function loadAssets(supabase: SupabaseClient, ids: string[]): Promise<AssetRow[]> {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += IDS_PER_REQUEST) chunks.push(ids.slice(i, i + IDS_PER_REQUEST));

  const results = await Promise.all(
    chunks.map(async (chunk) => {
      const rows: AssetRow[] = [];
      for (let from = 0; ; from += ROWS_PER_PAGE) {
        const { data, error } = await supabase
          .from("question_assets")
          .select("question_id, kind, page, storage_path, width, height")
          .in("question_id", chunk)
          .order("question_id")
          .order("kind")
          .order("page")
          .range(from, from + ROWS_PER_PAGE - 1);
        if (error) throw new Error(`Could not load question images: ${error.message}`);
        rows.push(...((data ?? []) as AssetRow[]));
        if (!data || data.length < ROWS_PER_PAGE) break;
      }
      return rows;
    }),
  );
  return results.flat();
}

/**
 * Page images (question, mark scheme, worked solution) for several questions
 * at once: uploaded pages in order, then any older single-image column.
 */
export async function loadQuestionImages(
  supabase: SupabaseClient,
  questions: WithLegacy[],
): Promise<Map<string, QuestionImages>> {
  const out = new Map<string, QuestionImages>();
  if (questions.length === 0) return out;

  const assets = await loadAssets(
    supabase,
    questions.map((q) => q.id),
  );

  for (const q of questions) {
    const pick = (kind: AssetKind, legacy: string | null | undefined): ContentImage[] => [
      ...assets
        .filter((a) => a.question_id === q.id && a.kind === kind)
        .sort((a, b) => a.page - b.page)
        .map((a) => ({ url: imageUrl(a.storage_path), width: a.width, height: a.height })),
      ...(legacy ? [{ url: imageUrl(legacy) }] : []),
    ];
    out.set(q.id, {
      question: pick("question", q.question_image),
      mark_scheme: pick("mark_scheme", q.mark_scheme_image),
      solution: pick("solution", q.solution_image),
    });
  }
  return out;
}
