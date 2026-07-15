import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "TutorRAG — grounded AI tutoring with citations",
  description:
    "A course-scoped RAG tutor: retrieval over two isolated course corpora, streamed answers fenced to the retrieved passages, and a citation for every claim.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-full antialiased">
        <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-5 py-6">
          <header className="mb-6 flex items-center justify-between gap-4">
            <Link href="/" className="group flex items-baseline gap-2.5">
              <span className="text-lg font-semibold tracking-tight text-white">
                TutorRAG
              </span>
              <span className="hidden text-xs text-slate-400 sm:inline">
                grounded answers, cited to the course
              </span>
            </Link>
            <nav className="flex items-center gap-1 text-sm">
              <Link
                href="/"
                className="rounded-lg px-3 py-1.5 text-slate-300 transition hover:bg-white/5 hover:text-white"
              >
                Tutor
              </Link>
              <Link
                href="/about"
                className="rounded-lg px-3 py-1.5 text-slate-300 transition hover:bg-white/5 hover:text-white"
              >
                About
              </Link>
            </nav>
          </header>
          <main className="flex-1">{children}</main>
          <footer className="mt-8 border-t border-white/5 pt-4 text-xs text-slate-500">
            A scope probe, not a product. Retrieval is real; the embedding model is
            local and lexical. Your API key stays in your browser.
          </footer>
        </div>
      </body>
    </html>
  );
}
