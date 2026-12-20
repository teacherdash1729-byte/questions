import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isEmailAllowed } from "@/lib/supabase/env";
import { IMAGE_BUCKET } from "@/lib/images";

/** How long each Supabase link works, and how long the browser may reuse it. */
const LINK_SECONDS = 60 * 60;
const BROWSER_CACHE_SECONDS = 50 * 60;

/**
 * /img/<storage path>: sends a signed-in student to a fresh signed link for an
 * image in the private bucket. Pages point here instead of at a signed link,
 * so an image never "expires" however long a page has been open.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const key = path.join("/");
  if (!key || path.some((p) => p === "" || p === "." || p === "..")) {
    return new NextResponse("Not found", { status: 404 });
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims || !isEmailAllowed(data.claims.email as string | undefined)) {
    return new NextResponse("Sign in first", { status: 401, headers: { "Cache-Control": "no-store" } });
  }

  const { data: signed, error } = await supabase.storage.from(IMAGE_BUCKET).createSignedUrl(key, LINK_SECONDS);
  if (error || !signed?.signedUrl) {
    return new NextResponse("Image not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  const response = NextResponse.redirect(signed.signedUrl, 302);
  response.headers.set("Cache-Control", `private, max-age=${BROWSER_CACHE_SECONDS}`);
  return response;
}
