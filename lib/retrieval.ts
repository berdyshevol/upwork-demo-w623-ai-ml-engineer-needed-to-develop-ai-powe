import { cosine, embed } from "./embed";
import type { Hit, SearchIndex } from "./types";

export const K = 3;

/**
 * Cosine floor below which we refuse to answer. Tuned against the seeded corpus by
 * `pnpm run index`, which prints the score of every example question and of the
 * cross-course probes. The gap is wide (on-topic questions land far above it,
 * questions aimed at the other course land near zero), so the exact value is not
 * load-bearing — but it is the single knob that decides "answer" vs "I don't know".
 */
export const RELEVANCE_THRESHOLD = 0.12;

const PRONOUNS =
  /\b(it|its|that|this|they|them|their|these|those|there|he|she|his|her)\b/i;

/**
 * A bare follow-up ("why does that matter?") has no retrievable content of its own —
 * embedding it alone returns noise and would trip the relevance floor. So we condense
 * it against the last thing the student asked before searching. This is the retrieval
 * half of conversational memory; the generation half is passing prior turns to the LLM.
 */
export function condenseQuery(
  question: string,
  priorUserQuestions: string[],
): { query: string; condensed: string | null } {
  const wordCount = question.trim().split(/\s+/).length;
  const needsContext = PRONOUNS.test(question) || wordCount < 6;
  const previous = priorUserQuestions.at(-1);

  if (!needsContext || !previous) return { query: question, condensed: null };

  const query = `${previous} ${question}`;
  return { query, condensed: query };
}

/**
 * Top-k by cosine, scoped to one course. The courseId filter is the entire
 * multi-tenant story at this size: passages from another course are never scored,
 * so they can never leak into a prompt. Swapping this file for a pgvector query
 * (`where course_id = $1 order by embedding <=> $2 limit 3`) changes nothing above it.
 */
export function retrieve(
  index: SearchIndex,
  courseId: string,
  query: string,
): { hits: Hit[]; topScore: number } {
  const queryVector = embed(query, index.vocab, index.idf);

  const hits = index.passages
    .filter((passage) => passage.courseId === courseId)
    .map(({ embedding, ...passage }) => ({
      ...passage,
      score: Math.round(cosine(queryVector, embedding) * 1e4) / 1e4,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, K);

  return { hits, topScore: hits[0]?.score ?? 0 };
}
