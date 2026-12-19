"use client";

import Link from "next/link";
import { useState } from "react";
import { ASSET_KINDS, type AssetKind } from "@/lib/admin";
import { chapterCodesFrom, parseInternalCode } from "@/lib/codes";
import { fileToImages, type PageImage } from "@/lib/fileToImages";
import { saveQuestion } from "@/lib/saveQuestion";
import { createClient } from "@/lib/supabase/client";

export type ChapterOption = { id: number; code: string | null; name: string };

export type ExistingQuestion = {
  id: string;
  internal_code: string;
  public_code: string | null;
  parent_code: string | null;
  variant_type: string | null;
  session: string | null;
  chapters: string; // "P1-CH7, P1-CH4"
  title: string | null;
  paper: string | null;
  marks: number | null;
  difficulty: number | null;
  published: boolean;
  pages: Record<AssetKind, number>;
};

type Status =
  | { kind: "idle" }
  | { kind: "working"; text: string }
  | { kind: "done"; id: string; code: string }
  | { kind: "error"; text: string };

export function UploadForm({ chapters, existing }: { chapters: ChapterOption[]; existing?: ExistingQuestion }) {
  const [internal, setInternal] = useState(existing?.internal_code ?? "");
  const [publicCode, setPublicCode] = useState(existing?.public_code ?? "");
  const [parent, setParent] = useState(existing?.parent_code ?? "");
  const [session, setSession] = useState(existing?.session ?? "");
  const [variantType, setVariantType] = useState(existing?.variant_type ?? "");
  const [chapterText, setChapterText] = useState(existing?.chapters ?? "");
  const [title, setTitle] = useState(existing?.title ?? "");
  const [paper, setPaper] = useState(existing?.paper ?? "");
  const [marks, setMarks] = useState(existing?.marks?.toString() ?? "");
  const [difficulty, setDifficulty] = useState(existing?.difficulty?.toString() ?? "");
  const [published, setPublished] = useState(existing?.published ?? true);
  const [files, setFiles] = useState<Record<AssetKind, File[]>>({ question: [], mark_scheme: [], solution: [] });
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [formKey, setFormKey] = useState(0);

  const topicByCode = new Map(chapters.filter((c) => c.code).map((c) => [c.code!.toUpperCase(), c]));
  const chapterCodes = chapterCodesFrom(chapterText);
  const unknown = chapterCodes.filter((c) => !topicByCode.has(c.toUpperCase()));

  function onInternalChange(value: string) {
    setInternal(value);
    const parsed = parseInternalCode(value);
    if (parsed) {
      setParent(parsed.parentCode);
      if (parsed.session) setSession(parsed.session);
      setPaper(parsed.paper);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const code = internal.trim();
    if (!code) return setStatus({ kind: "error", text: "Enter the internal code." });
    if (chapterCodes.length === 0) return setStatus({ kind: "error", text: "Enter at least one chapter, e.g. P1-CH7." });
    if (unknown.length) return setStatus({ kind: "error", text: `Unknown chapter ${unknown.join(", ")}.` });
    if (!existing && files.question.length === 0) return setStatus({ kind: "error", text: "Add the question image." });

    try {
      const images: Partial<Record<AssetKind, PageImage[]>> = {};
      for (const { kind, label } of ASSET_KINDS) {
        if (files[kind].length === 0) continue;
        setStatus({ kind: "working", text: `Preparing ${label.toLowerCase()}…` });
        const pages: PageImage[] = [];
        for (const f of files[kind]) pages.push(...(await fileToImages(f)));
        if (pages.length === 0) throw new Error(`The ${label.toLowerCase()} file looks blank.`);
        images[kind] = pages;
      }
      const id = await saveQuestion(
        createClient(),
        {
          public_code: publicCode.trim() || null,
          title: title.trim() || null,
          paper: paper || null,
          marks: marks ? Number(marks) : null,
          difficulty: difficulty ? Number(difficulty) : null,
          published,
        },
        {
          internal_code: code,
          parent_code: parent.trim() || null,
          variant_type: variantType.trim() || null,
          session: session.trim() || null,
        },
        chapterCodes.map((c) => topicByCode.get(c.toUpperCase())!.id),
        images,
        (text) => setStatus({ kind: "working", text }),
      );
      setStatus({ kind: "done", id, code });
    } catch (err) {
      setStatus({ kind: "error", text: err instanceof Error ? err.message : String(err) });
    }
  }

  function resetForNext() {
    setInternal("");
    setPublicCode("");
    setTitle("");
    setMarks("");
    setFiles({ question: [], mark_scheme: [], solution: [] });
    setStatus({ kind: "idle" });
    setFormKey((k) => k + 1);
  }

  const working = status.kind === "working";
  const input =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base focus:border-indigo-500 focus:outline-none read-only:bg-slate-50";

  return (
    <form key={formKey} onSubmit={onSubmit} className="space-y-6">
      <fieldset className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
        <legend className="px-1 text-sm font-semibold text-slate-700">Question details</legend>
        <Field label="Internal code" hint="e.g. S19MA01Q1v1-2. Only admins see this.">
          <input
            className={input}
            value={internal}
            onChange={(e) => onInternalChange(e.target.value)}
            readOnly={Boolean(existing)}
            placeholder="S19MA01Q1v1-2"
            required
            autoComplete="off"
          />
        </Field>
        <Field label="Public code" hint="e.g. PWC-5NS. This is what students see.">
          <input className={input} value={publicCode} onChange={(e) => setPublicCode(e.target.value)} placeholder="PWC-5NS" />
        </Field>
        <Field
          label="Chapters"
          hint={unknown.length ? `Unknown: ${unknown.join(", ")}` : "One or more, e.g. P1-CH7, P1-CH4. The first is the main one."}
        >
          <input
            className={input}
            value={chapterText}
            onChange={(e) => setChapterText(e.target.value)}
            placeholder="P1-CH7, P1-CH4"
            list="chapter-codes"
          />
          <datalist id="chapter-codes">
            {chapters.map((c) => (
              <option key={c.id} value={c.code ?? ""}>
                {c.name}
              </option>
            ))}
          </datalist>
        </Field>
        <Field label="Title (optional)" hint="Shown to students instead of the public code.">
          <input className={input} value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Parent past-paper question" hint="Filled in from the internal code.">
          <input className={input} value={parent} onChange={(e) => setParent(e.target.value)} placeholder="S19MA01Q1" />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Session">
            <input className={input} value={session} onChange={(e) => setSession(e.target.value)} placeholder="Summer 2019" />
          </Field>
          <Field label="Variant type">
            <input className={input} value={variantType} onChange={(e) => setVariantType(e.target.value)} placeholder="v1 (very similar)" />
          </Field>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <Field label="Paper">
            <select className={input} value={paper} onChange={(e) => setPaper(e.target.value)}>
              <option value="">–</option>
              <option>Paper 1</option>
              <option>Paper 2</option>
              <option>Paper 3</option>
            </select>
          </Field>
          <Field label="Marks">
            <input className={input} type="number" min={0} value={marks} onChange={(e) => setMarks(e.target.value)} />
          </Field>
          <Field label="Difficulty">
            <select className={input} value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
              <option value="">–</option>
              <option value="1">Foundation</option>
              <option value="2">Standard</option>
              <option value="3">Challenge</option>
            </select>
          </Field>
        </div>
        <label className="flex items-center gap-2 self-end pb-2 text-sm">
          <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} className="h-4 w-4" />
          Visible to students
        </label>
      </fieldset>

      <fieldset className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-3">
        <legend className="px-1 text-sm font-semibold text-slate-700">Images (PNG) or PDF</legend>
        {ASSET_KINDS.map(({ kind, label }) => (
          <Field
            key={kind}
            label={label}
            hint={
              existing?.pages[kind]
                ? `Has ${existing.pages[kind]} page(s). Choose files only to replace them.`
                : "Pick several files for several pages, in order."
            }
          >
            <input
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.pdf"
              multiple
              onChange={(e) =>
                setFiles((f) => ({
                  ...f,
                  [kind]: [...(e.target.files ?? [])].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })),
                }))
              }
              className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-indigo-700 hover:file:bg-indigo-100"
            />
          </Field>
        ))}
      </fieldset>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={working}
          className="rounded-lg bg-indigo-600 px-5 py-2.5 font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {working ? "Working…" : existing ? "Save changes" : "Upload question"}
        </button>
        {status.kind === "working" && <span className="text-sm text-slate-600">{status.text}</span>}
        {status.kind === "error" && <span className="text-sm text-red-600">{status.text}</span>}
        {status.kind === "done" && (
          <span className="flex flex-wrap items-center gap-3 text-sm text-emerald-700">
            Saved {status.code}.
            <Link href={`/question/${status.id}`} className="underline">
              View it
            </Link>
            {!existing && (
              <button type="button" onClick={resetForNext} className="underline">
                Upload another
              </button>
            )}
          </span>
        )}
      </div>
    </form>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="block text-sm font-medium text-slate-700">{label}</span>
      {children}
      {hint && <span className="block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}
