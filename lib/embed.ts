/**
 * A tiny, fully local embedding model: sublinear-TF x IDF over a fixed vocabulary,
 * L2-normalised so cosine similarity is a plain dot product.
 *
 * It is deliberately NOT a neural embedding model. It is deterministic, needs no API
 * key, and costs nothing at build time — which is what lets this demo run on a public
 * URL without billing anyone. What it produces is what a real model produces: a dense
 * fixed-dimension float vector compared by cosine. Swapping in text-embedding-3-small
 * or Voyage means replacing `embed()` and re-running the index build; every caller
 * downstream (retrieval, scoring, threshold) stays byte-for-byte identical.
 */

const STOPWORDS = new Set([
  "a", "about", "above", "after", "again", "all", "also", "am", "an", "and", "any",
  "are", "as", "at", "be", "because", "been", "before", "being", "below", "between",
  "both", "but", "by", "can", "did", "do", "does", "doing", "done", "down", "during",
  "each", "few", "for", "from", "further", "had", "has", "have", "having", "how",
  "i", "if", "in", "into", "is", "it", "its", "itself", "just", "me", "more", "most",
  "my", "no", "nor", "not", "now", "of", "off", "on", "once", "only", "or", "other",
  "our", "out", "over", "own", "same", "she", "should", "so", "some", "still", "such",
  "than", "that", "the", "their", "them", "then", "there", "these", "they", "this",
  "those", "through", "to", "too", "under", "until", "up", "very", "was", "we",
  "were", "what", "when", "where", "which", "while", "who", "whom", "why", "will",
  "with", "would", "you", "your",
]);

/** Crude suffix stripping. Symmetric by construction: query and passage share it. */
function stem(input: string): string {
  let w = input;
  if (w.length > 4 && w.endsWith("ies")) w = w.slice(0, -3) + "y";
  else if (w.length > 4 && w.endsWith("sses")) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith("es") && !w.endsWith("ses")) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") && !w.endsWith("us")) {
    w = w.slice(0, -1);
  }
  if (w.length > 5 && w.endsWith("ing")) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith("ed")) w = w.slice(0, -2);
  if (w.length > 4 && w.endsWith("e")) w = w.slice(0, -1);
  return w;
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w))
    .map(stem)
    .filter((w) => w.length >= 2);
}

export type Vocab = Record<string, number>;
export type Idf = Record<string, number>;

export function buildVocabAndIdf(documents: string[]): { vocab: Vocab; idf: Idf } {
  const documentFrequency = new Map<string, number>();
  for (const doc of documents) {
    for (const term of new Set(tokenize(doc))) {
      documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1);
    }
  }

  const terms = [...documentFrequency.keys()].sort();
  const vocab: Vocab = {};
  const idf: Idf = {};
  terms.forEach((term, index) => {
    vocab[term] = index;
    const df = documentFrequency.get(term)!;
    idf[term] = round(Math.log(1 + documents.length / df));
  });
  return { vocab, idf };
}

/**
 * Terms outside the vocabulary are dropped: the space has no axis to place them on.
 * They still cost the query nothing, so an off-topic question simply lands near the
 * origin of every passage — which is exactly how the relevance floor catches it.
 */
export function embed(text: string, vocab: Vocab, idf: Idf): number[] {
  const dim = Object.keys(vocab).length;
  const vector = new Array<number>(dim).fill(0);

  const counts = new Map<number, number>();
  for (const term of tokenize(text)) {
    const index = vocab[term];
    if (index === undefined) continue;
    counts.set(index, (counts.get(index) ?? 0) + 1);
  }

  for (const [index, tf] of counts) {
    vector[index] = (1 + Math.log(tf)) * idf[termAt(vocab, index)];
  }

  return l2normalize(vector).map(round);
}

let reverseVocabCache: { vocab: Vocab; terms: string[] } | null = null;
function termAt(vocab: Vocab, index: number): string {
  if (reverseVocabCache?.vocab !== vocab) {
    const terms = new Array<string>(Object.keys(vocab).length);
    for (const [term, i] of Object.entries(vocab)) terms[i] = term;
    reverseVocabCache = { vocab, terms };
  }
  return reverseVocabCache.terms[index];
}

function l2normalize(vector: number[]): number[] {
  const norm = Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0));
  if (norm === 0) return vector;
  return vector.map((v) => v / norm);
}

/** Both operands arrive L2-normalised, so the dot product is already the cosine. */
export function cosine(a: number[], b: number[]): number {
  let sum = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) sum += a[i] * b[i];
  return sum;
}

function round(n: number): number {
  return Math.round(n * 1e4) / 1e4;
}
