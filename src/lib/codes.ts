/**
 * Question codes.
 *   internal (hidden) code: S19MA01Q1v1-2  = Summer 2019, 9MA0 Paper 1, Q1, variant type 1, number 2
 *   parent past-paper code: S19MA01Q1
 *   public code:            PWC-5NS        = what students see
 */
const INTERNAL = /^([A-Z])(\d{2})MA0([1-3])Q(\d+[A-Z]?)(?:V(\d+)-(\d+))?$/i;
const PUBLIC = /^[A-Z0-9]{3}-[A-Z0-9]{3}$/i;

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

/** Accepts "P1-CH2", "P1 CH2", "P1-CH2-4" (lesson code) → "P1-CH2". */
export function chapterCodeFrom(value: string): string | null {
  const m = value.trim().match(/^([PSM])\s*([12])\s*[-_ ]?\s*CH\s*(\d+)/i);
  return m ? `${m[1].toUpperCase()}${m[2]}-CH${Number(m[3])}` : null;
}

/** "P1-CH7, P1-CH4; P1-CH3" → ["P1-CH7", "P1-CH4", "P1-CH3"] */
export function chapterCodesFrom(value: string): string[] {
  return [
    ...new Set(
      value
        .split(/[,;/\n]+/)
        .map((v) => chapterCodeFrom(v))
        .filter((v): v is string => Boolean(v)),
    ),
  ];
}

/**
 * Tidies a public code as someone might type it: "jda55t", "JDA 55T",
 * "jda-55t" → "JDA-55T". Returns null if it is not a public code.
 */
export function normalisePublicCode(raw: string): string | null {
  const s = raw.trim().toUpperCase().replace(/[^A-Z0-9]+/g, "");
  return s.length === 6 ? `${s.slice(0, 3)}-${s.slice(3)}` : null;
}

/** Splits a typed list of public codes (commas, spaces or new lines). */
export function publicCodesFrom(text: string): { codes: string[]; invalid: string[] } {
  const codes: string[] = [];
  const invalid: string[] = [];
  // Allow "JDA 55T" as one code: join a 3-character pair split by a space.
  const parts = text
    .toUpperCase()
    .replace(/\b([A-Z0-9]{3})\s+([A-Z0-9]{3})\b/g, "$1-$2")
    .split(/[\s,;]+/)
    .filter(Boolean);
  for (const part of parts) {
    const code = normalisePublicCode(part);
    if (!code) invalid.push(part);
    else if (!codes.includes(code)) codes.push(code);
  }
  return { codes, invalid };
}
