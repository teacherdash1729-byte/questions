import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CodeSearch } from "@/components/CodeSearch";
import { normalisePublicCode } from "@/lib/codes";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Find a question" };

/** /find?q=JDA-55T → that question's page, or a message if there is none. */
export default async function FindPage({ searchParams }: PageProps<"/find">) {
  const sp = await searchParams;
  const typed = typeof sp.q === "string" ? sp.q.trim() : "";
  const code = typed ? normalisePublicCode(typed) : null;

  let message: string | null = null;
  if (typed && !code) {
    message = `“${typed}” is not a question code. Codes have six letters or numbers, like JDA-55T.`;
  } else if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("questions")
      .select("id")
      .eq("public_code", code)
      .maybeSingle<{ id: string }>();
    if (error) throw new Error(`Could not search for the question: ${error.message}`);
    if (data) redirect(`/question/${data.id}`);
    message = `No question has the code ${code}. Check the code and try again.`;
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold text-harrow-800 sm:text-3xl">Find a question</h1>
      <p className="text-slate-600">Type the code of a question, for example JDA-55T.</p>
      <CodeSearch defaultValue={typed} autoFocus />
      {message && (
        <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          {message}
        </p>
      )}
      <p className="text-sm text-slate-600">
        Need several questions together?{" "}
        <Link href="/create-paper" className="font-medium text-harrow-700 underline">
          Create a question paper
        </Link>
        .
      </p>
    </div>
  );
}
