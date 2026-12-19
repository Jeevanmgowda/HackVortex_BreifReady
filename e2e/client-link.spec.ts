// Round 3, improvement 1: review → create link → client answers → client approves → builder sees it.
// The test server has no Supabase keys, so links live in the dev server's memory.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("a vague request becomes an approved brief through the client's link", async ({ page, context }, testInfo) => {
  // The whole journey, two pages and two axe scans: over 30 s when a cold dev server compiles every route.
  test.slow();
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `e2e-${testInfo.testId}` });
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  await page.getByTestId("try-example-button").click();
  const score = page.getByTestId("clarity-score-text").or(page.getByTestId("mobile-sticky-clarity")).filter({ visible: true }).first();
  await expect(score).toContainText("21");
  await page.getByRole("tab", { name: /Questions/ }).click();

  const create = page.getByTestId("create-link");
  await expect(create).toBeDisabled();
  await page.getByTestId("link-consent").check();
  await create.click();
  const url = (await page.getByTestId("client-link-url").getAttribute("href")) ?? "";
  expect(url).toMatch(/\/b\/[0-9a-f-]{36}$/);
  await expect(page.getByTestId("whatsapp-link")).toHaveAttribute("href", new RegExp(`^https://wa\\.me/\\?text=.*${encodeURIComponent(url).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));

  // The client opens the link in their own tab.
  const client = await context.newPage();
  await client.setExtraHTTPHeaders({ "x-forwarded-for": `e2e-client-${testInfo.testId}` });
  await client.goto(url);
  await expect(client.getByTestId("client-questions")).toBeVisible();
  const axe = await new AxeBuilder({ page: client }).analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);

  const approve = client.getByTestId("approve-button");
  await expect(approve).toBeDisabled();
  await expect(client.getByTestId("questions-left")).toContainText(/^\d+ of \d+ questions left$/);
  // The builder can nudge a quiet client on WhatsApp with the same link.
  await page.getByTestId("check-link").click();
  await expect(page.getByTestId("reminder-link")).toHaveAttribute("href", /still%20open/);
  // At most 8 questions show at once, so answering can take two rounds.
  for (let round = 0; round < 3 && (await approve.isDisabled()); round++) {
    const boxes = client.getByTestId("client-questions").locator("textarea");
    for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).fill("Home, Services and Contact pages, by 20 May, budget 15000 rupees");
    const sent = client.waitForResponse((r) => r.url().endsWith("/answers") && r.ok());
    await client.getByTestId("send-answers").click();
    await sent;
    // Wait for the redraw: the boxes clear, or the form goes once nothing is left to ask.
    await expect.poll(() => boxes.evaluateAll((els) => els.every((el) => (el as HTMLTextAreaElement).value === ""))).toBe(true);
    await expect(client.getByTestId("client-notice")).toBeVisible();
  }
  await approve.click();
  await expect(client.getByTestId("approved-banner")).toContainText("Approved on");
  await expect(client.getByTestId("client-questions")).toHaveCount(0);
  // The approved brief can be saved as a PDF, with every dated answer shown and the buttons left out.
  await expect(client.getByTestId("answer-record")).toHaveAttribute("open", "");
  await expect(client.getByTestId("save-pdf")).toBeVisible();
  await client.emulateMedia({ media: "print" });
  await expect(client.getByTestId("save-pdf")).toBeHidden();
  await expect(client.getByTestId("approved-banner")).toBeVisible();
  await client.emulateMedia({ media: "screen" });

  // The builder checks the link after a refresh and sees the approval with the dated answers.
  await page.reload();
  await page.getByTestId("restore-draft-button").click();
  await page.getByRole("tab", { name: /Questions/ }).click();
  await expect(page.getByTestId("client-link-url")).toHaveAttribute("href", url);
  await page.getByTestId("check-link").click();
  await expect(page.getByTestId("link-status")).toContainText("Approved by the client");
  await expect(page.getByTestId("approved-brief-link")).toHaveAttribute("href", url);
  await expect(page.getByTestId("link-status")).toContainText("15000 rupees");
  // The client's answers update the builder's own review: a higher score, and the budget is no longer asked.
  await expect(page.getByTestId("toast-item")).toHaveText("Client answers added to the review");
  await expect.poll(async () => Number((await score.innerText()).match(/\d+/)?.[0])).toBeGreaterThan(21);
  await expect(page.locator('[data-testid="question-budget"]')).toHaveCount(0);

  // After approval, a follow-up message is checked against the approved brief.
  await page.getByTestId("scope-message").fill("Thanks! Can you also add online payments?");
  await page.getByTestId("scope-submit").click();
  await expect(page.getByTestId("scope-result")).toContainText("New");
  await expect(page.getByTestId("scope-result")).toContainText("Can you also add online payments");
  await expect(page.getByTestId("scope-draft")).toContainText("updated quote and timeline");
  await page.getByTestId("scope-tone-formal").click();
  await expect(page.getByTestId("scope-draft")).toContainText("outside the scope of the approved brief");
  await page.getByTestId("scope-message").fill("Thank you, all good.");
  await page.getByTestId("scope-submit").click();
  await expect(page.getByTestId("scope-result")).toContainText("No new requests found");
  const builderAxe = await new AxeBuilder({ page }).include("[data-testid=scope-check]").analyze();
  expect(builderAxe.violations.map((v) => v.id)).toEqual([]);

  // Deleting removes it for both sides.
  page.once("dialog", (d) => void d.accept());
  await page.getByTestId("delete-link").click();
  await expect(page.getByTestId("create-link")).toBeVisible();
  await client.reload();
  await expect(client.getByTestId("link-gone")).toContainText("expired or was deleted");
});
