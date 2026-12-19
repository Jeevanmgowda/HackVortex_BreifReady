// Brief history, saved terms and Compare. The test server has no AI key, so results come from the rules and are fixed.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }, testInfo) => {
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `e2e-${testInfo.testId}` });
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test("pasted answers are recorded in the brief history with the client's words", async ({ page }) => {
  await page.getByTestId("try-example-button").click();
  await page.getByRole("tab", { name: /Questions/ }).click();
  await page.getByTestId("client-answers-textarea").fill("Budget is 15000 rupees. We need Home, Services and Contact pages.");
  await page.getByTestId("update-review-button").click();
  await expect(page.getByTestId("merge-summary-card")).toContainText("15000 rupees");

  await page.getByRole("tab", { name: /Brief/ }).click();
  const history = page.getByTestId("brief-history");
  await expect(history).toContainText("Pasted answers");
  await expect(history).toContainText("Score 21 →");
  await expect(history).toContainText("Budget");
  await expect(history).toContainText("15000 rupees");
});

test("saved terms go into the message, stay after a refresh, and can be deleted", async ({ page, browserName }) => {
  await page.getByTestId("try-example-button").click();
  await page.getByRole("tab", { name: /Questions/ }).click();
  await page.getByTestId("term-input").fill("2 revision rounds included");
  await page.getByTestId("term-add").click();
  await expect(page.getByTestId("term-0")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("terms-preview")).toContainText("2 revision rounds included");

  if (browserName === "chromium") {
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.getByTestId("questions-copy-button").click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/From my side:\r?\n- 2 revision rounds included/);
  }

  // One tap takes it out of this message; it stays saved for the next brief.
  await page.getByTestId("term-0").click();
  await expect(page.getByTestId("terms-preview")).toHaveCount(0);
  await page.reload();
  await page.getByTestId("restore-draft-button").click();
  await page.getByRole("tab", { name: /Questions/ }).click();
  await expect(page.getByTestId("term-0")).toHaveText(/2 revision rounds included/);
  await page.getByRole("button", { name: "Delete saved term: 2 revision rounds included" }).click();
  await expect(page.getByTestId("term-0")).toHaveCount(0);
});

test("Compare shows which request is closer to ready, and loads the one picked", async ({ page }) => {
  await page.getByTestId("compare-button").click();
  const dialog = page.getByTestId("compare-dialog");
  await expect(dialog).toBeVisible();
  await page.getByTestId("compare-text-A").fill("Hi, we need a website that looks modern, and we need it quickly.");
  await page.getByTestId("compare-text-B").fill("We need a 5-page website: Home, Services, Team, Blog and Contact. Budget is 40,000 rupees. Live by 20 May. We will send all text and photos.");
  await page.getByTestId("compare-submit").click();
  await expect(page.getByTestId("compare-verdict")).toHaveText("Message B is closer to ready to quote.");
  // The test server has no AI key, so the page says the rules were used.
  await expect(page.getByTestId("compare-mode")).toHaveText("AI unavailable: checked with the built-in rules.");
  expect((await new AxeBuilder({ page }).include('[data-testid="compare-dialog"]').analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.getByTestId("compare-use-B").click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId("paste-textarea")).toHaveValue(/5-page website/);
});

test("pages can't be framed by other sites and never scroll sideways on a small phone", async ({ page }) => {
  const res = await page.goto("/");
  expect(res?.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  await page.setViewportSize({ width: 320, height: 700 });
  await page.getByTestId("try-example-button").click();
  for (const tab of [/Items/, /Brief/, /Checklist/, /Questions/]) {
    await page.getByRole("tab", { name: tab }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  }
});
