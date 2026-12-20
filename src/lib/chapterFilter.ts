/**
 * The chapters a student has chosen to see, kept in a cookie so the server can
 * filter the home page. No cookie means every chapter is shown.
 */
export const CHAPTER_COOKIE = "qb_chapters";

/** Cookie value -> set of upper-case chapter codes, or null for "all chapters". */
export function parseChapterCookie(value: string | undefined): Set<string> | null {
  if (value === undefined) return null;
  return new Set(
    decodeURIComponent(value)
      .split(",")
      .map((c) => c.trim().toUpperCase())
      .filter(Boolean),
  );
}
