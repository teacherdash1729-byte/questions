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
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">
          Edexcel A-level Maths
        </p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Question Bank</h1>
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
