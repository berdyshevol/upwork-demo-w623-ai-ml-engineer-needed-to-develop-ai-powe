"use client";

import { useState } from "react";
import type { Diagnostics } from "@/lib/types";

const MODE_COPY: Record<Diagnostics["mode"], string> = {
  live: "live model",
  mock: "mock model",
  demo: "extractive",
};

/** Shows the retrieval decision, not a summary of it — every number the router acted on. */
export function DiagnosticsPanel({ diagnostics }: { diagnostics: Diagnostics }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="mt-3 border-t border-white/5 pt-2.5">
      <button
        data-testid="diagnostics-toggle"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex items-center gap-1.5 font-mono text-[11px] text-slate-500 transition hover:text-accent"
      >
        <span className={`transition-transform ${open ? "rotate-90" : ""}`}>›</span>
        diagnostics
        <span className="text-slate-600">
          · {diagnostics.retrievalMs}ms retrieval · k={diagnostics.k} ·{" "}
          {/* Nothing cleared the floor, so no generator ran — naming one here would
              claim work that never happened. */}
          {diagnostics.hits.length === 0 ? "declined" : MODE_COPY[diagnostics.mode]}
        </span>
      </button>

      {open && (
        <div
          data-testid="diagnostics-panel"
          className="mt-2.5 rounded-xl border border-line/60 bg-black/25 p-3 font-mono text-[11px]"
        >
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-4">
            <Stat label="retrieval">
              <span data-testid="diagnostics-retrieval-ms">
                {diagnostics.retrievalMs} ms
              </span>
            </Stat>
            <Stat label="generation">
              <span data-testid="diagnostics-generation-ms">
                {diagnostics.generationMs} ms
              </span>
            </Stat>
            <Stat label="k">
              <span data-testid="diagnostics-k">{diagnostics.k}</span>
            </Stat>
            <Stat label="floor">
              <span
                className={
                  diagnostics.topScore >= diagnostics.threshold
                    ? "text-emerald-400"
                    : "text-amber-400"
                }
              >
                {diagnostics.topScore.toFixed(3)} / {diagnostics.threshold}
              </span>
            </Stat>
          </dl>

          {diagnostics.condensedQuery && (
            <div className="mt-3 border-t border-white/5 pt-2.5">
              <div className="mb-1 text-slate-500">query rewritten against history</div>
              <div data-testid="diagnostics-condensed" className="text-accent">
                {diagnostics.condensedQuery}
              </div>
            </div>
          )}

          <div className="mt-3 border-t border-white/5 pt-2.5">
            <div className="mb-1.5 text-slate-500">
              {diagnostics.hits.length > 0
                ? "retrieved passages, by cosine similarity"
                : `nothing cleared the relevance floor — top match scored ${diagnostics.topScore.toFixed(3)}`}
            </div>
            {diagnostics.hits.map((hit) => (
              <div key={hit.id} className="flex items-baseline gap-2.5 py-0.5">
                <span data-testid="diagnostics-score" className="text-accent">
                  {hit.score.toFixed(3)}
                </span>
                <span className="text-slate-600">{hit.id}</span>
                <span className="truncate text-slate-400">{hit.section}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-slate-200">{children}</dd>
    </div>
  );
}
