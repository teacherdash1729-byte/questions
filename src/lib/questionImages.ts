import type { SupabaseClient } from "@supabase/supabase-js";
import type { ContentImage } from "@/components/ContentBlock";
import type { AssetKind } from "./admin";
import { signImagePaths } from "./images";

type WithLegacy = {
  id: string;
  question_image?: string | null;
  mark_scheme_image?: string | null;
  solution_image?: string | null;
};

export type QuestionImages = Record<AssetKind, ContentImage[]>;

/**
 * Signed page images (question, mark scheme, worked solution) for several
 * questions at once: uploaded pages in order, then any older single-image column.
 */
export async function loadQuestionImages(
  supabase: SupabaseClient,
  questions: WithLegacy[],
): Promise<Map<string, QuestionImages>> {
  const out = new Map<string, QuestionImages>();
  if (questions.length === 0) return out;

  const { data } = await supabase
    .from("question_assets")
    .select("question_id, kind, page, storage_path, width, height")
    .in(
      "question_id",
      questions.map((q) => q.id),
    )
    .order("page");
  const assets = (data ?? []) as {
    question_id: string;
    kind: AssetKind;
    storage_path: string;
    width: number | null;
    height: number | null;
  }[];

  const signed = await signImagePaths(supabase, [
    ...questions.flatMap((q) => [q.question_image, q.mark_scheme_image, q.solution_image]),
    ...assets.map((a) => a.storage_path),
  ]);

  for (const q of questions) {
    const pick = (kind: AssetKind, legacy: string | null | undefined): ContentImage[] => [
      ...assets
        .filter((a) => a.question_id === q.id && a.kind === kind && signed[a.storage_path])
        .map((a) => ({ url: signed[a.storage_path], width: a.width, height: a.height })),
      ...(legacy && signed[legacy] ? [{ url: signed[legacy] }] : []),
    ];
    out.set(q.id, {
      question: pick("question", q.question_image),
      mark_scheme: pick("mark_scheme", q.mark_scheme_image),
      solution: pick("solution", q.solution_image),
    });
  }
  return out;
}
