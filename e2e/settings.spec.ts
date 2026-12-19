import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }, testInfo) => {
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `e2e-${testInfo.testId}` });
});

test("settings switch the theme, set the default tone and stop saving the request", async ({ page }) => {
  await page.goto("/workspace");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  await page.getByTestId("settings-button").click();
  const dialog = page.getByTestId("settings-dialog");
  await expect(dialog).toBeVisible();
  expect((await new AxeBuilder({ page }).include("[data-testid=settings-dialog]").analyze()).violations).toEqual([]);

  // Light theme applies at once and survives a reload, with no dark flash (set before paint).
  await dialog.getByText("Light", { exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect((await new AxeBuilder({ page }).include("[data-testid=settings-dialog]").analyze()).violations).toEqual([]);
  await dialog.getByText("Formal", { exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

  // The default tone is used for the questions.
  await page.getByTestId("try-example-button").click();
  await page.getByRole("tab", { name: /Questions/ }).click();
  await expect(page.getByTestId("tone-formal")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("tone-intro")).toContainText("Thank you for your enquiry");

  // Turning off "keep my last request" means a refresh has nothing to restore.
  await page.getByTestId("settings-button").click();
  await page.getByTestId("setting-keep-draft").uncheck();
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(page.getByTestId("restore-draft")).toHaveCount(0);

  // Clear removes the settings too: back to dark.
  page.once("dialog", (d) => void d.accept());
  await page.getByTestId("settings-button").click();
  await page.getByTestId("settings-clear").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByTestId("setting-keep-draft")).toBeChecked();
});
