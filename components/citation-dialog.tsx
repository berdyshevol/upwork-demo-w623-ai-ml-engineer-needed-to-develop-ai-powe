"use client";

import { useEffect } from "react";
import type { Hit } from "@/lib/types";

/** The receipt. Whatever the model said, this is the text it was allowed to say it from. */
export function CitationDialog({
  hit,
  marker,
  onClose,
}: {
  hit: Hit;
  marker: number;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Source passage ${marker}`}
        data-testid="citation-dialog"
        className="w-full max-w-2xl rounded-2xl border border-line bg-ink-soft shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/5 p-5">
          <div className="min-w-0">
            <div className="mb-1.5 flex items-center gap-2">
              <span className="rounded-md bg-accent-deep/20 px-1.5 py-0.5 font-mono text-xs text-accent">
                [{marker}]
              </span>
              <span className="font-mono text-xs text-slate-500">
                {hit.id} · score {hit.score.toFixed(3)}
              </span>
            </div>
            <h2
              data-testid="citation-doc-title"
              className="truncate text-sm font-semibold text-white"
            >
              {hit.docTitle}
            </h2>
            <p data-testid="citation-section" className="mt-0.5 text-xs text-slate-400">
              {hit.section}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close source passage"
            className="shrink-0 rounded-lg px-2 py-1 text-slate-400 transition hover:bg-white/5 hover:text-white"
          >
            ✕
          </button>
        </div>
        <div className="p-5">
          <p className="text-sm leading-relaxed text-slate-200">{hit.text}</p>
          <p className="mt-4 border-t border-white/5 pt-3 text-xs text-slate-500">
            Retrieved from the selected course only. This passage was in the model&apos;s
            context window; nothing outside the retrieved set was.
          </p>
        </div>
      </div>
    </div>
  );
}
