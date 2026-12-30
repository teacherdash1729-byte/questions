"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ASSET_KINDS, type AssetKind } from "@/lib/admin";
import { matchFileName, readSpreadsheet, type MatchedFile, type SheetRow } from "@/lib/bulk";
import { chapterCodesFrom, isInternalCode, parseInternalCode } from "@/lib/codes";
import { fileToImages, type PageImage } from "@/lib/fileToImages";
import { saveQuestion } from "@/lib/saveQuestion";
import { createClient } from "@/lib/supabase/client";

export type Chapter = { id: number; code: string | null };
export type ExistingQuestion = { internal_code: string; public_code: string | null; kinds: AssetKind[] };

type PlanRow = {
  key: string; // internal code, lower case
  internal: string;
  sheet: SheetRow | null;
  publicCode: string | null;
  chapterCodes: string[];
  topicIds: number[];
  files: Record<AssetKind, MatchedFile[]>;
  existingKinds: Set<AssetKind> | null; // null = not uploaded yet
  problems: string[];
};

type RowState = { state: "waiting" | "working" | "done" | "skipped" | "error"; text?: string; id?: string };

const emptyFiles = (): Record<AssetKind, MatchedFile[]> => ({ question: [], mark_scheme: [], solution: [] });

export function BulkUpload({ chapters, existing }: { chapters: Chapter[]; existing: ExistingQuestion[] }) {
  const [allFiles, setAllFiles] = useState<File[]>([]);
  const [sheetRows, setSheetRows] = useState<SheetRow[]>([]);
  const [sheetName, setSheetName] = useState<string | null>(null);
  const [sheetError, setSheetError] = useState<string | null>(null);
  const [replace, setReplace] = useState<Set<string>>(new Set());
  const [progress, setProgress] = useState<Record<string, RowState>>({});
  const [running, setRunning] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const topicByCode = useMemo(
    () => new Map(chapters.filter((c) => c.code).map((c) => [c.code!.toUpperCase(), c.id])),
    [chapters],
  );
  const existingByInternal = useMemo(
    () => new Map(existing.map((e) => [e.internal_code.toLowerCase(), new Set(e.kinds)])),
    [existing],
  );

  async function addFiles(list: File[]) {
    const sheet = list.find((f) => /\.(xlsx|csv)$/i.test(f.name) && !f.name.startsWith("~$"));
    if (sheet) {
      try {
        setSheetRows(await readSpreadsheet(sheet));
        setSheetName(sheet.name);
        setSheetError(null);
      } catch (err) {
        setSheetError(`Could not read ${sheet.name}: ${err instanceof Error ? err.message : err}`);
      }
    }
    const images = list.filter((f) => /\.(png|jpe?g|webp|pdf)$/i.test(f.name) && !f.name.startsWith("."));
    setAllFiles((prev) => {
      const key = (f: File) => (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
      const seen = new Set(prev.map(key));
      return [...prev, ...images.filter((f) => !seen.has(key(f)))];
    });
    setProgress({});
  }

  const { plan, unmatched } = useMemo(() => {
    // Spreadsheet rows by internal code, and public → internal.
    const byInternal = new Map<string, SheetRow>();
    const publicToInternal = new Map<string, string>();
    for (const r of sheetRows) {
      if (!r.internal_code) continue;
      byInternal.set(r.internal_code.toLowerCase(), r);
      if (r.public_code) publicToInternal.set(r.public_code.toLowerCase(), r.internal_code);
    }

    const rows = new Map<string, PlanRow>();
    const get = (internal: string) => {
      const key = internal.toLowerCase();
      if (!rows.has(key)) {
        rows.set(key, {
          key,
          internal,
          sheet: null,
          publicCode: null,
          chapterCodes: [],
          topicIds: [],
          files: emptyFiles(),
          existingKinds: existingByInternal.get(key) ?? null,
          problems: [],
        });
      }
      return rows.get(key)!;
    };

    const unmatched: string[] = [];
    for (const f of allFiles) {
      const m = matchFileName(f);
      const internal = m
        ? (publicToInternal.get(m.code.toLowerCase()) ?? (isInternalCode(m.code) ? m.code : null))
        : null;
      if (!m || !internal) unmatched.push(f.name);
      else get(internal).files[m.kind].push(m);
    }
    // Only list spreadsheet rows that have files or are already uploaded.
    for (const [key, r] of byInternal) {
      if (rows.has(key)) rows.get(key)!.sheet = r;
    }

    for (const row of rows.values()) {
      const s = row.sheet;
      row.publicCode = s?.public_code || null;
      row.chapterCodes = s ? chapterCodesFrom(s.chapters ?? "") : [];
      row.topicIds = row.chapterCodes
        .map((c) => topicByCode.get(c.toUpperCase()))
        .filter((id): id is number => id !== undefined);
      for (const kind of Object.keys(row.files) as AssetKind[]) {
        // One file per page: if both the internal-code and public-code folders were
        // dropped, the same page appears twice, so keep the first.
        const seen = new Set<number>();
        row.files[kind] = row.files[kind]
          .sort((a, b) => a.page - b.page)
          .filter((f) => (seen.has(f.page) ? false : (seen.add(f.page), true)));
      }

      if (!s) row.problems.push("Not in the spreadsheet");
      else if (row.chapterCodes.length === 0)
        row.problems.push(s.chapters ? `Can't read chapter refs "${s.chapters}"` : "No chapter refs");
      else if (row.topicIds.length < row.chapterCodes.length) {
        const unknown = row.chapterCodes.filter((c) => !topicByCode.has(c.toUpperCase()));
        row.problems.push(`Unknown chapter ${unknown.join(", ")}`);
      }
      if (!row.existingKinds && row.files.question.length === 0) row.problems.push("No question image");
    }
    const plan = [...rows.values()].sort((a, b) => a.internal.localeCompare(b.internal, undefined, { numeric: true }));
    return { plan, unmatched };
  }, [allFiles, sheetRows, topicByCode, existingByInternal]);

  /**
   * Every spreadsheet row with parts that are neither on the site nor in the
   * files dropped now. Shrinks as images are added.
   */
  const missing = useMemo(() => {
    const dropped = new Map(plan.map((r) => [r.key, r.files]));
    const out: { internal: string; publicCode: string; kinds: AssetKind[] }[] = [];
    for (const r of sheetRows) {
      if (!r.internal_code) continue;
      const key = r.internal_code.toLowerCase();
      const onSite = existingByInternal.get(key);
      const files = dropped.get(key);
      const kinds = ASSET_KINDS.map((k) => k.kind).filter(
        (k) => !onSite?.has(k) && !(files && files[k].length > 0),
      );
      if (kinds.length > 0) out.push({ internal: r.internal_code, publicCode: r.public_code || "", kinds });
    }
    return out.sort((a, b) => a.internal.localeCompare(b.internal, undefined, { numeric: true }));
  }, [plan, sheetRows, existingByInternal]);

  /** Which parts this row would upload. */
  function partsToUpload(row: PlanRow): AssetKind[] {
    const withFiles = ASSET_KINDS.map((k) => k.kind).filter((k) => row.files[k].length > 0);
    if (!row.existingKinds || replace.has(row.key)) return withFiles;
    return withFiles.filter((k) => !row.existingKinds!.has(k));
  }

  // Rows already saved in this run are left out, so pressing Upload again after
  // a failure only retries what is left.
  const actionable = plan.filter(
    (r) => r.problems.length === 0 && partsToUpload(r).length > 0 && progress[r.key]?.state !== "done",
  );
  const skipped = plan.filter((r) => r.problems.length === 0 && partsToUpload(r).length === 0);
  const problems = plan.filter((r) => r.problems.length > 0);
  /** Rows "Replace all" ticks: already on the site and ready to upload. */
  const replaceable = plan.filter((r) => r.existingKinds && r.problems.length === 0);
  const replacing = replaceable.filter((r) => replace.has(r.key)).length;

  async function uploadAll() {
    setRunning(true);
    const supabase = createClient();
    const queue = [...actionable];
    const setRow = (key: string, s: RowState) => setProgress((p) => ({ ...p, [key]: s }));
    queue.forEach((r) => setRow(r.key, { state: "waiting" }));

    async function worker() {
      for (let row = queue.shift(); row; row = queue.shift()) {
        const key = row.key;
        try {
          setRow(key, { state: "working", text: "Preparing images…" });
          const images: Partial<Record<AssetKind, PageImage[]>> = {};
          for (const kind of partsToUpload(row)) {
            const pages: PageImage[] = [];
            for (const m of row.files[kind]) pages.push(...(await fileToImages(m.file)));
            images[kind] = pages;
          }
          const s = row.sheet!;
          const parsed = parseInternalCode(row.internal);
          const paperNo = (s.paper || "").match(/\d/)?.[0];
          const id = await saveQuestion(
            supabase,
            {
              public_code: row.publicCode,
              paper: paperNo ? `Paper ${paperNo}` : (parsed?.paper ?? null),
              marks: s.marks && !isNaN(Number(s.marks)) ? Number(s.marks) : null,
              ...(s.title ? { title: s.title } : {}),
              ...(s.difficulty && !isNaN(Number(s.difficulty)) ? { difficulty: Number(s.difficulty) } : {}),
            },
            {
              internal_code: row.internal,
              parent_code: s.parent_code || parsed?.parentCode || null,
              variant_type: s.variant_type || null,
              session: s.session || parsed?.session || null,
            },
            row.topicIds,
            images,
            (text) => setRow(key, { state: "working", text }),
          );
          setRow(key, { state: "done", id });
        } catch (err) {
          setRow(key, { state: "error", text: err instanceof Error ? err.message : String(err) });
        }
      }
    }
    await Promise.all([worker(), worker(), worker()]);
    setRunning(false);
  }

  const states = Object.values(progress);
  const done = states.filter((p) => p.state === "done").length;
  const failed = states.filter((p) => p.state === "error").length;

  return (
    <div className="space-y-6">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={async (e) => {
          e.preventDefault();
          setDragOver(false);
          await addFiles(await filesFromDrop(e.dataTransfer));
        }}
        className={`rounded-2xl border-2 border-dashed p-8 text-center transition ${dragOver ? "border-harrow-500 bg-harrow-50" : "border-slate-300 bg-white"}`}
      >
        <p className="font-medium">Drop your png folder and 9MA0_Variant_Codes.xlsx here</p>
        <p className="mt-1 text-sm text-slate-500">or</p>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-100">
            Choose folder
            <input
              type="file"
              className="hidden"
              {...{ webkitdirectory: "" }}
              multiple
              onChange={(e) => addFiles([...(e.target.files ?? [])])}
            />
          </label>
          <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-100">
            Choose files
            <input
              type="file"
              className="hidden"
              multiple
              accept=".png,.jpg,.jpeg,.webp,.pdf,.xlsx,.csv"
              onChange={(e) => addFiles([...(e.target.files ?? [])])}
            />
          </label>
          {(allFiles.length > 0 || sheetName) && (
            <button
              type="button"
              disabled={running}
              onClick={() => {
                setAllFiles([]);
                setSheetRows([]);
                setSheetName(null);
                setReplace(new Set());
                setProgress({});
              }}
              className="rounded-lg px-3 py-2 text-sm text-slate-600 hover:underline"
            >
              Clear
            </button>
          )}
        </div>
        <p className="mt-4 text-sm text-slate-600">
          {allFiles.length} image(s) ·{" "}
          {sheetName ? `${sheetName}: ${sheetRows.length} rows` : "no spreadsheet yet (add the .xlsx or a .csv)"}
        </p>
        {sheetError && <p className="mt-2 text-sm text-red-600">{sheetError}</p>}
      </div>

      {unmatched.length > 0 && (
        <details className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          <summary className="cursor-pointer font-medium">
            {unmatched.length} file(s) couldn’t be matched to a code in the spreadsheet and will be skipped
          </summary>
          <p className="mt-2 break-words text-xs">{unmatched.join(", ")}</p>
        </details>
      )}

      {sheetName && <MissingList missing={missing} />}

      {plan.length > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={running || actionable.length === 0}
              onClick={uploadAll}
              className="rounded-lg bg-harrow-600 px-5 py-2.5 font-medium text-white hover:bg-harrow-700 disabled:opacity-50"
            >
              {running ? "Uploading…" : `Upload ${actionable.length} question${actionable.length === 1 ? "" : "s"}`}
            </button>
            <span className="text-sm text-slate-600">
              {skipped.length > 0 && `${skipped.length} already uploaded (skipped). `}
              {problems.length > 0 && <span className="text-red-600">{problems.length} need fixing. </span>}
              {done > 0 && `${done} done. `}
              {failed > 0 && <span className="text-red-600">{failed} failed.</span>}
            </span>
            {done > 0 && !running && (
              <Link href="/admin" className="text-sm text-harrow-600 hover:underline">
                See all questions
              </Link>
            )}
          </div>

          {replaceable.length > 0 && (
            <label className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-3 text-sm">
              <input
                type="checkbox"
                disabled={running}
                checked={replacing === replaceable.length}
                ref={(el) => {
                  if (el) el.indeterminate = replacing > 0 && replacing < replaceable.length;
                }}
                onChange={(e) => setReplace(e.target.checked ? new Set(replaceable.map((r) => r.key)) : new Set())}
                className="mt-0.5 h-4 w-4"
              />
              <span>
                <span className="font-medium">Replace all</span> ({replacing} of {replaceable.length} already on the site
                ticked)
                <span className="block text-slate-500">
                  Only the parts you dropped are replaced. If you drop just worked solutions, the questions and mark
                  schemes stay as they are.
                </span>
              </span>
            </label>
          )}

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2">Internal code</th>
                  <th className="px-3 py-2">Public code</th>
                  <th className="px-3 py-2">Chapters</th>
                  <th className="px-3 py-2">Marks</th>
                  <th className="px-3 py-2" title="Pages found: question / mark scheme / worked solution">
                    Q / MS / WS
                  </th>
                  <th className="px-3 py-2">What will happen</th>
                  <th className="px-3 py-2">Replace</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {plan.map((r) => {
                  const p = progress[r.key];
                  const parts = partsToUpload(r);
                  return (
                    <tr key={r.key} className={r.problems.length ? "bg-red-50/60" : undefined}>
                      <td className="px-3 py-2 font-mono">{r.internal}</td>
                      <td className="px-3 py-2 font-mono">{r.publicCode}</td>
                      <td className="px-3 py-2">{r.chapterCodes.join(", ")}</td>
                      <td className="px-3 py-2">{r.sheet?.marks}</td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        {ASSET_KINDS.map(({ kind, label }) => {
                          const n = r.files[kind].length;
                          const has = r.existingKinds?.has(kind);
                          return (
                            <span
                              key={kind}
                              title={`${label}: ${n} file(s)${has ? ", already uploaded" : ""}`}
                              className={`mr-1 inline-block rounded px-1.5 text-xs ${has ? "bg-slate-200 text-slate-600" : n ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-400"}`}
                            >
                              {n || "–"}
                            </span>
                          );
                        })}
                      </td>
                      <td className="px-3 py-2">
                        {p ? (
                          <StatusText state={p} />
                        ) : r.problems.length ? (
                          <span className="text-red-600">{r.problems.join("; ")}</span>
                        ) : parts.length === 0 ? (
                          <span className="text-slate-500">Already uploaded: skip</span>
                        ) : r.existingKinds && !replace.has(r.key) ? (
                          <span className="text-harrow-700">
                            Add missing: {parts.map((k) => ASSET_KINDS.find((a) => a.kind === k)!.label).join(", ")}
                          </span>
                        ) : r.existingKinds ? (
                          <span className="text-amber-700">
                            Replace: {parts.map((k) => ASSET_KINDS.find((a) => a.kind === k)!.label).join(", ")}
                          </span>
                        ) : (
                          <span className="text-emerald-700">New</span>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {r.existingKinds && (
                          <input
                            type="checkbox"
                            disabled={running}
                            checked={replace.has(r.key)}
                            onChange={(e) =>
                              setReplace((s) => {
                                const next = new Set(s);
                                if (e.target.checked) next.add(r.key);
                                else next.delete(r.key);
                                return next;
                              })
                            }
                            title="Upload this question's images again and update its details"
                            className="h-4 w-4"
                          />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-500">
            Questions already on the site are skipped. Tick Replace to upload one again, or Replace all for every one.
          </p>
        </>
      )}
    </div>
  );
}

function StatusText({ state: p }: { state: RowState }) {
  if (p.state === "done")
    return (
      <Link href={`/question/${p.id}`} className="text-emerald-700 underline">
        Saved ✓
      </Link>
    );
  if (p.state === "error") return <span className="text-red-600">{p.text}</span>;
  if (p.state === "waiting") return <span className="text-slate-500">Waiting…</span>;
  return <span className="text-slate-600">{p.text}</span>;
}

/** Reads files from a drop, including everything inside dropped folders. */
async function filesFromDrop(dt: DataTransfer): Promise<File[]> {
  const entries = [...dt.items]
    .map((i) => (i.webkitGetAsEntry ? i.webkitGetAsEntry() : null))
    .filter((e): e is FileSystemEntry => Boolean(e));
  if (entries.length === 0) return [...dt.files];

  const out: File[] = [];
  async function walk(entry: FileSystemEntry): Promise<void> {
    if (entry.isFile) {
      const file = await new Promise<File>((res, rej) => (entry as FileSystemFileEntry).file(res, rej));
      // Keep the folder path so "mark_schemes/X.png" is recognised as a mark scheme.
      Object.defineProperty(file, "webkitRelativePath", { value: entry.fullPath.replace(/^\//, "") });
      out.push(file);
    } else if (entry.isDirectory) {
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      for (;;) {
        const batch = await new Promise<FileSystemEntry[]>((res, rej) => reader.readEntries(res, rej));
        if (batch.length === 0) break;
        for (const e of batch) await walk(e);
      }
    }
  }
  for (const e of entries) await walk(e);
  return out;
}

const SUFFIX: Record<AssetKind, string> = { question: "", mark_scheme: "_MS", solution: "_WS" };
const SHORT: Record<AssetKind, string> = { question: "Question", mark_scheme: "Mark scheme", solution: "Worked solution" };

function MissingList({ missing }: { missing: { internal: string; publicCode: string; kinds: AssetKind[] }[] }) {
  if (missing.length === 0) {
    return (
      <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
        Nothing missing: every question in the spreadsheet has its question, mark scheme and worked solution.
      </p>
    );
  }
  function download() {
    const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
    const lines = [
      ["Internal code", "Public code", "Missing", "Files needed (public code)", "Files needed (internal code)"],
      ...missing.map((m) => [
        m.internal,
        m.publicCode,
        m.kinds.map((k) => SHORT[k]).join("; "),
        m.publicCode ? m.kinds.map((k) => `${m.publicCode}${SUFFIX[k]}.png`).join("; ") : "",
        m.kinds.map((k) => `${m.internal}${SUFFIX[k]}.png`).join("; "),
      ]),
    ];
    const blob = new Blob([lines.map((l) => l.map(cell).join(",")).join("\r\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `missing-images-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }
  const count = (k: AssetKind) => missing.filter((m) => m.kinds.includes(k)).length;
  return (
    <details className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <summary className="cursor-pointer font-medium">
        Missing images: {missing.length} question{missing.length === 1 ? "" : "s"} ({count("question")} question,{" "}
        {count("mark_scheme")} mark scheme, {count("solution")} worked solution)
      </summary>
      <p className="mt-2">
        Codes in the spreadsheet with parts that aren’t on the site and weren’t in the files you dropped. The list
        shrinks as you add them.
      </p>
      <button
        type="button"
        onClick={download}
        className="mt-3 rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-medium hover:bg-amber-100"
      >
        Download list (CSV)
      </button>
      <ul className="mt-3 max-h-72 space-y-1 overflow-y-auto">
        {missing.map((m) => (
          <li key={m.internal}>
            <span className="font-mono">{m.internal}</span>
            {m.publicCode && <span className="font-mono text-amber-700"> ({m.publicCode})</span>}:{" "}
            {m.kinds.map((k) => SHORT[k]).join(", ")}
          </li>
        ))}
      </ul>
    </details>
  );
}
