import type { Metadata, Viewport } from "next";
import { EB_Garamond, Geist } from "next/font/google";
import "katex/dist/katex.min.css";
import "./globals.css";
import { SITE_TITLE } from "@/lib/site";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const garamond = EB_Garamond({
  variable: "--font-garamond",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: {
    default: SITE_TITLE,
    template: "%s · Harrow Hong Kong A-Level Maths Exam Style Question Bank",
  },
  description: "Edexcel A-level Mathematics exam questions with mark schemes and worked solutions.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#011844",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className={`${geistSans.variable} ${garamond.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
