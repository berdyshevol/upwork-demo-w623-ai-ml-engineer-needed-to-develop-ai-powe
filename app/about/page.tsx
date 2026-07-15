import type { Metadata } from "next";
import Link from "next/link";
import { COURSES, INDEX } from "@/lib/courses";
import { K, RELEVANCE_THRESHOLD } from "@/lib/retrieval";

export const metadata: Metadata = {
  title: "Architecture — TutorRAG",
  description:
    "What is real and what is stubbed in this demo, and what the production path looks like.",
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8 pb-8">
      <section>
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Architecture
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          TutorRAG is one vertical slice of the proposed tutoring platform: a student
          asks a free-form question, and gets an answer built only from the selected
          course&apos;s material, with a citation behind every claim. It is a scope probe
          and a competence proof — not the product. This page says exactly which parts
          are load-bearing and which are cardboard, because a demo that blurs that line
          is worse than no demo.
        </p>
      </section>

      <section className="rounded-2xl border border-line bg-ink-soft/70 p-5">
        <h2 className="text-sm font-semibold text-white">The request path</h2>
        <ol className="mt-3 space-y-2.5 text-sm text-slate-300">
          {[
            ["Condense", "A follow-up like “why does that matter?” has no retrievable content of its own, so it is rewritten against the previous question before it is embedded."],
            ["Embed", `The query becomes a ${INDEX.dim}-dimension vector using the same local model that indexed the corpus at build time.`],
            ["Retrieve", `Cosine similarity against this course's passages only, top ${K}. The other course's passages are never scored.`],
            ["Gate", `If the best passage scores below ${RELEVANCE_THRESHOLD}, the question is declined here — before any model sees it.`],
            ["Generate", "The retrieved passages, prior turns, and the question go to the model. With no key, the passages are quoted instead."],
            ["Cite", "Markers in the answer resolve to the exact passages that were in the context window."],
          ].map(([step, detail], i) => (
            <li key={step} className="flex gap-3">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md bg-accent-deep/20 font-mono text-[10px] text-accent">
                {i + 1}
              </span>
              <span className="leading-relaxed">
                <span className="font-medium text-white">{step}.</span>{" "}
                <span className="text-slate-400">{detail}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <section
          data-testid="about-real"
          className="rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.04] p-5"
        >
          <h2 className="text-sm font-semibold text-emerald-300">What is real</h2>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300">
            <li>
              <strong className="text-white">Retrieval.</strong> Real vectors, real
              cosine similarity, real top-k ranking over {INDEX.passages.length} seeded
              passages. Scores in the diagnostics panel are the numbers the ranker
              actually used.
            </li>
            <li>
              <strong className="text-white">Tenant scoping.</strong> The course filter
              runs before scoring, so passages from another course are never candidates
              and cannot reach a prompt.
            </li>
            <li>
              <strong className="text-white">The relevance floor.</strong> Off-corpus
              questions are declined server-side, before generation. That is a gate, not
              a prompt instruction the model may ignore.
            </li>
            <li>
              <strong className="text-white">Grounding and citations.</strong> The model
              is handed the retrieved passages and nothing else; the markers resolve to
              those exact passages.
            </li>
            <li>
              <strong className="text-white">Streaming and memory.</strong> Real token
              streaming through the Vercel AI SDK; prior turns are sent with each request.
            </li>
          </ul>
        </section>

        <section
          data-testid="about-stubbed"
          className="rounded-2xl border border-amber-500/20 bg-amber-500/[0.04] p-5"
        >
          <h2 className="text-sm font-semibold text-amber-300">What is stubbed</h2>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300">
            <li>
              <strong className="text-white">The embedding model.</strong> Not neural. It
              is TF-IDF over a fixed vocabulary, computed locally, so the demo needs no
              key and no build-time API spend. It handles the seeded questions well and
              would miss paraphrases a real model catches.
            </li>
            <li>
              <strong className="text-white">The vector store.</strong> A JSON file and a
              loop, not a database. At 24 passages an index would be theatre.
            </li>
            <li>
              <strong className="text-white">The corpus.</strong> Hand-written passages
              committed as JSON. No upload, parsing, or chunking pipeline.
            </li>
            <li>
              <strong className="text-white">Persistence.</strong> Threads live in React
              state and die on reload. No database, no auth, no users.
            </li>
            <li>
              <strong className="text-white">Multi-tenancy.</strong> Corpus scoping only.
              No tenant tables, no row-level security.
            </li>
          </ul>
        </section>
      </div>

      <section
        data-testid="about-production"
        className="rounded-2xl border border-line bg-ink-soft/70 p-5"
      >
        <h2 className="text-sm font-semibold text-white">The production path</h2>
        <p className="mt-2 text-xs leading-relaxed text-slate-400">
          The point of shrinking it this way is that the seams are in the right places.
          Each stub is swapped behind an interface that already exists:
        </p>
        <div className="mt-3 overflow-hidden rounded-xl border border-line/60">
          <table className="w-full text-left text-xs">
            <thead className="bg-white/[0.03] text-slate-400">
              <tr>
                <th className="px-3 py-2 font-medium">Today</th>
                <th className="px-3 py-2 font-medium">In production</th>
                <th className="px-3 py-2 font-medium">What changes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-slate-300">
              {[
                ["Local TF-IDF vectors", "text-embedding-3-small or Voyage", "lib/embed.ts, then rebuild the index"],
                ["JSON file + cosine loop", "pgvector or Pinecone", "lib/retrieval.ts — the ANN query replaces the loop"],
                ["courseId filter", "Row-level security per tenant", "the filter moves into the query’s WHERE clause"],
                ["Committed passages", "Upload → parse → chunk → embed", "a new ingestion service; retrieval is untouched"],
                ["React state", "Postgres threads and messages", "a store behind the same Message type"],
                ["Visitor’s own key (BYOK)", "Server-held key with per-tenant quotas", "lib/llm.ts moves behind a route handler"],
              ].map(([today, prod, change]) => (
                <tr key={today}>
                  <td className="px-3 py-2 text-slate-400">{today}</td>
                  <td className="px-3 py-2 text-white">{prod}</td>
                  <td className="px-3 py-2 font-mono text-[11px] text-slate-500">
                    {change}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-slate-400">
          The retrieval interface is the whole point at this size: swapping the loop for
          a pgvector or Pinecone query changes one file and leaves the gate, the
          citations, and the UI untouched.
        </p>
      </section>

      <section className="rounded-2xl border border-line bg-ink-soft/70 p-5">
        <h2 className="text-sm font-semibold text-white">About your API key</h2>
        <p className="mt-2 text-xs leading-relaxed text-slate-400">
          This demo is public, so it cannot hold a key of its own — a public URL wired to
          someone&apos;s billing account is a liability, not a demo. Instead you bring
          your own: it is stored in your browser&apos;s localStorage and sent from your
          tab straight to the provider. It never reaches this app&apos;s server, is never
          logged, and clearing it in Settings deletes it. Everything except answer
          composition works without one.
        </p>
      </section>

      <section className="rounded-2xl border border-line bg-ink-soft/70 p-5">
        <h2 className="text-sm font-semibold text-white">Seeded courses</h2>
        <div className="mt-3 space-y-2.5">
          {COURSES.map((course) => (
            <div key={course.id} className="text-xs">
              <div className="font-medium text-white">{course.title}</div>
              <div className="text-slate-500">
                {course.description} ·{" "}
                {INDEX.passages.filter((p) => p.courseId === course.id).length} passages
              </div>
            </div>
          ))}
        </div>
        <Link
          href="/"
          className="mt-4 inline-block rounded-lg bg-accent-deep px-4 py-2 text-xs font-medium text-white transition hover:bg-sky-400"
        >
          Back to the tutor
        </Link>
      </section>
    </div>
  );
}
