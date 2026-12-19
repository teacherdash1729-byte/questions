"use server";

import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/admin";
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

  revalidatePath("/admin");
  return {};
}
