import { expect, test } from "@playwright/test";
import { MOCK_BYOK, ask, setByok, waitForAnswer } from "./helpers";

const CELL_BIO = "Intro to Cell Biology";
const EURO_HISTORY = "Modern European History";
const DECLINE = "I don't have that in the course material";

/**
 * AC1 (FR4, FR5) — ask a seeded example question and an answer streams in with at
 * least one clickable citation whose passage visibly supports the claim.
 */
test("AC1: a seeded example question streams an answer with a citation that supports it", async ({
  page,
}) => {
  await setByok(page, null);
  await page.goto("/");

  await page.getByTestId("example-question-0").click();
  await expect(page.getByTestId("chat-input")).toHaveValue(
    "What drives the proton gradient in the mitochondria?",
  );
  await page.getByTestId("chat-send").click();

  await expect(page.getByTestId("message-user").first()).toContainText("proton gradient");

  const answer = await waitForAnswer(page);
  await expect(answer).toContainText(/proton/i);

  const citation = answer.getByTestId("citation-chip").first();
  await expect(citation).toBeVisible();
  await citation.click();

  const dialog = page.getByTestId("citation-dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(/electron transport chain/i);
  await expect(dialog.getByTestId("citation-doc-title")).toContainText("Lecture 4");
  await expect(dialog.getByTestId("citation-section")).not.toBeEmpty();
});

/**
 * AC2 (FR3, FR6) — a Cell Biology question asked while History is selected is declined
 * rather than answered from general knowledge.
 */
test("AC2: an off-corpus question is declined instead of answered", async ({ page }) => {
  await setByok(page, null);
  await page.goto("/");

  await ask(page, "What is the French Revolution's Reign of Terror?");

  const answer = await waitForAnswer(page);
  await expect(answer).toContainText(DECLINE);
  await expect(answer).not.toContainText(/Robespierre/i);
  await expect(answer.getByTestId("citation-chip")).toHaveCount(0);
});

/**
 * AC2b (FR3) — the mirror image: a History question asked while Cell Biology is
 * selected is declined too. Isolation is not one-directional.
 */
test("AC2b: isolation holds in the other direction as well", async ({ page }) => {
  await setByok(page, null);
  await page.goto("/");

  await page.getByTestId("course-selector").selectOption({ label: EURO_HISTORY });
  await ask(page, "What drives the proton gradient in the mitochondria?");

  const answer = await waitForAnswer(page);
  await expect(answer).toContainText(DECLINE);
});

/**
 * AC3 (FR7) — a follow-up using a pronoun resolves against the prior turn instead of
 * being embedded bare (which would retrieve nothing and trip the relevance floor).
 */
test("AC3: a pronoun follow-up stays on the prior topic", async ({ page }) => {
  await setByok(page, null);
  await page.goto("/");

  await ask(page, "What drives the proton gradient in the mitochondria?");
  await waitForAnswer(page, 0);

  await ask(page, "why does that matter for ATP?");
  const followUp = await waitForAnswer(page, 1);

  await expect(followUp).not.toContainText(DECLINE);
  await expect(followUp).toContainText(/ATP/i);

  await followUp.getByTestId("diagnostics-toggle").click();
  const diagnostics = followUp.getByTestId("diagnostics-panel");
  await expect(diagnostics.getByTestId("diagnostics-condensed")).toContainText(
    "What drives the proton gradient in the mitochondria? why does that matter for ATP?",
  );
});

/**
 * AC4 (FR8) — diagnostics on any answer report retrieval latency, generation latency,
 * k, and the relevance score of each retrieved passage.
 */
test("AC4: diagnostics report latency, k and per-passage relevance scores", async ({
  page,
}) => {
  await setByok(page, null);
  await page.goto("/");

  await ask(page, "How does ATP synthase actually make ATP?");
  const answer = await waitForAnswer(page);

  await answer.getByTestId("diagnostics-toggle").click();
  const diagnostics = answer.getByTestId("diagnostics-panel");
  await expect(diagnostics).toBeVisible();

  await expect(diagnostics.getByTestId("diagnostics-retrieval-ms")).toContainText(/^\d+ ms$/);
  await expect(diagnostics.getByTestId("diagnostics-generation-ms")).toContainText(/^\d+ ms$/);
  await expect(diagnostics.getByTestId("diagnostics-k")).toContainText("3");

  const scores = diagnostics.getByTestId("diagnostics-score");
  await expect(scores).toHaveCount(3);
  for (let i = 0; i < 3; i++) {
    await expect(scores.nth(i)).toContainText(/^0\.\d{3}$/);
  }
});

/**
 * AC5 (FR1, FR10) — switching courses mid-conversation clears the thread and swaps the
 * example questions to the new course.
 */
test("AC5: switching courses clears the thread and swaps the example questions", async ({
  page,
}) => {
  await setByok(page, null);
  await page.goto("/");

  await expect(page.getByTestId("example-question-0")).toContainText("proton gradient");

  await ask(page, "How does ATP synthase actually make ATP?");
  await waitForAnswer(page);
  await expect(page.getByTestId("message-user")).toHaveCount(1);

  await page.getByTestId("course-selector").selectOption({ label: EURO_HISTORY });

  await expect(page.getByTestId("message-user")).toHaveCount(0);
  await expect(page.getByTestId("message-assistant")).toHaveCount(0);
  await expect(page.getByTestId("example-question-0")).toContainText("Reign of Terror");
});

/**
 * AC5b (FR3, FR4, FR5) — the second half of the isolation scenario: the question that
 * was declined under the wrong course gets a cited, grounded answer under the right one.
 */
test("AC5b: the declined question is answered once the right course is selected", async ({
  page,
}) => {
  await setByok(page, null);
  await page.goto("/");

  await ask(page, "What is the French Revolution's Reign of Terror?");
  await expect(await waitForAnswer(page)).toContainText(DECLINE);

  await page.getByTestId("course-selector").selectOption({ label: EURO_HISTORY });
  await ask(page, "What is the French Revolution's Reign of Terror?");

  const answer = await waitForAnswer(page);
  await expect(answer).not.toContainText(DECLINE);
  await expect(answer).toContainText(/Robespierre|Committee of Public Safety/i);

  await answer.getByTestId("citation-chip").first().click();
  await expect(page.getByTestId("citation-dialog")).toContainText(/Committee of Public Safety/i);
});

/**
 * BYOK gate (hard requirement) — with no key saved, the live LLM path is off: the app
 * says so, badges its answers as extractive demo mode, and still works end to end.
 */
test("AC6: without an API key the live LLM is disabled and the hint is visible", async ({
  page,
}) => {
  await setByok(page, null);
  await page.goto("/");

  await expect(page.getByTestId("byok-hint")).toContainText(
    "Choose a provider and paste your API key in Settings to enable live AI.",
  );

  await ask(page, "How does ATP synthase actually make ATP?");
  const answer = await waitForAnswer(page);

  await expect(answer.getByTestId("mode-badge")).toContainText("demo mode");
  await expect(answer.getByTestId("citation-chip").first()).toBeVisible();
});

/**
 * BYOK happy path (hard requirement) — with a key saved the hint clears and answers
 * come from the model through the AI SDK. The `mock` provider stands in for a real one
 * so the suite never needs a paid key.
 */
test("AC7: with a key saved the live model path runs and streams a cited answer", async ({
  page,
}) => {
  await setByok(page, MOCK_BYOK);
  await page.goto("/");

  await expect(page.getByTestId("byok-hint")).toHaveCount(0);

  await ask(page, "What drives the proton gradient in the mitochondria?");
  const answer = await waitForAnswer(page);

  await expect(answer.getByTestId("mode-badge")).toContainText("mock");
  await expect(answer).toContainText("[1]");
  await expect(answer.getByTestId("citation-chip").first()).toBeVisible();
});

/**
 * Settings round-trip — the three controls persist one JSON blob under `byok`, and
 * Clear wipes it.
 */
test("AC8: settings persist provider, key and model, and Clear wipes them", async ({
  page,
}) => {
  await setByok(page, null);
  await page.goto("/");

  await page.getByTestId("settings-open").click();
  await page.getByTestId("settings-provider").selectOption("openai");
  await expect(page.getByTestId("settings-apikey")).toHaveAttribute(
    "aria-label",
    "OpenAI API key",
  );
  await expect(page.getByTestId("settings-model")).toHaveValue("gpt-4o-mini");

  await page.getByTestId("settings-apikey").fill("sk-test-not-a-real-key");
  await page.getByTestId("settings-save").click();

  const saved = await page.evaluate(() => window.localStorage.getItem("byok"));
  expect(JSON.parse(saved!)).toEqual({
    provider: "openai",
    apiKey: "sk-test-not-a-real-key",
    model: "gpt-4o-mini",
  });
  await expect(page.getByTestId("byok-hint")).toHaveCount(0);

  await page.getByTestId("settings-open").click();
  await page.getByTestId("settings-clear").click();
  expect(await page.evaluate(() => window.localStorage.getItem("byok"))).toBeNull();
  await expect(page.getByTestId("byok-hint")).toBeVisible();
});

/**
 * FR9 — each course offers three example questions, and clicking one populates the
 * input rather than submitting it.
 */
test("AC9: each course offers three example questions that populate the input", async ({
  page,
}) => {
  await setByok(page, null);
  await page.goto("/");

  await expect(page.getByTestId(/^example-question-/)).toHaveCount(3);
  await page.getByTestId("example-question-2").click();

  await expect(page.getByTestId("chat-input")).toHaveValue(
    "What happens at the G1/S checkpoint of the cell cycle?",
  );
  await expect(page.getByTestId("message-user")).toHaveCount(0);
});

/**
 * Regression (FR5) — a quoted passage must survive intact. The sentence splitter used
 * to treat the "." in "about 2.5 ATP" as a full stop and cut the quote to "about 2.",
 * which reads as a wrong claim about a real number rather than an obvious glitch.
 */
test("AC11: quoted passages are not truncated at a decimal point", async ({ page }) => {
  await setByok(page, null);
  await page.goto("/");

  await ask(page, "why does the proton gradient matter for ATP yield?");
  const answer = await waitForAnswer(page);

  await expect(answer).toContainText("about 2.5 ATP");
  // A decimal must never be left dangling as a sentence end: "2." followed by a space.
  await expect(answer).not.toContainText(/about \d+\.\s/);
});

/** The /about screen states what is real and what is stubbed. */
test("AC10: /about explains the architecture and what is real vs stubbed", async ({
  page,
}) => {
  await page.goto("/about");

  await expect(page.getByRole("heading", { name: /architecture/i })).toBeVisible();
  await expect(page.getByTestId("about-real")).toContainText(/retrieval/i);
  await expect(page.getByTestId("about-stubbed")).toContainText(/embedding/i);
  await expect(page.getByTestId("about-production")).toContainText(/pgvector|Pinecone/i);
});
