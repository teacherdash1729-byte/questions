"use client";

import { useRef, useState } from "react";

const ZOOM = 2.5;
const MAX_LENS = 260; // lens diameter in px, smaller on narrow images

/**
 * A page image with a magnifying glass. Tap the 🔍 button, then drag a finger
 * (or move the mouse) over the image: a round lens shows that part enlarged,
 * just above the finger so it isn't hidden. Tap the button again to turn it off
 * and scroll as normal.
 */
export function MagnifiableImage({
  src: givenSrc,
  alt,
  width,
  height,
  lazy,
}: {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  lazy: boolean;
}) {
  const img = useRef<HTMLImageElement>(null);
  const [on, setOn] = useState(false);
  // If an image fails (a dropped connection, say), ask for it once more.
  const [retried, setRetried] = useState(false);
  const src = retried ? `${givenSrc}${givenSrc.includes("?") ? "&" : "?"}retry=1` : givenSrc;
  const [lens, setLens] = useState<{ x: number; y: number; w: number; h: number; touch: boolean } | null>(null);

  function move(e: React.PointerEvent) {
    if (!on || !img.current) return;
    const r = img.current.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    if (x < 0 || y < 0 || x > r.width || y > r.height) return setLens(null);
    setLens({ x, y, w: r.width, h: r.height, touch: e.pointerType !== "mouse" });
  }

  const LENS = lens ? Math.min(MAX_LENS, Math.round(lens.w * 0.8)) : MAX_LENS;
  // Above the finger on touch screens, centred on the pointer with a mouse.
  const lift = lens?.touch ? LENS * 0.75 : 0;

  return (
    <div className="relative max-w-3xl">
      {/* eslint-disable-next-line @next/next/no-img-element -- signed Supabase links */}
      <img
        ref={img}
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading={lazy ? "lazy" : "eager"}
        decoding="async"
        draggable={false}
        onError={() => !retried && setRetried(true)}
        onPointerDown={(e) => {
          if (!on) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          move(e);
        }}
        onPointerMove={move}
        onPointerUp={(e) => e.pointerType !== "mouse" && setLens(null)}
        onPointerLeave={() => setLens(null)}
        onPointerCancel={() => setLens(null)}
        className={`h-auto w-full rounded-lg bg-white select-none ${on ? "cursor-zoom-in touch-none ring-2 ring-gold-500" : ""}`}
      />
      <button
        type="button"
        onClick={() => {
          setOn((v) => !v);
          setLens(null);
        }}
        aria-pressed={on}
        title={on ? "Turn off the magnifier" : "Magnify: then drag over the image"}
        className={`absolute top-2 right-2 flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium shadow-sm ${on ? "border-harrow-700 bg-harrow-700 text-white" : "border-slate-300 bg-white/90 text-harrow-700 hover:bg-white"}`}
      >
        <span aria-hidden>🔍</span>
        {on ? "Done" : "Magnify"}
      </button>
      {on && lens && (
        <div
          aria-hidden
          className="pointer-events-none absolute z-20 rounded-full border-4 border-white bg-white shadow-[0_4px_18px_rgba(0,0,0,0.35)] ring-1 ring-harrow-700"
          style={{
            width: LENS,
            height: LENS,
            // Keep the lens on screen near the left and right edges.
            left: Math.min(Math.max(lens.x - LENS / 2, -8), lens.w - LENS + 8),
            top: lens.y - LENS / 2 - lift,
            backgroundImage: `url("${src}")`,
            backgroundRepeat: "no-repeat",
            backgroundSize: `${lens.w * ZOOM}px ${lens.h * ZOOM}px`,
            backgroundPosition: `${-(lens.x * ZOOM - LENS / 2)}px ${-(lens.y * ZOOM - LENS / 2)}px`,
          }}
        />
      )}
    </div>
  );
}
