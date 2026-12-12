// The test server runs with no AI key, so /api/review falls back to the rules and results are fixed.
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test("Very vague sample: score, labels and questions", async ({ page }) => {
  await page.getByTestId("try-example-button").click();

  // Desktop shows the score card, mobile the sticky bar; check whichever is visible.
  await expect(page.getByText("Not ready to quote").filter({ visible: true }).first()).toBeVisible();
  await expect(
    page.getByTestId("mobile-sticky-clarity").or(page.getByTestId("clarity-score-text")).filter({ visible: true }).first(),
  ).toContainText("10");
  // The confirmed quote is highlighted in the request.
  await expect(page.getByTestId("evidence-text").locator("mark").first()).toBeVisible();
  // Missing fields say so, and nothing is filled in for the client.
  await expect(page.getByText("Pages: To be confirmed")).toBeVisible();

  await page.getByRole("tab", { name: /Questions/ }).click();
  await expect(page.getByRole("tabpanel")).toContainText("?");
});

test("export buttons copy the brief", async ({ page, context, browserName }) => {
  test.skip(browserName !== "chromium", "clipboard permission is Chromium-only");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByTestId("try-example-button").click();
  await page.getByTestId("copy-brief-button").click();
  await expect(page.getByTestId("toast-item")).toHaveText("Brief copied");
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("To be confirmed");
});
