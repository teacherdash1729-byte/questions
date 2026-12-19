import type { SupabaseClient } from "@supabase/supabase-js";

export const IMAGE_BUCKET = "question-images";

/**
 * Images live in a private Storage bucket. Turn stored paths into
 * short-lived signed links that only work for signed-in students.
 * Full https:// links are passed through unchanged.
 */
export async function signImagePaths(
  supabase: SupabaseClient,
  paths: (string | null | undefined)[],
): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  const toSign: string[] = [];
  for (const p of paths) {
    if (!p) continue;
    if (/^https?:\/\//i.test(p)) result[p] = p;
    else toSign.push(p.replace(/^\/+/, ""));
  }
  if (toSign.length === 0) return result;

  const { data } = await supabase.storage.from(IMAGE_BUCKET).createSignedUrls(toSign, 60 * 60);
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) result[item.path] = item.signedUrl;
  }
  // Map original (possibly "/"-prefixed) paths too.
  for (const p of paths) {
    if (p && !result[p]) {
      const clean = p.replace(/^\/+/, "");
      if (result[clean]) result[p] = result[clean];
    }
  }
  return result;
}
