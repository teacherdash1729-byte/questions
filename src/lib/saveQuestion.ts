"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { ASSET_KINDS, type AssetKind } from "./admin";
import { storageFolder } from "./codes";
import type { PageImage } from "./fileToImages";
import { IMAGE_BUCKET } from "./images";

/** What students can see. */
export type PublicFields = {
  public_code: string | null;
  title?: string | null;
  paper: string | null;
  marks: number | null;
  difficulty?: number | null;
  published?: boolean;
};

/** Admin-only details. */
export type PrivateFields = {
  internal_code: string;
  parent_code: string | null;
  variant_type: string | null;
  session: string | null;
};

/**
 * Creates the question, or updates the one with the same internal code, links
 * it to its chapters (the first is the main one) and replaces the page images
 * for each part given. Parts not given are left as they are.
 */
export async function saveQuestion(
  supabase: SupabaseClient,
  pub: PublicFields,
  priv: PrivateFields,
  topicIds: number[],
  images: Partial<Record<AssetKind, PageImage[]>>,
  onStatus: (text: string) => void = () => {},
): Promise<string> {
  if (topicIds.length === 0) throw new Error("Choose at least one chapter.");
  onStatus("Saving question details…");

  const { data: found, error: findError } = await supabase
    .from("question_private")
    .select("question_id")
    .eq("internal_code", priv.internal_code)
    .maybeSingle();
  if (findError) throw new Error(findError.message);

  const row = { ...pub, topic_id: topicIds[0] };
  let questionId: string;
  if (found) {
    questionId = found.question_id as string;
    const { error } = await supabase.from("questions").update(row).eq("id", questionId);
    if (error) throw new Error(error.message);
  } else {
    const { data, error } = await supabase.from("questions").insert(row).select("id").single();
    if (error || !data) throw new Error(error?.message ?? "Could not save the question.");
    questionId = data.id as string;
  }

  const { error: privError } = await supabase
    .from("question_private")
    .upsert({ question_id: questionId, ...priv, updated_at: new Date().toISOString() });
  if (privError) throw new Error(privError.message);

  // Chapters: replace the links.
  await supabase.from("question_topics").delete().eq("question_id", questionId);
  const { error: topicError } = await supabase
    .from("question_topics")
    .insert(topicIds.map((topic_id) => ({ question_id: questionId, topic_id })));
  if (topicError) throw new Error(topicError.message);

  const folder = storageFolder(pub.public_code || priv.internal_code);
  const stamp = Date.now();
  for (const { kind, label } of ASSET_KINDS) {
    const pages = images[kind];
    if (!pages || pages.length === 0) continue;
    onStatus(`Uploading ${label.toLowerCase()}…`);

    const { data: old } = await supabase
      .from("question_assets")
      .select("id, storage_path")
      .eq("question_id", questionId)
      .eq("kind", kind);
    if (old && old.length > 0) {
      await supabase.storage.from(IMAGE_BUCKET).remove(old.map((a) => a.storage_path));
      const { error } = await supabase
        .from("question_assets")
        .delete()
        .in(
          "id",
          old.map((a) => a.id),
        );
      if (error) throw new Error(error.message);
    }

    const rows = [];
    for (let i = 0; i < pages.length; i++) {
      const p = pages[i];
      const path = `${folder}/${kind}-${i + 1}-${stamp}.${p.ext}`;
      const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(path, p.blob, {
        contentType: p.blob.type || `image/${p.ext}`,
        cacheControl: "31536000",
        upsert: true,
      });
      if (error) throw new Error(`Upload failed: ${error.message}`);
      rows.push({ question_id: questionId, kind, page: i + 1, storage_path: path, width: p.width, height: p.height });
    }
    const { error } = await supabase.from("question_assets").insert(rows);
    if (error) throw new Error(error.message);
  }
  return questionId;
}
