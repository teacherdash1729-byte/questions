"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { ALLOWED_EMAIL_DOMAINS } from "@/lib/supabase/env";

/** "Sign in with Microsoft": Harrow accounts are Microsoft 365. */
export function MicrosoftSignInButton({ next }: { next?: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signIn() {
    setLoading(true);
    setError(null);
    const supabase = createClient();
    const redirectTo = new URL("/auth/callback", window.location.origin);
    if (next) redirectTo.searchParams.set("next", next);

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "azure",
      options: {
        redirectTo: redirectTo.toString(),
        // Supabase needs the email address from Microsoft.
        scopes: "email",
        queryParams: {
          prompt: "select_account",
          // Sends pupils straight to the school's Microsoft sign-in page.
          ...(ALLOWED_EMAIL_DOMAINS.length === 1 ? { domain_hint: ALLOWED_EMAIL_DOMAINS[0] } : {}),
        },
      },
    });
    if (error) {
      setError(error.message);
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-stretch gap-3">
      <button
        type="button"
        onClick={signIn}
        disabled={loading}
        className="flex items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-5 py-3 text-base font-medium text-slate-800 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
      >
        <MicrosoftLogo />
        {loading ? "Opening Microsoft…" : "Sign in with Microsoft"}
      </button>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

function MicrosoftLogo() {
  return (
    <svg width="20" height="20" viewBox="0 0 21 21" aria-hidden="true">
      <rect x="1" y="1" width="9" height="9" fill="#F25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
      <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
      <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
    </svg>
  );
}
