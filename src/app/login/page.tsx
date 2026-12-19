import { SITE_TITLE } from "@/lib/site";
import type { Metadata } from "next";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { ALLOWED_EMAIL_DOMAINS } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  domain: `Only Harrow accounts can sign in. Please use your @${ALLOWED_EMAIL_DOMAINS.join(" or @")} school Google account.`,
  sign_in_failed: "Sign in did not finish. Please try again.",
  missing_code: "Sign in did not finish. Please try again.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : undefined;
  const error = typeof params.error === "string" ? ERRORS[params.error] : undefined;
  // The technical reason, shown small so a problem can be reported and fixed.
  const detail = typeof params.detail === "string" ? params.detail : undefined;

  return (
    <main className="flex flex-1 items-center justify-center bg-harrow-700 px-4 py-12">
      <div className="w-full max-w-sm rounded-2xl border-t-4 border-gold-500 bg-white p-8 shadow-sm">
        {/* eslint-disable-next-line @next/next/no-img-element -- static school logo */}
        <img
          src="/harrow-logo-navy.png"
          alt="Harrow International School Hong Kong"
          width={446}
          height={686}
          className="mx-auto mb-6 h-40 w-auto"
        />
        <h1 className="text-center text-2xl leading-snug font-semibold text-harrow-700">{SITE_TITLE}</h1>
        <p className="mt-3 text-slate-600">
          Exam questions with mark schemes and worked solutions. Sign in with your Harrow Hong Kong Google account to start practising.
        </p>
        {error && (
          <div className="mt-5 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            <p>{error}</p>
            {detail && <p className="mt-1 text-xs break-words opacity-80">Reason: {detail}</p>}
          </div>
        )}
        <div className="mt-6">
          <GoogleSignInButton next={next} />
        </div>
      </div>
    </main>
  );
}
