export type Course = {
  id: string;
  title: string;
  description: string;
  exampleQuestions: string[];
};

export type Passage = {
  id: string;
  courseId: string;
  docTitle: string;
  section: string;
  text: string;
};

export type IndexedPassage = Passage & { embedding: number[] };

export type SearchIndex = {
  dim: number;
  builtFrom: string;
  vocab: Record<string, number>;
  idf: Record<string, number>;
  passages: IndexedPassage[];
};

/** A retrieved passage, carrying the score that got it here. */
export type Hit = Passage & { score: number };

export type Diagnostics = {
  retrievalMs: number;
  generationMs: number;
  k: number;
  topScore: number;
  threshold: number;
  /** Set when the raw question was rewritten against history before retrieval. */
  condensedQuery: string | null;
  hits: { id: string; section: string; score: number }[];
  mode: AnswerMode;
};

export type AnswerMode = "live" | "demo" | "mock";

export type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations: Hit[];
  diagnostics?: Diagnostics;
  declined?: boolean;
  streaming?: boolean;
  error?: string;
};

export type RetrieveResponse = {
  hits: Hit[];
  retrievalMs: number;
  k: number;
  threshold: number;
  topScore: number;
  condensedQuery: string | null;
  declined: boolean;
};
