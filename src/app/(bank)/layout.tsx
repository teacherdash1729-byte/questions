import { Header } from "@/components/Header";
import { isAdmin } from "@/lib/admin";
import { APP_VERSION } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

export default async function BankLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const [{ data }, admin] = await Promise.all([supabase.auth.getClaims(), isAdmin(supabase)]);
  const claims = data?.claims;
  const meta = (claims?.user_metadata ?? {}) as { full_name?: string; name?: string };

  return (
    <>
      <Header email={(claims?.email as string) ?? null} name={meta.full_name ?? meta.name ?? null} admin={admin} />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:py-8">{children}</main>
      <footer className="bg-harrow-800 py-5 text-xs text-harrow-200">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-x-3 gap-y-2 px-4 text-center">
          <span>Edexcel A-level Mathematics (9MA0) practice questions, following the</span>
          {/* eslint-disable-next-line @next/next/no-img-element -- small static logo */}
          <img src="/pearson-logo-white.png" alt="Pearson" width={400} height={120} className="h-5 w-auto" />
          <span>Edexcel textbooks</span>
          <span className="w-full text-harrow-300">Version {APP_VERSION}</span>
        </div>
      </footer>
    </>
  );
}
