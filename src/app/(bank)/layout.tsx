import { Header } from "@/components/Header";
import { APP_VERSION } from "@/lib/site";

// The Admin pages are not linked from here: admins open /admin by its URL.
export default function BankLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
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
