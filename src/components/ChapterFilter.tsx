"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CHAPTER_COOKIE } from "@/lib/chapterFilter";

export type FilterBook = {
  key: string;
  title: string;
  chapters: { code: string; chapter: number | null; name: string }[];
};

/**
 * Expandable panel to choose which chapters show on the home page, by book.
 * The choice is saved in a cookie on this device for a year.
 */
export function ChapterFilter({ books, selected }: { books: FilterBook[]; selected: string[] | null }) {
  const router = useRouter();
  const allCodes = books.flatMap((b) => b.chapters.map((c) => c.code));
  const [chosen, setChosen] = useState<Set<string>>(() => new Set(selected ?? allCodes));
  const [open, setOpen] = useState(false);

  const filtering = selected !== null;
  const shownCount = filtering ? allCodes.filter((c) => selected.includes(c)).length : allCodes.length;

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
    if (codes === null) {
      document.cookie = `${CHAPTER_COOKIE}=; path=/; max-age=0; samesite=lax`;
    } else {
      document.cookie = `${CHAPTER_COOKIE}=${encodeURIComponent(codes.join(","))}; path=/; max-age=31536000; samesite=lax`;
    }
    setOpen(false);
    router.refresh();
  }

  function apply() {
    const codes = allCodes.filter((c) => chosen.has(c));
    save(codes.length === allCodes.length ? null : codes);
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <span className="font-medium text-harrow-800">
          🎯 Choose your chapters
          <span className="ml-2 text-sm font-normal text-slate-500">
            {filtering ? `Showing ${shownCount} of ${allCodes.length} chapters` : `Showing all ${allCodes.length} chapters`}
          </span>
        </span>
        <span className={`text-slate-500 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden>
          ▾
        </span>
      </button>

      {open && (
        <div className="border-t border-slate-200 px-4 pt-3 pb-4">
          <p className="mb-3 text-sm text-slate-600">
            Tick the chapters you want to see. Only those chapters will show below. Saved on this device.
          </p>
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
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={apply}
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
      )}
    </div>
  );
}
