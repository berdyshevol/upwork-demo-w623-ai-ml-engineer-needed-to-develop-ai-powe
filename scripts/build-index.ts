/**
 * Builds data/index.json (vocabulary + IDF + passage embeddings) and prints the
 * score of every seeded example question plus the cross-course probes, so the
 * relevance threshold in lib/retrieval.ts can be set against real numbers.
 *
 * Run with: pnpm run index
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildVocabAndIdf, embed } from "../lib/embed";
import { K, RELEVANCE_THRESHOLD, retrieve } from "../lib/retrieval";
import type { Course, Passage, SearchIndex } from "../lib/types";

const root = join(import.meta.dirname, "..");
const corpus = JSON.parse(
  readFileSync(join(root, "data", "corpus.json"), "utf8"),
) as { courses: Course[]; passages: Passage[] };

const documents = corpus.passages.map((p) => `${p.docTitle} ${p.section} ${p.text}`);
const { vocab, idf } = buildVocabAndIdf(documents);

const index: SearchIndex = {
  dim: Object.keys(vocab).length,
  builtFrom: "data/corpus.json",
  vocab,
  idf,
  passages: corpus.passages.map((passage, i) => ({
    ...passage,
    embedding: embed(documents[i], vocab, idf),
  })),
};

writeFileSync(join(root, "data", "index.json"), JSON.stringify(index) + "\n");

console.log(
  `built index: ${index.passages.length} passages, ${index.dim} dims, threshold ${RELEVANCE_THRESHOLD}, k=${K}\n`,
);

let minOnTopic = 1;
let maxOffTopic = 0;

for (const course of corpus.courses) {
  console.log(`# ${course.title} (${course.id})`);
  for (const question of course.exampleQuestions) {
    const { hits, topScore } = retrieve(index, course.id, question);
    minOnTopic = Math.min(minOnTopic, topScore);
    const verdict = topScore >= RELEVANCE_THRESHOLD ? "answer" : "DECLINE";
    console.log(`  ${verdict.padEnd(8)} ${topScore.toFixed(3)}  ${question}`);
    for (const hit of hits) console.log(`             ${hit.score.toFixed(3)}  ${hit.id} ${hit.section}`);
  }
  console.log();
}

console.log("# cross-course probes (must DECLINE)");
const probes: { courseId: string; question: string }[] = [
  { courseId: "cell-bio", question: "What is the French Revolution's Reign of Terror?" },
  { courseId: "cell-bio", question: "What did the Congress of Vienna try to restore?" },
  { courseId: "euro-history", question: "What drives the proton gradient in the mitochondria?" },
  { courseId: "euro-history", question: "How does ATP synthase actually make ATP?" },
  { courseId: "cell-bio", question: "What is the best pizza topping in Chicago?" },
];
for (const probe of probes) {
  const { topScore } = retrieve(index, probe.courseId, probe.question);
  maxOffTopic = Math.max(maxOffTopic, topScore);
  const verdict = topScore >= RELEVANCE_THRESHOLD ? "LEAKED!" : "decline";
  console.log(`  ${verdict.padEnd(8)} ${topScore.toFixed(3)}  [${probe.courseId}] ${probe.question}`);
}

console.log("\n# follow-up condensation (must answer)");
const followUp = "why does that matter for ATP?";
const condensed = `What drives the proton gradient in the mitochondria? ${followUp}`;
const bare = retrieve(index, "cell-bio", followUp);
const withContext = retrieve(index, "cell-bio", condensed);
console.log(`  bare       ${bare.topScore.toFixed(3)}  ${bare.hits[0]?.id ?? "-"}`);
console.log(`  condensed  ${withContext.topScore.toFixed(3)}  ${withContext.hits[0]?.id ?? "-"} ${withContext.hits[0]?.section ?? ""}`);

console.log(
  `\nseparation: worst on-topic ${minOnTopic.toFixed(3)} vs best off-topic ${maxOffTopic.toFixed(3)} (threshold ${RELEVANCE_THRESHOLD})`,
);
if (minOnTopic <= RELEVANCE_THRESHOLD || maxOffTopic >= RELEVANCE_THRESHOLD) {
  console.error("THRESHOLD DOES NOT SEPARATE — retune before shipping.");
  process.exit(1);
}
