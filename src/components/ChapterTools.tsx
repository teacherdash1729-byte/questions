"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveSyllabusOrder } from "@/app/(bank)/syllabus-actions";
import { CHAPTER_COOKIE, DEPENDENCY_COOKIE, SOW_ORDER } from "@/lib/chapterFilter";

export type ToolChapter = { code: string; book: string; chapter: number | null; name: string };
export type FilterBook = { key: string; title: string; chapters: ToolChapter[] };

const YEAR = 60 * 60 * 24 * 365;

function setCookie(name: string, value: string | null) {
  document.cookie =
    value === null
      ? `${name}=; path=/; max-age=0; samesite=lax`
      : `${name}=${encodeURIComponent(value)}; path=/; max-age=${YEAR}; samesite=lax`;
}

/**
 * Two half-width buttons on the home page: "Choose your chapters" and
 * "Syllabus order". Each opens a panel below them. Chapter choices are saved
 * in cookies on this device; the syllabus order is the same for everyone and
 * only admins can change it.
 */
export function ChapterTools({
  books,
  selected,
  order,
  dependency,
  canEditOrder,
}: {
  books: FilterBook[];
  selected: string[] | null;
  order: string[];
  dependency: boolean;
  canEditOrder: boolean;
}) {
  const [open, setOpen] = useState<"chapters" | "order" | null>(null);
  const allCodes = books.flatMap((b) => b.chapters.map((c) => c.code));
  const shown = selected ? allCodes.filter((c) => selected.includes(c)).length : allCodes.length;
  const toggle = (p: "chapters" | "order") => setOpen((o) => (o === p ? null : p));

  return (
    <div>
      <div className="grid gap-2 sm:grid-cols-2">
        <PanelButton
          label="Choose your chapters"
          detail={selected ? `${shown} of ${allCodes.length} chapters` : `All ${allCodes.length} chapters`}
          open={open === "chapters"}
          onClick={() => toggle("chapters")}
        />
        <PanelButton
          label="Syllabus order"
          detail={sameOrder(order, SOW_ORDER) ? "School scheme of work" : "Set by your teacher"}
          open={open === "order"}
          onClick={() => toggle("order")}
        />
      </div>
      {open === "chapters" && (
        <ChoosePanel books={books} selected={selected} dependency={dependency} onDone={() => setOpen(null)} />
      )}
      {open === "order" && (
        <OrderPanel books={books} order={order} selected={selected} canEdit={canEditOrder} onDone={() => setOpen(null)} />
      )}
    </div>
  );
}

function sameOrder(a: string[], b: string[]) {
  const bb = b.filter((c) => a.includes(c));
  return a.length === bb.length && a.every((c, i) => c === bb[i]);
}

function PanelButton({ label, detail, open, onClick }: { label: string; detail: string; open: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      className={`flex items-center justify-between gap-2 rounded-xl border bg-white px-4 py-2.5 text-left shadow-sm transition hover:border-harrow-400 ${open ? "border-harrow-500 ring-2 ring-harrow-100" : "border-slate-200"}`}
    >
      <span className="min-w-0">
        <span className="block font-medium text-harrow-800">{label}</span>
        <span className="block truncate text-xs text-slate-500">{detail}</span>
      </span>
      <span className={`text-slate-500 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden>
        ▾
      </span>
    </button>
  );
}

function ChoosePanel({
  books,
  selected,
  dependency,
  onDone,
}: {
  books: FilterBook[];
  selected: string[] | null;
  dependency: boolean;
  onDone: () => void;
}) {
  const router = useRouter();
  const allCodes = books.flatMap((b) => b.chapters.map((c) => c.code));
  const [chosen, setChosen] = useState<Set<string>>(() => new Set(selected ?? allCodes));
  const [dep, setDep] = useState(dependency);

  function toggle(codes: string[], on: boolean) {
    setChosen((prev) => {
      const next = new Set(prev);
      for (const c of codes) {
        if (on) next.add(c);
        else next.delete(c);
      }
      return next;
    });
  }

  function save(codes: string[] | null) {
    setCookie(CHAPTER_COOKIE, codes === null ? null : codes.join(","));
    setCookie(DEPENDENCY_COOKIE, dep ? null : "0");
    onDone();
    router.refresh();
  }

  return (
    <div className="mt-2 rounded-xl border border-slate-200 bg-white px-4 pt-3 pb-4 shadow-sm">
      <p className="mb-3 text-sm text-slate-600">Tick the chapters you want to see. Only those chapters will show below.</p>
      <div className="grid gap-4 md:grid-cols-2">
        {books.map((book) => {
          const codes = book.chapters.map((c) => c.code);
          const allOn = codes.every((c) => chosen.has(c));
          return (
            <fieldset key={book.key} className="rounded-lg border border-slate-200 p-3">
              <legend className="px-1 text-sm font-semibold text-harrow-800">{book.title}</legend>
              <div className="mb-2 flex gap-3 text-xs">
                <button type="button" onClick={() => toggle(codes, true)} disabled={allOn} className="text-harrow-600 hover:underline disabled:text-slate-400 disabled:no-underline">
                  Select all
                </button>
                <button type="button" onClick={() => toggle(codes, false)} className="text-harrow-600 hover:underline">
                  Clear
                </button>
              </div>
              <ul className="space-y-1">
                {book.chapters.map((c) => (
                  <li key={c.code}>
                    <label className="flex cursor-pointer items-start gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={chosen.has(c.code)}
                        onChange={(e) => toggle([c.code], e.target.checked)}
                        className="mt-0.5 accent-harrow-700"
                      />
                      <span>
                        <span className="font-semibold text-slate-500">Ch {c.chapter ?? "?"}</span> {c.name}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
          );
        })}
      </div>
      <label className="mt-4 flex cursor-pointer items-start gap-2 rounded-lg bg-harrow-50 p-3 text-sm">
        <input type="checkbox" checked={dep} onChange={(e) => setDep(e.target.checked)} className="mt-0.5 accent-harrow-700" />
        <span>
          <span className="font-medium text-harrow-800">Only questions I have been taught</span>
          <span className="block text-slate-600">
            Hides questions that also need chapters you haven’t covered yet. Covered means your ticked chapters
            and every chapter before them in the syllabus order.
          </span>
        </span>
      </label>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => {
            const codes = allCodes.filter((c) => chosen.has(c));
            save(codes.length === allCodes.length ? null : codes);
          }}
          disabled={chosen.size === 0}
          className="rounded-lg bg-harrow-700 px-5 py-2 text-sm font-medium text-white hover:bg-harrow-800 disabled:opacity-50"
        >
          Show these chapters
        </button>
        <button type="button" onClick={() => save(null)} className="text-sm text-slate-600 underline hover:text-harrow-700">
          Show all chapters
        </button>
        {chosen.size === 0 && <span className="text-sm text-amber-700">Tick at least one chapter.</span>}
      </div>
    </div>
  );
}

const BOOK_STYLE: Record<string, string> = {
  P: "bg-harrow-100 text-harrow-800",
  S: "bg-emerald-100 text-emerald-800",
  M: "bg-amber-100 text-amber-800",
};

function OrderPanel({
  books,
  order,
  selected,
  canEdit,
  onDone,
}: {
  books: FilterBook[];
  order: string[];
  selected: string[] | null;
  canEdit: boolean;
  onDone: () => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const byCode = new Map(books.flatMap((b) => b.chapters).map((c) => [c.code, c]));
  const [list, setList] = useState(() => order.filter((c) => byCode.has(c)));
  const [dragging, setDragging] = useState<number | null>(null);
  const firstChosen = selected ? list.findIndex((c) => selected.includes(c)) : -1;

  const move = (from: number, to: number) =>
    setList((prev) => {
      if (to < 0 || to >= prev.length || from === to) return prev;
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });

  function save(codes: string[] | null) {
    start(async () => {
      const res = await saveSyllabusOrder(codes);
      if (res.error) return setError(res.error);
      if (codes === null) setList(SOW_ORDER.filter((c) => byCode.has(c)));
      onDone();
      router.refresh();
    });
  }

  return (
    <div className="mt-2 rounded-xl border border-slate-200 bg-white px-4 pt-3 pb-4 shadow-sm">
      <p className="mb-3 text-sm text-slate-600">
        The order chapters are taught in, the same for everyone.{" "}
        {canEdit
          ? "As an admin you can drag a chapter, or use the arrows, to change it for every student. "
          : "Your teacher sets it. "}
        Covered chapters are the ones you chose plus everything above the gold
        line. With “Only questions I have been taught” ticked, questions that need any other chapter are hidden.
      </p>
      <ol className="max-h-[28rem] divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
        {list.map((code, i) => {
          const c = byCode.get(code)!;
          const chosen = selected?.includes(code);
          return (
            <li
              key={code}
              draggable={canEdit}
              onDragStart={(e) => {
                setDragging(i);
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragging !== null && dragging !== i) {
                  move(dragging, i);
                  setDragging(i);
                }
              }}
              onDragEnd={() => setDragging(null)}
              className={`flex items-center gap-2 px-2 py-1.5 text-sm ${dragging === i ? "bg-gold-100" : chosen ? "bg-harrow-50" : "bg-white"} ${i === firstChosen && i > 0 ? "border-t-2 border-t-gold-500" : ""}`}
            >
              {canEdit && (
                <span className="cursor-grab px-1 text-slate-400 select-none" aria-hidden title="Drag to move">
                  ⠿
                </span>
              )}
              <span className="w-6 text-right text-xs text-slate-400 tabular-nums">{i + 1}</span>
              <span className={`w-10 shrink-0 rounded px-1 text-center text-xs font-semibold ${BOOK_STYLE[code[0]] ?? ""}`}>
                {c.book}
              </span>
              <span className="min-w-0 flex-1 truncate">
                <span className="font-semibold text-slate-500">Ch {c.chapter ?? "?"}</span> {c.name}
                {chosen && <span className="ml-2 text-xs text-harrow-600">✓ chosen</span>}
              </span>
              {canEdit && (
                <>
                  <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={`Move ${code} up`} className="rounded px-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30">
                    ↑
                  </button>
                  <button type="button" onClick={() => move(i, i + 1)} disabled={i === list.length - 1} aria-label={`Move ${code} down`} className="rounded px-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30">
                    ↓
                  </button>
                </>
              )}
            </li>
          );
        })}
      </ol>
      {canEdit && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => save(list)}
            disabled={pending}
            className="rounded-lg bg-harrow-700 px-5 py-2 text-sm font-medium text-white hover:bg-harrow-800 disabled:opacity-60"
          >
            {pending ? "Saving…" : "Save for everyone"}
          </button>
          <button type="button" onClick={() => save(null)} disabled={pending} className="text-sm text-slate-600 underline hover:text-harrow-700">
            Reset to the school scheme of work
          </button>
          {error && <span className="text-sm text-red-700">{error}</span>}
        </div>
      )}
    </div>
  );
}
