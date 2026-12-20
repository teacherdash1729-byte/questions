"use server";

import { revalidatePath } from "next/cache";
import { DELETE_ALL_PHRASE, isAdmin } from "@/lib/admin";
import { IMAGE_BUCKET } from "@/lib/images";
import { createClient } from "@/lib/supabase/server";

/** Deletes a question, its page images in Storage, and its asset rows. */
export async function deleteQuestion(id: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  if (!(await isAdmin(supabase))) return { error: "Only admins can delete questions." };

  const { data: assets } = await supabase
    .from("question_assets")
    .select("storage_path")
    .eq("question_id", id);
  if (assets && assets.length > 0) {
    await supabase.storage.from(IMAGE_BUCKET).remove(assets.map((a) => a.storage_path));
  }
  const { error } = await supabase.from("questions").delete().eq("id", id);
  if (error) return { error: error.message };

  revalidatePath("/", "layout");
  return {};
}

/**
 * Deletes every question: all page images in Storage first, then the
 * question rows (chapters, private details and asset rows go with them).
 * Chapters themselves are kept.
 */
export async function deleteAllQuestions(phrase: string): Promise<{ error?: string; deleted?: number }> {
  if (phrase.trim().toUpperCase() !== DELETE_ALL_PHRASE) {
    return { error: `Type ${DELETE_ALL_PHRASE} to confirm.` };
  }
  const supabase = await createClient();
  if (!(await isAdmin(supabase))) return { error: "Only admins can delete questions." };

  // Every image path, paged past the 1000-row cap.
  const paths: string[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("question_assets")
      .select("storage_path")
      .order("id")
      .range(from, from + 999);
    if (error) return { error: `Could not list the images: ${error.message}` };
    paths.push(...(data ?? []).map((a: { storage_path: string }) => a.storage_path));
    if (!data || data.length < 1000) break;
  }
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await supabase.storage.from(IMAGE_BUCKET).remove(paths.slice(i, i + 100));
    if (error) return { error: `Could not delete the images: ${error.message}` };
  }

  const { error, count } = await supabase
    .from("questions")
    .delete({ count: "exact" })
    .not("id", "is", null);
  if (error) return { error: error.message };

  revalidatePath("/", "layout");
  return { deleted: count ?? 0 };
}
