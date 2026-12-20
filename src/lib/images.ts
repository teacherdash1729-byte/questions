export const IMAGE_BUCKET = "question-images";

/**
 * Images live in a private Storage bucket. Pages link to them through
 * /img/<path>, which hands each signed-in student a fresh signed link when the
 * image is fetched. (Signed links put straight into the page stopped working
 * an hour after the page loaded, so mark schemes opened later never showed.)
 * Full https:// links are passed through unchanged.
 */
export function imageUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const clean = path.replace(/^\/+/, "");
  return `/img/${clean.split("/").map(encodeURIComponent).join("/")}`;
}
