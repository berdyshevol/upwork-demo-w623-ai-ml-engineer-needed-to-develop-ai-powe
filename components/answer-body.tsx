"use client";

import { Fragment } from "react";
import { tokenizeAnswer } from "@/lib/prompt";
import type { Hit } from "@/lib/types";

/**
 * Renders `[1]`-style markers as buttons that open the passage behind them. A marker
 * pointing outside the retrieved set (a model can invent `[7]` when it was handed three
 * passages) renders as inert text rather than a dead button — the claim is still
 * uncited, and the reader can see that it is.
 */
export function AnswerBody({
  content,
  citations,
  streaming,
  onOpenCitation,
}: {
  content: string;
  citations: Hit[];
  streaming: boolean;
  onOpenCitation: (hit: Hit, marker: number) => void;
}) {
  const tokens = tokenizeAnswer(content);

  return (
    <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-100">
      {tokens.map((token, i) => {
        if (token.kind === "text") return <Fragment key={i}>{token.value}</Fragment>;

        const hit = citations[token.index - 1];
        if (!hit) {
          return (
            <span key={i} className="font-mono text-xs text-slate-500">
              [{token.index}]
            </span>
          );
        }

        return (
          <button
            key={i}
            data-testid="citation-chip"
            onClick={() => onOpenCitation(hit, token.index)}
            title={`${hit.docTitle} — ${hit.section}`}
            className="mx-0.5 rounded-md border border-accent-deep/40 bg-accent-deep/15 px-1.5 py-px align-baseline font-mono text-[11px] text-accent transition hover:border-accent hover:bg-accent-deep/30"
          >
            [{token.index}]
          </button>
        );
      })}
      {streaming && <span className="caret" aria-hidden="true" />}
    </div>
  );
}
