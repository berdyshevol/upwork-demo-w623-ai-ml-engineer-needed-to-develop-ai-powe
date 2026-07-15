import type { Page } from "@playwright/test";

export const MOCK_BYOK = {
  provider: "mock",
  apiKey: "test",
  model: "mock",
};

/** Seed (or clear) the visitor's BYOK config before the app's first paint. */
export async function setByok(page: Page, config: unknown | null) {
  await page.addInitScript((value) => {
    if (value === null) window.localStorage.removeItem("byok");
    else window.localStorage.setItem("byok", JSON.stringify(value));
  }, config as never);
}

export async function ask(page: Page, question: string) {
  await page.getByTestId("chat-input").fill(question);
  await page.getByTestId("chat-send").click();
}

/** Resolves once the Nth assistant turn has finished streaming. */
export function assistantTurn(page: Page, index = 0) {
  return page.getByTestId("message-assistant").nth(index);
}

export async function waitForAnswer(page: Page, index = 0) {
  const turn = assistantTurn(page, index);
  await turn.waitFor({ state: "visible" });
  await turn.locator("[data-done='true']").waitFor({ state: "attached", timeout: 30_000 });
  return turn;
}
