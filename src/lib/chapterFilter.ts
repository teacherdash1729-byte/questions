/**
 * A student's chapter choices, kept in cookies so the server can filter:
 *  - qb_chapters: the chapters they chose (no cookie = every chapter)
 *  - qb_dep:      "0" turns the "covered so far" rule off
 *
 * The syllabus order is site-wide: set by an admin (site_settings
 * "syllabus_order"), or the Harrow SoW order until one is saved.
 *
 * Covered so far: the chosen chapters plus every chapter that comes before the
 * first chosen one in the syllabus order. A question is shown only when every
 * chapter it is tagged with is covered, so students who have not finished the
 * course only see questions they have been taught.
 */
export const CHAPTER_COOKIE = "qb_chapters";
export const ORDER_SETTING = "syllabus_order";
export const DEPENDENCY_COOKIE = "qb_dep";

/**
 * Teaching order from "SOW Y12-13 Revamp v1.0" (Y12 then Y13 tabs), by the
 * first lesson of each chapter.
 */
export const SOW_ORDER = [
  "P1-CH1", "P1-CH2", "P1-CH3", "P1-CH4", "P1-CH14", "P1-CH5", "P1-CH6", "P1-CH7", "P1-CH8",
  "P1-CH9", "P1-CH10", "P1-CH12", "P1-CH13", "P1-CH11",
  "S1-CH1", "S1-CH2", "S1-CH3", "S1-CH4", "S2-CH1", "S1-CH5", "S1-CH6", "S1-CH7",
  "M1-CH8", "M1-CH9", "M1-CH10", "M1-CH11",
  "P2-CH1", "P2-CH2", "P2-CH5", "P2-CH6", "P2-CH3", "P2-CH12", "P2-CH4", "P2-CH7", "P2-CH9",
  "P2-CH10", "P2-CH11",
  "S2-CH2", "S2-CH3",
  "M2-CH5", "M2-CH7", "M2-CH4", "M2-CH6", "M2-CH8",
  "P2-CH8",
];

function codesFrom(value: string | undefined): string[] {
  if (!value) return [];
  return decodeURIComponent(value)
    .split(",")
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean);
}

/** Cookie value -> set of upper-case chapter codes, or null for "all chapters". */
export function parseChapterCookie(value: string | undefined): Set<string> | null {
  if (value === undefined) return null;
  return new Set(codesFrom(value));
}

/**
 * The full syllabus order: the saved order (if any), with any chapter it
 * leaves out put back where the SoW has it, and any unknown codes dropped.
 */
export function syllabusOrder(saved: string | string[] | null | undefined, allCodes: string[] = SOW_ORDER): string[] {
  const known = new Set(allCodes.map((c) => c.toUpperCase()));
  const base = [...SOW_ORDER.filter((c) => known.has(c)), ...[...known].filter((c) => !SOW_ORDER.includes(c))];
  const savedCodes = Array.isArray(saved) ? saved.map((c) => String(c).toUpperCase()) : codesFrom(saved ?? undefined);
  const order = [...new Set(savedCodes.filter((c) => known.has(c)))];
  for (const code of base) {
    if (order.includes(code)) continue;
    // Put a missing chapter after the chapter that comes before it in the SoW.
    const prev = base.slice(0, base.indexOf(code)).reverse().find((c) => order.includes(c));
    order.splice(prev ? order.indexOf(prev) + 1 : 0, 0, code);
  }
  return order;
}

/** Chosen chapters plus everything before the first chosen one in the order. */
export function coveredChapters(chosen: Set<string>, order: string[]): Set<string> {
  const first = order.findIndex((c) => chosen.has(c));
  return new Set([...chosen, ...(first > 0 ? order.slice(0, first) : [])]);
}

/** True when every chapter the question is tagged with is covered. */
export function isCovered(questionChapters: string[], covered: Set<string> | null): boolean {
  return !covered || questionChapters.every((c) => covered.has(c.toUpperCase()));
}
