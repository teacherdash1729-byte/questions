"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

type Tab = "mark_scheme" | "solution";

const TAB_LABEL: Record<Tab, string> = { mark_scheme: "Mark scheme", solution: "Worked solution" };

/**
 * "Mark scheme" and "Worked solution" buttons that open a full-screen pop-up:
 * the question on the left and the chosen answer on the right, each scrolling
 * on its own, with a toggle to switch between mark scheme and worked solution.
 * On phones the two panes stack, top and bottom.
 */
export function AnswerViewer({
  title,
  question,
  markScheme,
  solution,
}: {
  title: string;
  question: ReactNode;
  markScheme: ReactNode;
  solution: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<Tab>("mark_scheme");
  // The pop-up's images are only put on the page the first time it opens, so
  // a chapter page doesn't fetch every mark scheme up front, and each one
  // loads straight away (not lazily) once the pop-up is showing.
  const [opened, setOpened] = useState(false);

  function open(t: Tab) {
    setTab(t);
    setOpened(true);
    dialog.current?.showModal();
  }

  // Stop the page behind from scrolling while the pop-up is open.
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    const lock = () => (document.body.style.overflow = "hidden");
    const unlock = () => (document.body.style.overflow = "");
    const observer = new MutationObserver(() => (d.open ? lock() : unlock()));
    observer.observe(d, { attributes: true, attributeFilter: ["open"] });
    return () => {
      observer.disconnect();
      unlock();
    };
  }, []);

  return (
    <>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => open("mark_scheme")}
          className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-left font-semibold text-amber-900 hover:bg-amber-100"
        >
          Show mark scheme
        </button>
        <button
          type="button"
          onClick={() => open("solution")}
          className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-left font-semibold text-emerald-900 hover:bg-emerald-100"
        >
          Show worked solution
        </button>
      </div>

      <dialog
        ref={dialog}
        aria-label={`${title}: ${TAB_LABEL[tab]}`}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current?.close();
        }}
        className="m-auto h-[100dvh] max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-slate-900/60 sm:h-[92dvh] sm:w-[96vw] sm:max-w-[1600px]"
      >
        <div className="flex h-full flex-col overflow-hidden bg-white shadow-2xl sm:rounded-2xl">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-2.5">
            <h2 className="truncate font-semibold">{title}</h2>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-100"
            >
              Close ✕
            </button>
          </div>

          <div className="grid min-h-0 flex-1 grid-rows-2 md:grid-cols-2 md:grid-rows-1">
            <section className="flex min-h-0 flex-col border-b border-slate-200 md:border-r md:border-b-0">
              <div className="flex h-12 shrink-0 items-center bg-slate-50 px-4 text-sm font-semibold text-slate-700">
                Question
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">{opened && question}</div>
            </section>

            <section className="flex min-h-0 flex-col">
              <div
                className={`flex h-12 shrink-0 items-center justify-between gap-2 px-4 ${tab === "mark_scheme" ? "bg-amber-50" : "bg-emerald-50"}`}
              >
                <span
                  className={`hidden text-sm font-semibold sm:inline ${tab === "mark_scheme" ? "text-amber-900" : "text-emerald-900"}`}
                >
                  {TAB_LABEL[tab]}
                </span>
                <div role="tablist" className="ml-auto flex rounded-lg border border-slate-300 bg-white p-0.5 text-sm">
                  {(Object.keys(TAB_LABEL) as Tab[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      role="tab"
                      aria-selected={tab === t}
                      onClick={() => setTab(t)}
                      className={`whitespace-nowrap rounded-md px-3 py-1 ${tab === t ? "bg-harrow-600 text-white" : "text-slate-700 hover:bg-slate-100"}`}
                    >
                      {TAB_LABEL[t]}
                    </button>
                  ))}
                </div>
              </div>
              {/* Both stay mounted so each keeps its scroll position and loaded images. */}
              <div hidden={tab !== "mark_scheme"} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
                {opened && markScheme}
              </div>
              <div hidden={tab !== "solution"} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
                {opened && solution}
              </div>
            </section>
          </div>
        </div>
      </dialog>
    </>
  );
}
