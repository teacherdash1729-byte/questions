import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { UploadForm, type ChapterOption, type ExistingQuestion } from "@/components/admin/UploadForm";
import { ASSET_KINDS, isAdmin, type AssetKind } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Upload question" };

type Loaded = {
  id: string;
  public_code: string | null;
  title: string | null;
  paper: string | null;
  marks: number | null;
  difficulty: number | null;
  published: boolean;
  topic_id: number;
  question_private: { internal_code: string; parent_code: string | null; variant_type: string | null; session: string | null } | null;
  question_topics: { topic_id: number }[];
  question_assets: { kind: AssetKind }[];
};

export default async function UploadPage({ searchParams }: PageProps<"/admin/upload">) {
  const supabase = await createClient();
  if (!(await isAdmin(supabase))) notFound();

  const sp = await searchParams;
  const id = typeof sp.id === "string" ? sp.id : null;

  const { data: topics } = await supabase.from("topics").select("id, code, name").order("code");
  const chapters = (topics ?? []) as ChapterOption[];
  const codeById = new Map(chapters.map((c) => [c.id, c.code ?? ""]));

  let existing: ExistingQuestion | undefined;
  if (id) {
    const { data } = await supabase
      .from("questions")
      .select(
        "id, public_code, title, paper, marks, difficulty, published, topic_id, question_private(internal_code, parent_code, variant_type, session), question_topics(topic_id), question_assets(kind)",
      )
      .eq("id", id)
      .maybeSingle();
    if (!data) notFound();
    const q = data as unknown as Loaded;
    // Main chapter first.
    const topicIds = [q.topic_id, ...q.question_topics.map((t) => t.topic_id).filter((t) => t !== q.topic_id)];
    existing = {
      id: q.id,
      internal_code: q.question_private?.internal_code ?? "",
      public_code: q.public_code,
      parent_code: q.question_private?.parent_code ?? null,
      variant_type: q.question_private?.variant_type ?? null,
      session: q.question_private?.session ?? null,
      chapters: topicIds.map((t) => codeById.get(t)).filter(Boolean).join(", "),
      title: q.title,
      paper: q.paper,
      marks: q.marks,
      difficulty: q.difficulty,
      published: q.published,
      pages: Object.fromEntries(
        ASSET_KINDS.map(({ kind }) => [kind, q.question_assets.filter((a) => a.kind === kind).length]),
      ) as Record<AssetKind, number>,
    };
  }

  return (
    <div>
      <Breadcrumbs items={[{ href: "/admin", label: "Admin" }, { label: existing ? "Edit question" : "Upload one question" }]} />
      <h1 className="mb-2 text-2xl font-bold sm:text-3xl">
        {existing ? `Edit ${existing.internal_code || existing.public_code || "question"}` : "Upload one question"}
      </h1>
      <p className="mb-6 text-slate-600">
        For whole folders use Bulk upload. Here you can add or fix a single question. Images are trimmed and
        saved as WebP so they load quickly on phones.
      </p>
      <UploadForm chapters={chapters} existing={existing} />
    </div>
  );
}
