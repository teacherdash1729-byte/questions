import { MagnifiableImage } from "./MagnifiableImage";
import { MathText } from "./MathText";

export type ContentImage = { url: string; width?: number | null; height?: number | null };

/** Shows text (Markdown + LaTeX), page images, or both. */
export function ContentBlock({
  text,
  images,
  alt,
  lazy = false,
}: {
  text: string | null;
  images: ContentImage[];
  alt: string;
  lazy?: boolean;
}) {
  if (!text && images.length === 0) {
    return <p className="italic text-slate-500">Not added yet.</p>;
  }
  return (
    <div className="space-y-4">
      {text && <MathText>{text}</MathText>}
      {images.map((img, i) => (
        <MagnifiableImage
          key={img.url}
          src={img.url}
          alt={images.length > 1 ? `${alt}, page ${i + 1}` : alt}
          width={img.width ?? undefined}
          height={img.height ?? undefined}
          lazy={lazy}
        />
      ))}
    </div>
  );
}
