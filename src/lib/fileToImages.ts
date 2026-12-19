"use client";

/**
 * Turns an uploaded file into web-ready page images, in the browser:
 *  - a PDF becomes one image per page (WebP, about 1400px wide),
 *  - an image (PNG, JPG, WebP) is kept at its size (up to 1700px wide).
 * Everything is saved as WebP (PNG if the browser can't make WebP).
 * Blank margins around the content are trimmed, so an A4 page shows its
 * question large on a phone instead of with half a page of white space.
 */

export type PageImage = { blob: Blob; ext: string; width: number; height: number };

const TARGET_WIDTH = 1400; // PDF pages are drawn at this width
const MAX_WIDTH = 1700; // larger images are scaled down to this
const PAD = 24;

export async function fileToImages(file: File): Promise<PageImage[]> {
  const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (isPdf) return pdfToImages(file);

  // Images: trim the blank space above and below, then save as WebP,
  // which is much smaller than a full A4 PNG and loads faster on phones.
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, MAX_WIDTH / bitmap.width);
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const trimmed = trimWhitespace(canvas);
  if (!trimmed) return [];
  return [await canvasToImage(trimmed)];
}

async function pdfToImages(file: File): Promise<PageImage[]> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const pdf = await task.promise;
  const pages: PageImage[] = [];
  try {
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: TARGET_WIDTH / base.width });

      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      await page.render({ canvas, viewport, background: "white" }).promise;

      const trimmed = trimWhitespace(canvas);
      if (!trimmed) continue; // blank page
      pages.push(await canvasToImage(trimmed));
      page.cleanup();
    }
  } finally {
    await task.destroy();
  }
  return pages;
}

/** Crops the white margins around the content (keeps a small border). */
function trimWhitespace(canvas: HTMLCanvasElement): HTMLCanvasElement | null {
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const { width, height } = canvas;
  const data = ctx.getImageData(0, 0, width, height).data;
  const ink = (i: number) => data[i] < 235 || data[i + 1] < 235 || data[i + 2] < 235;

  let top = height, bottom = -1, left = width, right = -1;
  for (let y = 0; y < height; y++) {
    const row = y * width * 4;
    for (let x = 0; x < width; x++) {
      if (ink(row + x * 4)) {
        if (y < top) top = y;
        bottom = y;
        if (x < left) left = x;
        if (x > right) right = x;
      }
    }
  }
  if (bottom < 0) return null; // blank

  const x0 = Math.max(0, left - PAD);
  const x1 = Math.min(width, right + 1 + PAD);
  const y0 = Math.max(0, top - PAD);
  const y1 = Math.min(height, bottom + 1 + PAD);
  const out = document.createElement("canvas");
  out.width = x1 - x0;
  out.height = y1 - y0;
  const octx = out.getContext("2d")!;
  octx.fillStyle = "#fff";
  octx.fillRect(0, 0, out.width, out.height);
  octx.drawImage(canvas, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

async function canvasToImage(canvas: HTMLCanvasElement): Promise<PageImage> {
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not make image"))), "image/webp", 0.9),
  );
  // Browsers that can't make WebP fall back to PNG.
  const ext = blob.type === "image/webp" ? "webp" : "png";
  return { blob, ext, width: canvas.width, height: canvas.height };
}
