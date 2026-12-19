import { MathText } from "./MathText";

/** Shows text (Markdown + LaTeX), an image, or both. */
export function ContentBlock({
  text,
  imageUrl,
  alt,
}: {
  text: string | null;
  imageUrl: string | null | undefined;
  alt: string;
}) {
  if (!text && !imageUrl) {
    return <p className="italic text-slate-500">Not added yet.</p>;
  }
  return (
    <div className="space-y-4">
      {text && <MathText>{text}</MathText>}
      {imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- signed Supabase links, sizes unknown
        <img
          src={imageUrl}
          alt={alt}
          className="h-auto w-full max-w-3xl rounded-lg border border-slate-200 bg-white"
        />
      )}
    </div>
  );
}
