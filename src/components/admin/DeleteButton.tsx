"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteQuestion } from "@/app/(bank)/admin/actions";

/** Two-step delete. With redirectTo (e.g. on the question's own page), goes there afterwards. */
export function DeleteButton({ id, code, redirectTo }: { id: string; code: string; redirectTo?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [armed, setArmed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!armed) {
    return (
      <button type="button" onClick={() => setArmed(true)} className="text-red-600 hover:underline">
        Delete
      </button>
    );
  }
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await deleteQuestion(id);
            if (res.error) setError(res.error);
            else if (redirectTo) router.push(redirectTo);
          })
        }
        className="rounded bg-red-600 px-2 py-0.5 text-white disabled:opacity-60"
        title={`Delete ${code} and its files`}
      >
        {pending ? "Deleting…" : "Confirm delete"}
      </button>
      <button type="button" onClick={() => setArmed(false)} className="text-slate-500 hover:underline">
        Cancel
      </button>
      {error && <span className="text-red-600">{error}</span>}
    </span>
  );
}
