/** Find one question by its code, e.g. JDA-55T. Plain form: works without JavaScript. */
export function CodeSearch({ defaultValue = "", autoFocus = false }: { defaultValue?: string; autoFocus?: boolean }) {
  return (
    <form action="/find" method="get" role="search" className="flex w-full max-w-md gap-2">
      <label htmlFor="code-search" className="sr-only">
        Question code
      </label>
      <input
        id="code-search"
        name="q"
        defaultValue={defaultValue}
        autoFocus={autoFocus}
        placeholder="Question code, e.g. EDEAL0001"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm uppercase placeholder:font-sans placeholder:normal-case focus:border-harrow-500 focus:ring-2 focus:ring-harrow-200 focus:outline-none"
      />
      <button
        type="submit"
        className="shrink-0 rounded-lg bg-harrow-700 px-4 py-2 text-sm font-medium text-white hover:bg-harrow-800"
      >
        🔍 Find
      </button>
    </form>
  );
}
