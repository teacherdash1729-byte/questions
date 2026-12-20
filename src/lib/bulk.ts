import type { AssetKind } from "./admin";

/**
 * Bulk upload: match image files to questions by file name, and read the
 * spreadsheet of question details.
 *
 * File names (either code style):
 *   S19MA01Q1v1-2.png        question (no suffix)
 *   S19MA01Q1v1-2_MS.png     mark scheme
 *   S19MA01Q1v1-2_WS.png     worked solution (or _WS_p1, _WS_p2 … for more pages)
 *   PWC-5NS.png, PWC-5NS_MS.png, PWC-5NS_WS_p2.png   same with public codes
 * Words like _Q, _Question, _MarkScheme, _Solution also work, and a file with
 * no suffix inside a "mark_schemes" or "worked_solutions" folder counts as that part.
 */
const FILE =
  /^(.+?)(?:[\s_.-]+(q|qp|questions?|ms|mark[\s_-]?schemes?|ws|sol|soln|solutions?|worked[\s_-]?solutions?))?(?:[\s_.-]*(?:p|page)[\s_.-]*(\d+)|[\s_.-]*\((\d+)\))?\.(png|jpe?g|webp|pdf)$/i;

export type MatchedFile = { file: File; code: string; kind: AssetKind; page: number };

function kindFromWord(word: string | undefined): AssetKind | null {
  if (!word) return null;
  const w = word.toLowerCase().replace(/[\s_-]/g, "");
  if (w === "ms" || w.startsWith("mark")) return "mark_scheme";
  if (w === "ws" || w.startsWith("sol") || w.startsWith("worked")) return "solution";
  return "question";
}

function kindFromFolder(path: string): AssetKind | null {
  const folders = path.toLowerCase().split("/").slice(0, -1).join("/");
  if (/mark[\s_-]?schemes?/.test(folders)) return "mark_scheme";
  if (/worked[\s_-]?solutions?|solutions?/.test(folders)) return "solution";
  if (/questions?/.test(folders)) return "question";
  return null;
}

export function matchFileName(file: File): MatchedFile | null {
  if (file.name.startsWith(".")) return null;
  const m = file.name.match(FILE);
  if (!m) return null;
  const [, code, word, pageA, pageB] = m;
  const path = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
  const kind = kindFromWord(word) ?? kindFromFolder(path) ?? "question";
  return { file, code: code.trim(), kind, page: Number(pageA ?? pageB ?? 1) };
}

/** Minimal CSV reader (handles quotes, commas and new lines inside quotes). */
export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === "," || c === "\t") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

/** Spreadsheet column names → our field names (case, spaces and symbols ignored). */
const HEADER_ALIASES: Record<string, string> = {
  publiccode: "public_code",
  public: "public_code",
  internalcode: "internal_code",
  internal: "internal_code",
  hiddencode: "internal_code",
  variantcode: "internal_code",
  parentquestion: "parent_code",
  parentcode: "parent_code",
  parent: "parent_code",
  originalcode: "parent_code",
  varianttype: "variant_type",
  type: "variant_type",
  paper: "paper",
  marks: "marks",
  mark: "marks",
  chapterrefs: "chapters",
  chapters: "chapters",
  chapter: "chapters",
  session: "session",
  title: "title",
  difficulty: "difficulty",
};

export type SheetRow = Record<string, string>;

/** Turns rows (first row = headers) into objects keyed by our field names. */
export function rowsToObjects(rows: unknown[][]): SheetRow[] {
  const nonEmpty = rows.filter((r) => r.some((c) => String(c ?? "").trim()));
  if (nonEmpty.length === 0) return [];
  const headers = nonEmpty[0].map((h) => {
    const k = String(h ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "");
    // "Chapter 1", "Chapter 2", "Chapter refs 2"… all feed the chapters list.
    if (k.startsWith("chapter")) return "chapters";
    return HEADER_ALIASES[k] ?? k;
  });
  return nonEmpty.slice(1).map((r) => {
    const row: SheetRow = {};
    headers.forEach((h, i) => {
      const v = cellText(r[i]);
      if (h === "chapters") row.chapters = [row.chapters, v].filter(Boolean).join(", ");
      else row[h] = v;
    });
    return row;
  });
}

function cellText(v: unknown): string {
  if (v == null) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v).trim();
}

/** Reads a .xlsx (the "Variants" sheet, or the first one) or a .csv file. */
export async function readSpreadsheet(file: File): Promise<SheetRow[]> {
  if (file.name.toLowerCase().endsWith(".csv")) {
    return rowsToObjects(parseCsvRows(await file.text()));
  }
  const { default: readXlsxFile } = await import("read-excel-file/browser");
  const sheets = await readXlsxFile(file);
  const sheet = sheets.find((s) => s.sheet.trim().toLowerCase() === "variants") ?? sheets[0];
  return sheet ? rowsToObjects(sheet.data as unknown[][]) : [];
}
