# TutorRAG

## Live demo

https://upwork-demo-w623-ai-ml-engineer-nee.vercel.app


A course-scoped AI tutor: ask a free-form question about a course's material and get a
streaming answer built **only** from that course's seeded passages, with a citation
behind every claim that opens the exact source text.

One vertical slice of the proposed tutoring platform — a scope probe and a competence
proof, not the product.

## What it demonstrates

- **Grounded generation with real citations.** The model is handed the top-3 retrieved
  passages and nothing else. Inline `[1]`/`[2]` markers open the passage they came from,
  so any claim can be checked against its source in one click.
- **A refusal that is a gate, not a promise.** If no passage clears the relevance floor,
  the question is declined server-side *before* a model is ever called. Asking a Cell
  Biology course about the Reign of Terror returns "I don't have that in the course
  material" — because there was nothing to answer from, not because the prompt asked the
  model nicely.
- **Tenant-scoped retrieval.** Two courses, two isolated corpora. The course filter runs
  before scoring, so another course's passages are never candidates and can't reach a
  prompt. The same question declines under one course and answers under the other.
- **Conversational memory.** Prior turns are sent with each request, and a bare follow-up
  ("why does that matter?") is rewritten against the previous question before retrieval —
  otherwise it would embed to noise and trip the floor.
- **Diagnostics you can audit.** Every answer exposes retrieval latency, generation
  latency, k, the rewritten query, and the cosine score of each retrieved passage. Those
  are the numbers the ranker actually used.
- **BYOK.** The demo is public, so it holds no key of its own. Bring an Anthropic,
  OpenAI, or Google key; it stays in your browser's localStorage and goes from your tab
  straight to the provider. Without a key the tutor quotes the retrieved passages instead
  of composing an answer — retrieval, citations, and diagnostics are unaffected.

`/about` in the app is the honest inventory of what is real and what is stubbed.

## What is real vs. stubbed

Real: retrieval (vectors, cosine, top-k), the course scoping, the relevance floor, the
grounding fence, streaming, and citation resolution.

Stubbed: the **embedding model** is local TF-IDF over a fixed vocabulary, not neural — it
keeps the demo free of build-time API spend and handles the seeded questions well, but
would miss paraphrases a real model catches. The **vector store** is a JSON file and a
loop (at 24 passages, an index would be theatre). No upload pipeline, no persistence, no
auth.

Each stub sits behind an interface that already exists: swapping the loop for pgvector or
Pinecone is one file (`lib/retrieval.ts`) and leaves the gate, the citations, and the UI
untouched.

## Run locally

```bash
pnpm install
pnpm dev            # http://localhost:3000
```

No API key or env var is needed — the app is fully explorable without one. To enable live
answers, open **Settings** in the app and paste your own provider key.

```bash
pnpm build          # production build
pnpm test           # Playwright acceptance suite (stubs the LLM; needs no key)
pnpm run index      # rebuild data/index.json and print the threshold separation report
```

`pnpm run index` re-embeds `data/corpus.json` and reports the score of every seeded
question against the cross-course probes. It exits non-zero if the relevance threshold
stops separating on-topic from off-topic questions — edit the corpus and it tells you
whether the gate still holds.

## Layout

| Path | Role |
|---|---|
| `data/corpus.json` | The two seeded course corpora, 12 passages each |
| `data/index.json` | Built artifact: vocabulary, IDF weights, passage embeddings |
| `lib/embed.ts` | The local embedding model — swap this for a real one |
| `lib/retrieval.ts` | Cosine top-k, the course filter, the relevance floor, query condensing |
| `lib/prompt.ts` | The grounding fence and the no-key extractive answer |
| `lib/llm.ts` | BYOK provider resolution (Anthropic / OpenAI / Google / mock) |
| `app/api/retrieve/route.ts` | Retrieval + the decline decision. No key involved |
| `components/tutor-chat.tsx` | Thread, streaming, course switching, citations |
| `tests/acceptance.spec.ts` | One test per acceptance criterion |

## Tech

Next.js (App Router), TypeScript strict, Tailwind, Vercel AI SDK, Playwright. Deployed on
Vercel.
