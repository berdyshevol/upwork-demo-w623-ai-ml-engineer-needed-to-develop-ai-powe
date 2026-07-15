export const BYOK_STORAGE_KEY = "byok";

export type ProviderId = "anthropic" | "openai" | "google" | "mock";

export type ByokConfig = {
  provider: ProviderId;
  apiKey: string;
  model: string;
};

export const PROVIDERS: {
  id: ProviderId;
  label: string;
  models: string[];
  hidden?: boolean;
}[] = [
  {
    id: "anthropic",
    label: "Anthropic",
    models: ["claude-haiku-4-5", "claude-sonnet-4-6", "claude-opus-4-7"],
  },
  {
    id: "openai",
    label: "OpenAI",
    models: ["gpt-4o-mini", "gpt-4o", "o1-mini"],
  },
  {
    id: "google",
    label: "Google",
    models: ["gemini-2.0-flash", "gemini-2.5-pro"],
  },
  // Test-only. Never offered in the UI; it exists so the Playwright suite can drive the
  // real streamText path without anyone's API key.
  { id: "mock", label: "Mock (tests)", models: ["mock"], hidden: true },
];

export function providerLabel(id: ProviderId): string {
  return PROVIDERS.find((p) => p.id === id)?.label ?? id;
}

export function modelsFor(id: ProviderId): string[] {
  return PROVIDERS.find((p) => p.id === id)?.models ?? [];
}

/**
 * The visitor's key lives in their own localStorage and nowhere else: it is never sent
 * to this app's server, never logged, and never persisted anywhere we control.
 */
export function loadByok(): ByokConfig | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(BYOK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ByokConfig>;
    if (!parsed.provider || !parsed.apiKey || !parsed.model) return null;
    if (!PROVIDERS.some((p) => p.id === parsed.provider)) return null;
    return parsed as ByokConfig;
  } catch {
    return null;
  }
}

export function saveByok(config: ByokConfig): void {
  window.localStorage.setItem(BYOK_STORAGE_KEY, JSON.stringify(config));
}

export function clearByok(): void {
  window.localStorage.removeItem(BYOK_STORAGE_KEY);
}
