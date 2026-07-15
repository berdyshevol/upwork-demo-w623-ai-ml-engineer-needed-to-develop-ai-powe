"use client";

import { useState } from "react";
import {
  type ByokConfig,
  type ProviderId,
  PROVIDERS,
  modelsFor,
  providerLabel,
} from "@/lib/byok";

const SELECTABLE = PROVIDERS.filter((provider) => !provider.hidden);

export function SettingsDialog({
  current,
  onSave,
  onClear,
  onClose,
}: {
  current: ByokConfig | null;
  onSave: (config: ByokConfig) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  // A hidden provider (the test-only mock) has no option in the dropdown, so fall back
  // to the first selectable one rather than letting the select drift out of sync.
  const initialProvider: ProviderId = SELECTABLE.some((p) => p.id === current?.provider)
    ? current!.provider
    : SELECTABLE[0].id;

  const [provider, setProvider] = useState<ProviderId>(initialProvider);
  const [model, setModel] = useState(
    current?.provider === initialProvider ? current.model : modelsFor(initialProvider)[0],
  );
  const [apiKey, setApiKey] = useState(current?.apiKey ?? "");

  function changeProvider(next: ProviderId) {
    setProvider(next);
    setModel(modelsFor(next)[0]);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="AI provider settings"
        className="w-full max-w-lg rounded-2xl border border-line bg-ink-soft shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="border-b border-white/5 p-5">
          <h2 className="text-sm font-semibold text-white">Bring your own key</h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Your key is saved in this browser&apos;s localStorage and sent straight from
            this tab to the provider. It never reaches the TutorRAG server, and nothing
            here bills anyone but you. Retrieval, citations, and diagnostics work without
            a key.
          </p>
        </div>

        <form
          className="space-y-4 p-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (!apiKey.trim()) return;
            onSave({ provider, apiKey: apiKey.trim(), model });
          }}
        >
          <Field label="Provider" htmlFor="byok-provider">
            <select
              id="byok-provider"
              data-testid="settings-provider"
              value={provider}
              onChange={(event) => changeProvider(event.target.value as ProviderId)}
              className="w-full rounded-lg border border-line bg-ink px-3 py-2 text-sm text-white outline-none focus:border-accent-deep"
            >
              {SELECTABLE.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>

          <Field label={`${providerLabel(provider)} API key`} htmlFor="byok-key">
            <input
              id="byok-key"
              data-testid="settings-apikey"
              type="password"
              value={apiKey}
              aria-label={`${providerLabel(provider)} API key`}
              placeholder={provider === "anthropic" ? "sk-ant-…" : "…"}
              onChange={(event) => setApiKey(event.target.value)}
              className="w-full rounded-lg border border-line bg-ink px-3 py-2 font-mono text-sm text-white outline-none placeholder:text-slate-600 focus:border-accent-deep"
            />
          </Field>

          <Field label="Model" htmlFor="byok-model">
            <select
              id="byok-model"
              data-testid="settings-model"
              value={model}
              onChange={(event) => setModel(event.target.value)}
              className="w-full rounded-lg border border-line bg-ink px-3 py-2 text-sm text-white outline-none focus:border-accent-deep"
            >
              {modelsFor(provider).map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </Field>

          <div className="flex items-center justify-between gap-3 border-t border-white/5 pt-4">
            <button
              type="button"
              data-testid="settings-clear"
              onClick={onClear}
              className="rounded-lg px-3 py-2 text-xs text-slate-400 transition hover:bg-white/5 hover:text-rose-300"
            >
              Clear stored key
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg px-3 py-2 text-xs text-slate-400 transition hover:bg-white/5 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="settings-save"
                disabled={!apiKey.trim()}
                className="rounded-lg bg-accent-deep px-4 py-2 text-xs font-medium text-white transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Save
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-xs text-slate-400">
        {label}
      </label>
      {children}
    </div>
  );
}
