import { Header } from "@/components/Header";
import { isAdmin } from "@/lib/admin";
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
      <footer className="bg-harrow-800 py-5 text-center text-xs text-harrow-200">
        Edexcel A-level Mathematics (9MA0) practice questions
      </footer>
    </>
  );
}
