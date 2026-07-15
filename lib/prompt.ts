import type { Hit } from "./types";

export const DECLINE_TEXT = "I don't have that in the course material.";

/**
 * The fence. The model is handed the retrieved passages and nothing else, and is told
 * in the plainest terms available that outside knowledge is off limits. This is only
 * half the guarantee: the harder half is that an off-corpus question never reaches the
 * model at all, because the relevance floor declines it before generation (see
 * lib/retrieval.ts). Prompting alone is a request; the floor is a gate.
 */
export function buildSystemPrompt(courseTitle: string, hits: Hit[]): string {
  const passages = hits
    .map((hit, i) => `[${i + 1}] ${hit.docTitle} — ${hit.section}\n${hit.text}`)
    .join("\n\n");

  return [
    `You are a tutor for the university course "${courseTitle}".`,
    "",
    "Answer the student's question using ONLY the numbered course passages below.",
    "Never use outside knowledge, even if you are confident it is correct.",
    "",
    "Rules:",
    `- Cite every substantive claim with its passage marker, like [1] or [2]. Use at least one.`,
    "- Put the marker straight after the claim it supports, not bunched at the end.",
    `- If the passages do not answer the question, reply exactly: ${DECLINE_TEXT}`,
    "- Be direct and concrete. Two or three short paragraphs at most.",
    "- Earlier turns are provided for context; resolve pronouns against them.",
    "",
    "Course passages:",
    "",
    passages,
  ].join("\n");
}

/**
 * The no-key answer: real retrieved passages, quoted rather than paraphrased, with real
 * citation markers. It is extractive, not generative, and the UI badges it as such —
 * the demo stays fully explorable without a key while being honest that no model ran.
 */
export function buildExtractiveAnswer(hits: Hit[]): string {
  const lead =
    hits.length === 1
      ? "One passage in this course covers that. Quoting it directly:"
      : `${hits.length === 2 ? "Two" : "Three"} passages in this course cover that. Quoting them directly:`;

  const body = hits
    .map((hit, i) => `${firstSentences(hit.text, 2)} [${i + 1}]`)
    .join("\n\n");

  return `${lead}\n\n${body}`;
}

/**
 * A sentence ends at .!? only when what follows starts a new sentence — whitespace then
 * a capital, or the end of the text. Splitting on the punctuation alone would cut
 * "about 2.5 ATP" into "about 2." and quote the corpus into nonsense.
 */
function firstSentences(text: string, count: number): string {
  const boundary = /[.!?]+(?=\s+["'(]?[A-Z]|\s*$)/g;
  const ends: number[] = [];

  for (let match = boundary.exec(text); match; match = boundary.exec(text)) {
    ends.push(match.index + match[0].length);
  }

  return text.slice(0, ends[count - 1] ?? text.length).trim();
}

/** Splits answer text into plain runs and citation markers for rendering. */
export type AnswerToken =
  | { kind: "text"; value: string }
  | { kind: "citation"; index: number };

export function tokenizeAnswer(text: string): AnswerToken[] {
  const tokens: AnswerToken[] = [];
  const pattern = /\[(\d{1,2})\]/g;
  let cursor = 0;

  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    if (match.index > cursor) {
      tokens.push({ kind: "text", value: text.slice(cursor, match.index) });
    }
    tokens.push({ kind: "citation", index: Number(match[1]) });
    cursor = match.index + match[0].length;
  }
  if (cursor < text.length) tokens.push({ kind: "text", value: text.slice(cursor) });

  return tokens;
}
