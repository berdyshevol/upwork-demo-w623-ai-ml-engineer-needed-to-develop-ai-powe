import { NextResponse } from "next/server";
import { courseById, INDEX } from "@/lib/courses";
import { K, RELEVANCE_THRESHOLD, condenseQuery, retrieve } from "@/lib/retrieval";
import type { RetrieveResponse } from "@/lib/types";

export const runtime = "nodejs";

type RetrieveRequest = {
  courseId?: string;
  question?: string;
  priorUserQuestions?: string[];
};

/**
 * Retrieval runs here rather than in the browser for two reasons: the index stays a
 * server-side asset instead of a 400KB client download, and the relevance floor —
 * the thing that decides whether the model is allowed to answer at all — is enforced
 * somewhere the client cannot reach past it.
 *
 * No API key is involved, so this route works for every visitor. Generation is the
 * client's job (see lib/llm.ts): the visitor's key goes browser -> provider and is
 * never seen by this server.
 */
export async function POST(request: Request): Promise<NextResponse> {
  let body: RetrieveRequest;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Malformed JSON body." }, { status: 400 });
  }

  const question = body.question?.trim();
  if (!question) {
    return NextResponse.json({ error: "A question is required." }, { status: 400 });
  }

  const course = courseById(body.courseId ?? "");
  if (!course) {
    return NextResponse.json(
      { error: `Unknown course: ${body.courseId ?? "(none)"}` },
      { status: 400 },
    );
  }

  const priorUserQuestions = (body.priorUserQuestions ?? [])
    .filter((q): q is string => typeof q === "string")
    .slice(-4);

  const startedAt = performance.now();
  const { query, condensed } = condenseQuery(question, priorUserQuestions);
  const { hits, topScore } = retrieve(INDEX, course.id, query);
  const retrievalMs = Math.round(performance.now() - startedAt);

  const declined = topScore < RELEVANCE_THRESHOLD;

  const response: RetrieveResponse = {
    // A declined turn hands back no passages at all: nothing above the floor means
    // nothing worth putting in a prompt, and the client cannot cite what it never got.
    hits: declined ? [] : hits,
    retrievalMs,
    k: K,
    threshold: RELEVANCE_THRESHOLD,
    topScore,
    condensedQuery: condensed,
    declined,
  };

  return NextResponse.json(response);
}
