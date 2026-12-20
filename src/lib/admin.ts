import type { SupabaseClient } from "@supabase/supabase-js";

/** True when the signed-in user is in public.admins (checked by the database). */
export async function isAdmin(supabase: SupabaseClient): Promise<boolean> {
  const { data, error } = await supabase.rpc("is_admin");
  return !error && data === true;
}

export const ASSET_KINDS = [
  { kind: "question", label: "Question" },
  { kind: "mark_scheme", label: "Mark scheme" },
  { kind: "solution", label: "Worked solution" },
] as const;

export type AssetKind = (typeof ASSET_KINDS)[number]["kind"];

export type QuestionAsset = {
  id: string;
  question_id: string;
  kind: AssetKind;
  page: number;
  storage_path: string;
  width: number | null;
  height: number | null;
};

/** What an admin must type to delete every question. */
export const DELETE_ALL_PHRASE = "DELETE ALL";
