"use client";

import { useState, useTransition } from "react";
import { deleteAllQuestions } from "@/app/(bank)/admin/actions";
import { DELETE_ALL_PHRASE } from "@/lib/admin";

/** Danger zone: deletes every question and image after typing the phrase. */
export function DeleteAllButton({ total }: { total: number }) {
  const [open, setOpen] = useState(false);
  const [phrase, setPhrase] = useState("");
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ error?: string; deleted?: number } | null>(null);
  const ready = phrase.trim().toUpperCase() === DELETE_ALL_PHRASE;

  return (
    <section className="mt-10 rounded-xl border border-red-200 bg-red-50/50 p-4">
      <h2 className="font-semibold text-red-800">Danger zone</h2>
      {result?.deleted !== undefined ? (
        <p className="mt-1 text-sm text-red-800">
          Deleted {result.deleted} {result.deleted === 1 ? "question" : "questions"} and their images.
        </p>
      ) : !open ? (
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-700">
            Delete every question, mark scheme and worked solution, with all their images. Chapters are kept.
          </p>
          <button
            type="button"
            onClick={() => setOpen(true)}
            disabled={total === 0}
            className="rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
          >
            Delete all questions…
          </button>
        </div>
      ) : (
        <form
          className="mt-2 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!ready) return;
            start(async () => setResult(await deleteAllQuestions(phrase)));
          }}
        >
          <p className="text-sm text-red-800">
            This deletes <strong>all {total} questions</strong> and their images. It cannot be undone; you would need
            to bulk upload them again. Type <strong>{DELETE_ALL_PHRASE}</strong> to confirm.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={phrase}
              onChange={(e) => setPhrase(e.target.value)}
              autoFocus
              aria-label={`Type ${DELETE_ALL_PHRASE} to confirm`}
              placeholder={DELETE_ALL_PHRASE}
              className="w-48 rounded-lg border border-red-300 bg-white px-3 py-2 font-mono text-sm uppercase"
            />
            <button
              type="submit"
              disabled={!ready || pending}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
            >
              {pending ? "Deleting everything…" : "Delete all questions"}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setOpen(false);
                setPhrase("");
                setResult(null);
              }}
              className="text-sm text-slate-600 hover:underline"
            >
              Cancel
            </button>
          </div>
          {result?.error && <p className="text-sm text-red-700">{result.error}</p>}
        </form>
      )}
    </section>
  );
}
