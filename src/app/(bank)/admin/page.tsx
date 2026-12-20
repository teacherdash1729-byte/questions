import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteAllButton } from "@/components/admin/DeleteAllButton";
import { DeleteButton } from "@/components/admin/DeleteButton";
import { ASSET_KINDS, isAdmin, type AssetKind } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Admin" };

type Row = {
  id: string;
  public_code: string | null;
  title: string | null;
  marks: number | null;
  published: boolean;
  created_at: string;
  question_private: { internal_code: string; parent_code: string | null } | null;
  question_topics: { topics: { code: string | null; name: string } | null }[];
  question_assets: { kind: AssetKind }[];
};

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  const supabase = await createClient();
  if (!(await isAdmin(supabase))) notFound();

  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";

  const query = supabase
    .from("questions")
    .select(
      "id, public_code, title, marks, published, created_at, question_private(internal_code, parent_code), question_topics(topics(code, name)), question_assets(kind)",
    )
    .order("created_at", { ascending: false })
    .limit(500);
  const [{ data, error }, { count: total }] = await Promise.all([
    query,
    supabase.from("questions").select("id", { count: "exact", head: true }),
  ]);
  const needle = q.toLowerCase();
  const rows = ((data ?? []) as unknown as Row[]).filter(
    (r) =>
      !needle ||
      [r.public_code, r.question_private?.internal_code, r.question_private?.parent_code].some((c) =>
        c?.toLowerCase().includes(needle),
      ),
  );

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">Questions</h1>
          <p className="text-slate-600">
            {rows.length} shown of {total ?? rows.length}. Only admins see this page.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/bulk"
            className="rounded-lg bg-harrow-600 px-4 py-2 font-medium text-white hover:bg-harrow-700"
          >
            Bulk upload
          </Link>
          <Link
            href="/admin/upload"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-medium hover:bg-slate-100"
          >
            + One question
          </Link>
        </div>
      </div>

      <form className="mb-4 flex gap-2">
        <input
          name="q"
          defaultValue={q}
          placeholder="Search by code, e.g. S19MA01 or PWC"
          className="w-full max-w-sm rounded-lg border border-slate-300 bg-white px-3 py-2"
        />
        <button className="rounded-lg border border-slate-300 bg-white px-3 py-2 hover:bg-slate-100">
          Search
        </button>
      </form>

      {error && <p className="mb-4 rounded bg-red-50 p-3 text-sm text-red-700">{error.message}</p>}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-3 py-2">Internal code</th>
              <th className="px-3 py-2">Public code</th>
              <th className="px-3 py-2">Chapters</th>
              <th className="px-3 py-2">Marks</th>
              <th className="px-3 py-2">Q / MS / WS</th>
              <th className="px-3 py-2">Visible</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => {
              const counts = Object.fromEntries(
                ASSET_KINDS.map(({ kind }) => [kind, r.question_assets.filter((a) => a.kind === kind).length]),
              ) as Record<AssetKind, number>;
              return (
                <tr key={r.id}>
                  <td className="px-3 py-2 font-mono">
                    {r.question_private?.internal_code ?? <em className="text-slate-400">none</em>}
                  </td>
                  <td className="px-3 py-2 font-mono text-slate-600">{r.public_code}</td>
                  <td className="px-3 py-2" title={r.question_topics.map((t) => t.topics?.name).join(", ")}>
                    {r.question_topics.map((t) => t.topics?.code).filter(Boolean).join(", ")}
                  </td>
                  <td className="px-3 py-2">{r.marks}</td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {ASSET_KINDS.map(({ kind, label }) => (
                      <span
                        key={kind}
                        title={`${label}: ${counts[kind]} page(s)`}
                        className={`mr-1 inline-block rounded px-1.5 text-xs ${counts[kind] ? "bg-emerald-100 text-emerald-700" : "bg-red-50 text-red-500"}`}
                      >
                        {counts[kind] || "✕"}
                      </span>
                    ))}
                  </td>
                  <td className="px-3 py-2">{r.published ? "Yes" : "No"}</td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <Link href={`/question/${r.id}`} className="mr-3 text-harrow-600 hover:underline">
                      View
                    </Link>
                    <Link href={`/admin/upload?id=${r.id}`} className="mr-3 text-harrow-600 hover:underline">
                      Edit
                    </Link>
                    <DeleteButton id={r.id} code={r.question_private?.internal_code ?? r.public_code ?? r.id} />
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center text-slate-500">
                  No questions yet. Use “Bulk upload” to add a folder of questions.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <DeleteAllButton total={total ?? 0} />
    </div>
  );
}
