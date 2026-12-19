import Link from "next/link";

export function Header({
  email,
  name,
  admin = false,
}: {
  email: string | null;
  name: string | null;
  admin?: boolean;
}) {
  return (
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="min-w-0">
          <span className="block truncate text-base font-bold text-slate-900 sm:text-lg">
            <span className="sm:hidden">A-level Maths</span>
            <span className="hidden sm:inline">A-level Maths Questions</span>
          </span>
        </Link>
        <nav className="flex shrink-0 items-center gap-1 text-sm sm:gap-3">
          <Link href="/" className="rounded-md px-2 py-1 text-slate-700 hover:bg-slate-100">
            Topics
          </Link>
          <Link href="/papers" className="rounded-md px-2 py-1 text-slate-700 hover:bg-slate-100">
            Papers
          </Link>
          {admin && (
            <Link href="/admin" className="rounded-md px-2 py-1 font-medium text-indigo-700 hover:bg-indigo-50">
              Admin
            </Link>
          )}
          <span
            className="hidden max-w-48 truncate text-slate-500 md:inline"
            title={email ?? undefined}
          >
            {name ?? email}
          </span>
          <form action="/auth/signout" method="post">
            <button
              type="submit"
              className="rounded-md border border-slate-300 px-2 py-1 text-slate-700 hover:bg-slate-100"
            >
              Sign out
            </button>
          </form>
        </nav>
      </div>
    </header>
  );
}
