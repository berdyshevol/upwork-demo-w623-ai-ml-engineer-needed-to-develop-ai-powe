"use client";

import { streamText } from "ai";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnswerBody } from "@/components/answer-body";
import { CitationDialog } from "@/components/citation-dialog";
import { DiagnosticsPanel } from "@/components/diagnostics-panel";
import { SettingsDialog } from "@/components/settings-dialog";
import { type ByokConfig, clearByok, loadByok, saveByok } from "@/lib/byok";
import { resolveModel } from "@/lib/llm";
import { DECLINE_TEXT, buildExtractiveAnswer, buildSystemPrompt } from "@/lib/prompt";
import type {
  AnswerMode,
  Course,
  Diagnostics,
  Hit,
  Message,
  RetrieveResponse,
} from "@/lib/types";

const BYOK_HINT =
  "Choose a provider and paste your API key in Settings to enable live AI.";

export function TutorChat({ courses }: { courses: Course[] }) {
  const [courseId, setCourseId] = useState(courses[0].id);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [byok, setByok] = useState<ByokConfig | null>(null);
  const [byokLoaded, setByokLoaded] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [openCitation, setOpenCitation] = useState<{ hit: Hit; marker: number } | null>(
    null,
  );

  const course = courses.find((c) => c.id === courseId)!;

  /**
   * Bumped whenever the thread is thrown away. An in-flight answer checks it before
   * every patch, so a stream started under the old course can never bleed tokens into
   * the new one's thread.
   */
  const sessionRef = useRef(0);
  const idRef = useRef(0);
  const threadRef = useRef<HTMLDivElement>(null);
  const nextId = () => `m${++idRef.current}`;

  useEffect(() => {
    setByok(loadByok());
    setByokLoaded(true);
  }, []);

  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight });
  }, [messages]);

  const patch = useCallback((id: string, fn: (message: Message) => Message) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? fn(m) : m)));
  }, []);

  function switchCourse(nextCourseId: string) {
    sessionRef.current += 1;
    setCourseId(nextCourseId);
    setMessages([]);
    setInput("");
    setBusy(false);
  }

  async function submit(rawQuestion: string) {
    const question = rawQuestion.trim();
    if (!question || busy) return;

    const session = sessionRef.current;
    const alive = () => sessionRef.current === session;
    const assistantId = nextId();

    const priorUserQuestions = messages
      .filter((m) => m.role === "user")
      .map((m) => m.content);
    const history = messages
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }) as const);

    setInput("");
    setBusy(true);
    setMessages((prev) => [
      ...prev,
      { id: nextId(), role: "user", content: question, citations: [] },
      { id: assistantId, role: "assistant", content: "", citations: [], streaming: true },
    ]);

    try {
      const response = await fetch("/api/retrieve", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ courseId, question, priorUserQuestions }),
      });
      if (!response.ok) throw new Error(`retrieval failed (${response.status})`);

      const result: RetrieveResponse = await response.json();
      if (!alive()) return;

      let mode: AnswerMode = byok ? (byok.provider === "mock" ? "mock" : "live") : "demo";
      const diagnostics: Diagnostics = {
        retrievalMs: result.retrievalMs,
        generationMs: 0,
        k: result.k,
        topScore: result.topScore,
        threshold: result.threshold,
        condensedQuery: result.condensedQuery,
        hits: result.hits.map((h) => ({ id: h.id, section: h.section, score: h.score })),
        mode,
      };

      // Nothing cleared the floor, so no model is asked to improvise over an empty
      // context. Declining is the feature, not a failure path.
      if (result.declined) {
        patch(assistantId, (m) => ({
          ...m,
          content: DECLINE_TEXT,
          declined: true,
          streaming: false,
          diagnostics,
        }));
        return;
      }

      patch(assistantId, (m) => ({ ...m, citations: result.hits }));

      let text = "";
      const onDelta = (delta: string) => {
        text += delta;
        patch(assistantId, (m) => ({ ...m, content: text }));
      };

      const startedAt = performance.now();
      let error: string | undefined;

      try {
        if (byok) {
          await streamFromModel(byok, course.title, result.hits, history, question, onDelta, alive);
        } else {
          await streamExtractive(result.hits, onDelta, alive);
        }
      } catch (cause) {
        // The key is wrong, the provider is down, or CORS bit us. Say so plainly and
        // fall back to the extractive answer rather than leaving a dead bubble.
        if (!alive()) return;
        text = "";
        mode = "demo";
        patch(assistantId, (m) => ({ ...m, content: "" }));
        error = `${byok?.provider ?? "model"} call failed: ${describe(cause)} — falling back to quoted passages.`;
        await streamExtractive(result.hits, onDelta, alive);
      }

      if (!alive()) return;
      patch(assistantId, (m) => ({
        ...m,
        streaming: false,
        error,
        diagnostics: {
          ...diagnostics,
          mode,
          generationMs: Math.round(performance.now() - startedAt),
        },
      }));
    } catch (cause) {
      if (!alive()) return;
      patch(assistantId, (m) => ({
        ...m,
        streaming: false,
        content: "Something went wrong before retrieval finished.",
        error: describe(cause),
      }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[19rem_1fr]">
      <aside className="space-y-4">
        <section className="rounded-2xl border border-line bg-ink-soft/70 p-4">
          <label
            htmlFor="course"
            className="mb-1.5 block text-xs font-medium text-slate-400"
          >
            Course
          </label>
          <select
            id="course"
            data-testid="course-selector"
            value={courseId}
            onChange={(event) => switchCourse(event.target.value)}
            className="w-full rounded-lg border border-line bg-ink px-3 py-2 text-sm text-white outline-none focus:border-accent-deep"
          >
            {courses.map((option) => (
              <option key={option.id} value={option.id}>
                {option.title}
              </option>
            ))}
          </select>
          <p className="mt-2 text-xs leading-relaxed text-slate-500">
            {course.description}
          </p>
          <p className="mt-2 border-t border-white/5 pt-2 text-[11px] leading-relaxed text-slate-500">
            Each course has its own corpus. Retrieval is scoped to the one selected —
            ask this course about the other one&apos;s material and it will say so.
          </p>
        </section>

        <section className="rounded-2xl border border-line bg-ink-soft/70 p-4">
          <h2 className="mb-2.5 text-xs font-medium text-slate-400">Try asking</h2>
          <div className="space-y-1.5">
            {course.exampleQuestions.map((question, i) => (
              <button
                key={question}
                data-testid={`example-question-${i}`}
                onClick={() => setInput(question)}
                className="w-full rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2 text-left text-xs leading-snug text-slate-300 transition hover:border-accent-deep/50 hover:bg-accent-deep/10 hover:text-white"
              >
                {question}
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-ink-soft/70 p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-xs font-medium text-slate-400">Model</h2>
            <button
              data-testid="settings-open"
              onClick={() => setSettingsOpen(true)}
              className="rounded-lg border border-line px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-accent-deep hover:text-white"
            >
              Settings
            </button>
          </div>
          {byokLoaded && !byok && (
            <p data-testid="byok-hint" className="text-[11px] leading-relaxed text-amber-300/80">
              {BYOK_HINT}
            </p>
          )}
          {byok && (
            <p className="font-mono text-[11px] leading-relaxed text-emerald-300/80">
              {byok.provider} · {byok.model}
            </p>
          )}
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
            Without a key the tutor quotes the retrieved passages instead of composing an
            answer. Retrieval, citations, and diagnostics are unaffected.
          </p>
        </section>
      </aside>

      <section className="flex min-h-[34rem] flex-col rounded-2xl border border-line bg-ink-soft/40">
        <div ref={threadRef} className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 && <EmptyState courseTitle={course.title} />}

          {messages.map((message) =>
            message.role === "user" ? (
              <div key={message.id} className="flex justify-end">
                <div
                  data-testid="message-user"
                  className="max-w-[85%] rounded-2xl rounded-br-sm bg-accent-deep/20 px-3.5 py-2.5 text-sm text-slate-100"
                >
                  {message.content}
                </div>
              </div>
            ) : (
              <div
                key={message.id}
                data-testid="message-assistant"
                className="max-w-[92%] rounded-2xl rounded-bl-sm border border-line/70 bg-ink-soft/80 px-3.5 py-3"
              >
                <ModeBadge message={message} byok={byok} />

                {message.declined ? (
                  <p className="text-sm leading-relaxed text-amber-200/90">
                    {message.content}
                  </p>
                ) : (
                  <AnswerBody
                    content={message.content}
                    citations={message.citations}
                    streaming={!!message.streaming}
                    onOpenCitation={(hit, marker) => setOpenCitation({ hit, marker })}
                  />
                )}

                {message.error && (
                  <p className="mt-2 rounded-lg border border-rose-500/25 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-200">
                    {message.error}
                  </p>
                )}

                {message.diagnostics && (
                  <DiagnosticsPanel diagnostics={message.diagnostics} />
                )}

                <span data-done={String(!message.streaming)} className="sr-only">
                  {message.streaming ? "Answer streaming" : "Answer complete"}
                </span>
              </div>
            ),
          )}
        </div>

        <form
          className="flex gap-2 border-t border-white/5 p-3"
          onSubmit={(event) => {
            event.preventDefault();
            void submit(input);
          }}
        >
          <input
            data-testid="chat-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={`Ask about ${course.title}…`}
            aria-label={`Ask a question about ${course.title}`}
            className="flex-1 rounded-xl border border-line bg-ink px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-slate-600 focus:border-accent-deep"
          />
          <button
            data-testid="chat-send"
            type="submit"
            disabled={busy || !input.trim()}
            className="rounded-xl bg-accent-deep px-4 py-2.5 text-sm font-medium text-white transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? "…" : "Ask"}
          </button>
        </form>
      </section>

      {settingsOpen && (
        <SettingsDialog
          current={byok}
          onSave={(config) => {
            saveByok(config);
            setByok(config);
            setSettingsOpen(false);
          }}
          onClear={() => {
            clearByok();
            setByok(null);
            setSettingsOpen(false);
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {openCitation && (
        <CitationDialog
          hit={openCitation.hit}
          marker={openCitation.marker}
          onClose={() => setOpenCitation(null)}
        />
      )}
    </div>
  );
}

function ModeBadge({ message, byok }: { message: Message; byok: ByokConfig | null }) {
  if (message.streaming && !message.content) return null;

  const label = message.declined
    ? "declined · below relevance floor"
    : message.diagnostics?.mode === "live"
      ? `live · ${byok?.provider} ${byok?.model}`
      : message.diagnostics?.mode === "mock"
        ? "mock model · deterministic"
        : "demo mode · extractive, no LLM";

  return (
    <div
      data-testid="mode-badge"
      className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-500"
    >
      {label}
    </div>
  );
}

function EmptyState({ courseTitle }: { courseTitle: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-6 text-center">
      <p className="text-sm text-slate-300">
        Ask anything from <span className="text-white">{courseTitle}</span>.
      </p>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-500">
        Every answer is built from the top 3 passages retrieved out of this course&apos;s
        corpus, and every claim carries a citation you can open. Ask about something the
        course never covered and the tutor will tell you so instead of guessing.
      </p>
    </div>
  );
}

/**
 * The live path. `streamText` reports failures through onError rather than throwing, so
 * the error is captured and rethrown after the stream drains — otherwise a bad key would
 * look like a successful empty answer.
 */
async function streamFromModel(
  config: ByokConfig,
  courseTitle: string,
  hits: Hit[],
  history: { role: "user" | "assistant"; content: string }[],
  question: string,
  onDelta: (delta: string) => void,
  alive: () => boolean,
) {
  let failure: unknown;

  const result = streamText({
    model: resolveModel(config),
    system: buildSystemPrompt(courseTitle, hits),
    messages: [...history, { role: "user" as const, content: question }],
    onError: ({ error }) => {
      failure = error;
    },
  });

  for await (const delta of result.textStream) {
    if (!alive()) return;
    onDelta(delta);
  }

  if (failure) throw failure;
}

/** The no-key path: the retrieved passages, quoted, streamed at a readable pace. */
async function streamExtractive(
  hits: Hit[],
  onDelta: (delta: string) => void,
  alive: () => boolean,
) {
  const chunks = buildExtractiveAnswer(hits).split(/(?<= )/);
  for (const chunk of chunks) {
    if (!alive()) return;
    await new Promise((resolve) => setTimeout(resolve, 8));
    onDelta(chunk);
  }
}

function describe(cause: unknown): string {
  if (cause instanceof Error) return cause.message;
  return String(cause);
}
