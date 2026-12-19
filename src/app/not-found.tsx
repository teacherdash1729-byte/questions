import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md flex-1 px-4 py-16 text-center">
      <h1 className="text-2xl font-bold">Not found</h1>
      <p className="mt-2 text-slate-600">That page or question does not exist.</p>
      <Link href="/" className="mt-6 inline-block text-harrow-600 hover:underline">
        Back to topics
      </Link>
    </main>
  );
}
