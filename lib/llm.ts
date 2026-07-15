import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModelV4StreamPart } from "@ai-sdk/provider";
import type { LanguageModel } from "ai";
import { simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import type { ByokConfig } from "./byok";

/**
 * Resolves the visitor's saved {provider, apiKey, model} into an AI SDK model.
 *
 * Everything here runs in the browser, on purpose. The AI SDK providers issue plain
 * fetch calls, so the request goes browser -> provider directly and the key never
 * touches this app's server. That is the whole point of BYOK: a public demo cannot be
 * allowed to bill its author, and a key that never leaves the visitor's tab cannot be
 * logged, leaked, or subpoenaed from us.
 *
 * Note on `dangerouslyAllowBrowser`: that flag belongs to the official vendor SDKs, not
 * to the AI SDK providers, which have no such option because they never guard against
 * browser use in the first place. The real gate is CORS, and Anthropic's is opened by
 * the `anthropic-dangerous-direct-browser-access` header below — the exact equivalent.
 */
export function resolveModel(config: ByokConfig): LanguageModel {
  switch (config.provider) {
    case "mock":
      return mockModel();

    case "anthropic":
      return createAnthropic({
        apiKey: config.apiKey,
        headers: { "anthropic-dangerous-direct-browser-access": "true" },
      })(config.model);

    case "openai":
      return createOpenAI({ apiKey: config.apiKey })(config.model);

    case "google":
      return createGoogleGenerativeAI({ apiKey: config.apiKey })(config.model);
  }
}

const MOCK_ANSWER =
  "Working only from the retrieved course passages: the first passage carries the " +
  "claim this answer rests on [1], and the second supplies the supporting detail [2]. " +
  "(You are seeing the deterministic mock model the test suite pins against. Choose a " +
  "real provider in Settings for a live answer.)";

/**
 * A canned model that still travels the genuine streamText path — same provider
 * interface, same chunking, same UI plumbing as Anthropic or OpenAI. Tests therefore
 * exercise the real streaming and citation code rather than a bypass around it.
 */
function mockModel(): LanguageModel {
  const chunks: LanguageModelV4StreamPart[] = [
    { type: "text-start", id: "0" },
    ...MOCK_ANSWER.split(/(?<= )/).map(
      (delta): LanguageModelV4StreamPart => ({ type: "text-delta", id: "0", delta }),
    ),
    { type: "text-end", id: "0" },
    {
      type: "finish",
      finishReason: { unified: "stop", raw: "stop" },
      usage: {
        inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 },
        outputTokens: { total: 0, text: 0, reasoning: 0 },
      },
    },
  ];

  return new MockLanguageModelV4({
    doStream: async () => ({
      stream: simulateReadableStream({ chunks, chunkDelayInMs: 12, initialDelayInMs: 40 }),
    }),
  });
}
