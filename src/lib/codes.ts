/**
 * Question codes.
 *   internal (hidden) code: S19MA01Q1v1-2  = Summer 2019, 9MA0 Paper 1, Q1, variant type 1, number 2
 *   parent past-paper code: S19MA01Q1
 *   public code:            EDEAL0001      = what students see (older style: PWC-5NS)
 */
const INTERNAL = /^([A-Z])(\d{2})MA0([1-3])Q(\d+[A-Z]?)(?:V(\d+)-(\d+))?$/i;
const PUBLIC = /^(?:[A-Z0-9]{3}-[A-Z0-9]{3}|[A-Z]{4,}\d{4,})$/i;

const SERIES: Record<string, string> = { S: "Summer", J: "June", N: "November", O: "October", M: "May" };

export type ParsedInternalCode = {
  parentCode: string;
  session: string | null;
  paper: string;
  questionNumber: string;
  variantType: number | null;
};

export function parseInternalCode(raw: string): ParsedInternalCode | null {
  const code = raw.trim();
  const m = code.match(INTERNAL);
  if (!m) return null;
  const [, letter, yy, paper, q, vType] = m;
  const vIndex = vType ? code.toLowerCase().lastIndexOf("v") : -1;
  const month = SERIES[letter.toUpperCase()];
  return {
    parentCode: vIndex > 0 ? code.slice(0, vIndex) : code,
    session: month ? `${month} 20${yy}` : null,
    paper: `Paper ${paper}`,
    questionNumber: q.toLowerCase(),
    variantType: vType ? Number(vType) : null,
  };
}

export function isInternalCode(code: string) {
  return INTERNAL.test(code.trim());
}

export function isPublicCode(code: string) {
  return PUBLIC.test(code.trim());
}

/** A safe folder name for Storage. */
export function storageFolder(code: string) {
  return code.trim().replace(/[^A-Za-z0-9._-]+/g, "_");
}

/**
 * Chapter refs anywhere in the text. Accepts "P1-CH2", "P1 CH2", "p1–ch2",
 * "P1-CH2-4" (lesson code) → "P1-CH2". Book codes "SM1-CH9" / "SM2-CH5" are
 * turned into the statistics or mechanics code for that chapter (SM1 ch 1-7
 * are S1, ch 8+ are M1; SM2 ch 1-3 are S2, ch 4+ are M2).
 */
const CHAPTER_REF = /(?<![A-Z])(SM|[PSM])\s*([12])\s*[-_\u2010-\u2015\s]*\s*CH(?:APTER)?\s*\.?\s*(\d+)/gi;

function chapterCodeOf(book: string, year: string, chapter: string): string {
  const n = Number(chapter);
  let letter = book.toUpperCase();
  if (letter === "SM") letter = n <= (year === "1" ? 7 : 3) ? "S" : "M";
  return `${letter}${year}-CH${n}`;
}

/** "P1-CH7, P1-CH4 and P1-CH3" → ["P1-CH7", "P1-CH4", "P1-CH3"] (any separators). */
export function chapterCodesFrom(value: string): string[] {
  return [...new Set([...value.matchAll(CHAPTER_REF)].map((m) => chapterCodeOf(m[1], m[2], m[3])))];
}

/**
 * Tidies a public code as someone might type it: "jda55t", "JDA 55T",
 * "jda-55t" → "JDA-55T"; "edeal 0001", "EDEAL-0001" → "EDEAL0001".
 * Returns null if it is not a public code.
 */
export function normalisePublicCode(raw: string): string | null {
  const s = raw.trim().toUpperCase().replace(/[^A-Z0-9]+/g, "");
  const code = s.length === 6 ? `${s.slice(0, 3)}-${s.slice(3)}` : s;
  return isPublicCode(code) ? code : null;
}

/** Splits a typed list of public codes (commas, spaces or new lines). */
export function publicCodesFrom(text: string): { codes: string[]; invalid: string[] } {
  const codes: string[] = [];
  const invalid: string[] = [];
  // Allow "JDA 55T" and "EDEAL 0001" as one code: join the two halves.
  const parts = text
    .toUpperCase()
    .replace(/\b([A-Z0-9]{3})\s+([A-Z0-9]{3})\b/g, "$1-$2")
    .replace(/\b([A-Z]{4,})\s+(\d{4,})\b/g, "$1$2")
    .split(/[\s,;]+/)
    .filter(Boolean);
  for (const part of parts) {
    const code = normalisePublicCode(part);
    if (!code) invalid.push(part);
    else if (!codes.includes(code)) codes.push(code);
  }
  return { codes, invalid };
}
