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
    <header className="sticky top-0 z-10 border-b-4 border-harrow-300 bg-harrow-700 text-white">
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="min-w-0">
          <span className="block truncate font-serif text-lg font-semibold tracking-wide text-white sm:text-xl">
            <span className="sm:hidden">A-level Maths</span>
            <span className="hidden sm:inline">A-level Maths Questions</span>
          </span>
        </Link>
        <nav className="flex shrink-0 items-center gap-1 text-sm sm:gap-3">
          <Link href="/" className="rounded-md px-2 py-1 text-harrow-50 hover:bg-white/10">
            Chapters
          </Link>
          <Link href="/papers" className="rounded-md px-2 py-1 text-harrow-50 hover:bg-white/10">
            Papers
          </Link>
          {admin && (
            <Link href="/admin" className="rounded-md px-2 py-1 font-medium text-white underline decoration-harrow-300 underline-offset-4 hover:bg-white/10">
              Admin
            </Link>
          )}
          <span
            className="hidden max-w-48 truncate text-harrow-200 md:inline"
            title={email ?? undefined}
          >
            {name ?? email}
          </span>
          <form action="/auth/signout" method="post">
            <button
              type="submit"
              className="rounded-md border border-white/40 px-2 py-1 text-white hover:bg-white/10"
            >
              Sign out
            </button>
          </form>
        </nav>
      </div>
    </header>
  );
}
