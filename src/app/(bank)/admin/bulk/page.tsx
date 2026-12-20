import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { BulkUpload, type ExistingQuestion } from "@/components/admin/BulkUpload";
import { isAdmin, type AssetKind } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Bulk upload" };

export default async function BulkPage() {
  const supabase = await createClient();
  if (!(await isAdmin(supabase))) notFound();

  // Supabase returns at most 1000 rows a request, so page through the
  // uploaded questions; otherwise "skip already uploaded" breaks past 1000.
  const loadExisting = async () => {
    const all: unknown[] = [];
    for (let from = 0; ; from += 1000) {
      const res = await supabase
        .from("question_private")
        .select("internal_code, questions(public_code, question_assets(kind))")
        .order("internal_code")
        .range(from, from + 999);
      if (res.error) return { data: all, error: res.error };
      all.push(...(res.data ?? []));
      if ((res.data ?? []).length < 1000) return { data: all, error: null };
    }
  };
  const [{ data: topics }, { data: rows, error }] = await Promise.all([
    supabase.from("topics").select("id, code"),
    loadExisting(),
  ]);

  const existing: ExistingQuestion[] = (
    (rows ?? []) as unknown as {
      internal_code: string;
      questions: { public_code: string | null; question_assets: { kind: AssetKind }[] } | null;
    }[]
  ).map((r) => ({
    internal_code: r.internal_code,
    public_code: r.questions?.public_code ?? null,
    kinds: [...new Set((r.questions?.question_assets ?? []).map((a) => a.kind))],
  }));

  return (
    <div>
      <Breadcrumbs items={[{ href: "/admin", label: "Admin" }, { label: "Bulk upload" }]} />
      <h1 className="mb-2 text-2xl font-bold sm:text-3xl">Bulk upload</h1>
      {(topics ?? []).length === 0 && (
        <p className="mb-4 rounded bg-red-50 p-3 text-sm text-red-700">
          No chapters could be read, so every chapter code will show as unknown. Either the chapters SQL
          (supabase/2026-12-19-chapters.sql) hasn’t been run, or your email isn’t in the database’s allowed
          list: run <code>insert into public.allowed_emails (email) values (&apos;your email&apos;);</code> in
          the Supabase SQL Editor.
        </p>
      )}
      {error && (
        <p className="mb-4 rounded bg-red-50 p-3 text-sm text-red-700">
          {error.message}. Has supabase/2026-12-19-question-assets.sql been run?
        </p>
      )}
      <div className="mb-6 space-y-2 text-slate-600">
        <p>
          Drop your <code>png</code> folder (with its <code>questions</code>, <code>mark_schemes</code>{" "}
          and <code>worked_solutions</code> folders) and <code>9MA0_Variant_Codes.xlsx</code>. Files are
          matched to the spreadsheet by internal or public code. Nothing is saved until you press Upload.
        </p>
        <ul className="list-disc pl-5 text-sm">
          <li>
            <code>S19MA01Q1v1-2.png</code> is the question, <code>…_MS.png</code> the mark scheme,{" "}
            <code>…_WS.png</code> or <code>…_WS_p1.png</code>, <code>…_WS_p2.png</code> the worked solution.
            Public-code names like <code>PWC-5NS_MS.png</code> work too.
          </li>
          <li>
            From the spreadsheet’s Variants sheet: Public code, Internal code, Parent question, Variant type,
            Paper, Marks, Chapter refs (several allowed) and Session.
          </li>
          <li>
            Questions already on the site are skipped, so you can drop the whole folder every time you add
            new ones. Missing parts (say a mark scheme added later) are uploaded on their own.
          </li>
          <li>
            “Missing images” lists every code in the spreadsheet still without its question, mark scheme or
            worked solution, with a CSV download. Drop just the spreadsheet to see what the site is missing.
          </li>
          <li>Blank margins are trimmed and images saved as WebP, so they load quickly on phones.</li>
        </ul>
      </div>
      <BulkUpload chapters={(topics ?? []) as { id: number; code: string | null }[]} existing={existing} />
    </div>
  );
}
