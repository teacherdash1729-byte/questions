import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isEmailAllowed } from "@/lib/supabase/env";

/** Google sends the student back here after they pick their account. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));

  if (!code) {
    // Supabase or Google sent an error instead of a code; pass the reason on.
    const reason =
      searchParams.get("error_description") ?? searchParams.get("error") ?? "No sign-in code returned";
    console.error("Auth callback without code:", reason);
    return loginError(origin, "missing_code", reason);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    console.error("Auth code exchange failed:", error.code, error.message);
    return loginError(origin, "sign_in_failed", error.message);
  }

  if (!isEmailAllowed(data.user?.email)) {
    await supabase.auth.signOut();
    return NextResponse.redirect(`${origin}/login?error=domain`);
  }

  return NextResponse.redirect(`${origin}${next}`);
}

function loginError(origin: string, kind: string, detail: string) {
  const url = new URL("/login", origin);
  url.searchParams.set("error", kind);
  url.searchParams.set("detail", detail.slice(0, 200));
  return NextResponse.redirect(url);
}

/** Only allow redirects to paths on this site. */
function safeNext(next: string | null) {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return "/";
  return next;
}
