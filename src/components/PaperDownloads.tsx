"use client";

import { useState } from "react";
import type { PDFDocument, PDFFont, PDFPage } from "pdf-lib";
import type { AssetKind } from "@/lib/admin";
import type { QuestionImages } from "@/lib/questionImages";

export type PaperQuestion = {
  number: number;
  code: string;
  marks: number | null;
  /** Parts that also have typed text, which the PDF cannot show. */
  hasText: Record<AssetKind, boolean>;
  images: QuestionImages;
};

const DOWNLOADS = [
  { key: "paper", label: "Question paper", parts: ["question"], file: "question-paper" },
  { key: "ms", label: "Mark scheme", parts: ["mark_scheme"], file: "mark-scheme" },
  { key: "ws", label: "Worked solutions", parts: ["solution"], file: "worked-solutions" },
  { key: "all", label: "All together", parts: ["question", "mark_scheme", "solution"], file: "paper-ms-ws" },
] as const satisfies readonly { key: string; label: string; parts: readonly AssetKind[]; file: string }[];

const PART_TITLE: Record<AssetKind, string> = {
  question: "Question paper",
  mark_scheme: "Mark scheme",
  solution: "Worked solutions",
};

/** Download the paper, mark scheme, worked solutions, or all three, as PDFs made in the browser. */
export function PaperDownloads({ title, questions }: { title: string; questions: PaperQuestion[] }) {
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  async function download(d: (typeof DOWNLOADS)[number]) {
    setError(null);
    setBusy((b) => new Set(b).add(d.key));
    try {
      const bytes = await buildPdf(title, questions, d.parts);
      const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `${slug(title)}-${d.file}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      console.error(e);
      setError(
        "The PDF could not be made. The image links may have expired: reload the page and try again.",
      );
    } finally {
      setBusy((b) => {
        const next = new Set(b);
        next.delete(d.key);
        return next;
      });
    }
  }

  return (
    <div className="rounded-xl border border-gold-300 bg-gold-100/40 p-3">
      <p className="mb-2 text-sm font-medium text-harrow-800">Download as PDF</p>
      <div className="flex flex-wrap gap-2">
        {DOWNLOADS.map((d) => {
          const running = busy.has(d.key);
          return (
            <button
              key={d.key}
              type="button"
              onClick={() => download(d)}
              disabled={running}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium disabled:cursor-wait disabled:opacity-60 ${
                d.key === "all"
                  ? "bg-harrow-700 text-white hover:bg-harrow-800"
                  : "border border-harrow-300 bg-white text-harrow-800 hover:bg-harrow-50"
              }`}
            >
              {running ? "Preparing…" : `⬇ ${d.label}`}
            </button>
          );
        })}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- PDF making

const PAGE: [number, number] = [595.28, 841.89]; // A4 in points
const MARGIN = 42;
const CONTENT_W = PAGE[0] - 2 * MARGIN;
const TOP = PAGE[1] - MARGIN;
const BOTTOM = MARGIN + 14; // room for the page footer
/** Largest size for an image, in points per pixel (about 150 dpi), so narrow images are not blown up. */
const MAX_SCALE = 72 / 150;

type Loaded = { bitmap: ImageBitmap; w: number; h: number };

async function buildPdf(title: string, questions: PaperQuestion[], parts: readonly AssetKind[]) {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  pdf.setTitle(title);
  pdf.setCreator("Harrow Hong Kong A-Level Maths Exam Style Question Bank");
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const navy = rgb(1 / 255, 24 / 255, 68 / 255);
  const grey = rgb(0.4, 0.42, 0.45);
  const gold = rgb(173 / 255, 153 / 255, 97 / 255);

  let page!: PDFPage;
  let y = TOP;
  const newPage = () => {
    page = pdf.addPage(PAGE);
    y = TOP;
  };
  const text = (s: string, x: number, size: number, f: PDFFont, color = navy) =>
    page.drawText(winAnsi(s), { x, y: y - size, size, font: f, color });
  const textRight = (s: string, size: number, f: PDFFont, color = navy) =>
    text(s, MARGIN + CONTENT_W - f.widthOfTextAtSize(winAnsi(s), size), size, f, color);

  const totalMarks = questions.reduce((n, q) => n + (q.marks ?? 0), 0);

  for (const part of parts) {
    newPage();
    text(title, MARGIN, 18, bold);
    y -= 26;
    const sub =
      part === "question"
        ? [PART_TITLE[part], `${questions.length} ${questions.length === 1 ? "question" : "questions"}`, totalMarks ? `${totalMarks} marks` : ""]
        : [PART_TITLE[part]];
    text(sub.filter(Boolean).join("  ·  "), MARGIN, 11, font, grey);
    y -= 19;
    page.drawLine({ start: { x: MARGIN, y }, end: { x: MARGIN + CONTENT_W, y }, thickness: 1.5, color: gold });
    y -= 16;

    const loaded = await Promise.all(questions.map((q) => Promise.all(q.images[part].map((i) => loadImage(i.url)))));
    const widest = Math.max(1, ...loaded.flat().map((i) => i.w));
    const scale = Math.min(MAX_SCALE, CONTENT_W / widest);

    for (const [qi, q] of questions.entries()) {
      const imgs = loaded[qi];
      const labelH = 22;
      const firstH = imgs.length ? Math.min(imgs[0].h * scale, TOP - BOTTOM - labelH) : 20;
      // Keep the "Question n" line with the start of the question.
      if (y - labelH - firstH < BOTTOM && y < TOP) newPage();

      text(`Question ${q.number}`, MARGIN, 12.5, bold);
      if (part === "question" && q.marks) textRight(`(${q.marks} ${q.marks === 1 ? "mark" : "marks"})`, 10.5, font, grey);
      y -= labelH;

      if (imgs.length === 0) {
        const note = q.hasText[part]
          ? "This part is typed text: see it on the website."
          : `${part === "question" ? "Question" : PART_TITLE[part]} not added yet.`;
        text(note, MARGIN, 10, font, grey);
        y -= 20;
      }
      for (const img of imgs) {
        await drawImage(pdf, img, scale, () => page, () => y, (v) => (y = v), newPage);
        img.bitmap.close();
      }
      y -= 14;
    }
  }

  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    const size = 8;
    const footer = `Page ${i + 1} of ${pages.length}`;
    p.drawText(winAnsi(title), { x: MARGIN, y: MARGIN - 14, size, font, color: grey });
    p.drawText(footer, { x: MARGIN + CONTENT_W - font.widthOfTextAtSize(footer, size), y: MARGIN - 14, size, font, color: grey });
  });

  return pdf.save();
}

/** Draws an image at the cursor, moving to new pages and splitting at white rows when it is too tall. */
async function drawImage(
  pdf: PDFDocument,
  img: Loaded,
  scale: number,
  page: () => PDFPage,
  getY: () => number,
  setY: (y: number) => void,
  newPage: () => void,
) {
  const fullPagePx = (TOP - BOTTOM) / scale;
  // Fits on what is left of this page, or on a fresh page: draw it whole.
  if (img.h * scale > getY() - BOTTOM && img.h <= fullPagePx && getY() < TOP) newPage();
  if (img.h * scale <= getY() - BOTTOM) {
    await place(pdf, img, 0, img.h, scale, page(), getY());
    setY(getY() - img.h * scale - 8);
    return;
  }
  // Taller than a page: cut it into slices, at blank rows where possible.
  const pixels = imagePixels(img);
  let from = 0;
  while (from < img.h) {
    const room = Math.floor((getY() - BOTTOM) / scale);
    if (room < 40) {
      newPage();
      continue;
    }
    const to = img.h - from <= room ? img.h : blankRowAbove(pixels, img.w, from + room, from + Math.floor(room * 0.6));
    await place(pdf, img, from, to, scale, page(), getY());
    setY(getY() - (to - from) * scale - 8);
    from = to;
    if (from < img.h) newPage();
  }
}

async function place(pdf: PDFDocument, img: Loaded, from: number, to: number, scale: number, page: PDFPage, y: number) {
  const h = to - from;
  const canvas = document.createElement("canvas");
  canvas.width = img.w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, img.w, h);
  ctx.drawImage(img.bitmap, 0, from, img.w, h, 0, 0, img.w, h);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not encode image"))), "image/jpeg", 0.92),
  );
  const jpg = await pdf.embedJpg(await blob.arrayBuffer());
  page.drawImage(jpg, { x: MARGIN, y: y - h * scale, width: img.w * scale, height: h * scale });
}

function imagePixels(img: Loaded) {
  const canvas = document.createElement("canvas");
  canvas.width = img.w;
  canvas.height = img.h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, img.w, img.h);
  ctx.drawImage(img.bitmap, 0, 0);
  return ctx.getImageData(0, 0, img.w, img.h).data;
}

/** The lowest all-white row between `min` and `row`, so a cut does not go through a line of text. */
function blankRowAbove(px: Uint8ClampedArray, w: number, row: number, min: number) {
  for (let r = row; r > min; r--) {
    let blank = true;
    for (let x = 0, i = r * w * 4; x < w; x++, i += 4) {
      if (px[i] < 235 || px[i + 1] < 235 || px[i + 2] < 235) {
        blank = false;
        break;
      }
    }
    if (blank) return r;
  }
  return row;
}

async function loadImage(url: string): Promise<Loaded> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Image ${res.status}`);
  const bitmap = await createImageBitmap(await res.blob());
  return { bitmap, w: bitmap.width, h: bitmap.height };
}

/** The built-in PDF fonts only cover Western characters. */
function winAnsi(s: string) {
  return s
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");
}

function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "question-paper";
}
