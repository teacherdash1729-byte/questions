"use server";

import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/admin";
import { ORDER_SETTING, syllabusOrder } from "@/lib/chapterFilter";
import { createClient } from "@/lib/supabase/server";

/** Saves the syllabus order every student uses (admins only). null resets it to the SoW. */
export async function saveSyllabusOrder(codes: string[] | null): Promise<{ error?: string }> {
  const supabase = await createClient();
  if (!(await isAdmin(supabase))) return { error: "Only admins can change the syllabus order." };

  const { error } =
    codes === null
      ? await supabase.from("site_settings").delete().eq("key", ORDER_SETTING)
      : await supabase
          .from("site_settings")
          .upsert({ key: ORDER_SETTING, value: syllabusOrder(codes), updated_at: new Date().toISOString() });
  if (error) {
    return {
      error: /site_settings/.test(error.message)
        ? "The settings table is missing: run supabase/2026-12-20-site-settings.sql in the Supabase SQL Editor."
        : error.message,
    };
  }
  revalidatePath("/", "layout");
  return {};
}
