import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Reduced motion: axe must see the hero's final colours, not a frame of its fade-in.
test.use({ reducedMotion: "reduce" });

test("the landing page explains BriefReady and Get started opens the workspace", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Crystal-Clear Project Briefs");
  // The example is the rules' real output, labelled as an example.
  await expect(page.getByText("Example output on a sample message.")).toBeVisible();
  await expect(page.getByText("Not ready to quote").first()).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);

  // FAQ answers open and close with the keyboard-accessible disclosure.
  const faq = page.locator("#faq details").first();
  await faq.locator("summary").click();
  await expect(faq.getByText("No sign-up.")).toBeVisible();

  // No sideways scrolling at this width.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.getByTestId("hero-cta").click();
  await expect(page).toHaveURL(/\/workspace$/);
  await expect(page.getByTestId("paste-textarea")).toBeVisible();
});

test("the light theme from Settings carries over to the landing page", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByTestId("settings-button").click();
  await page.getByTestId("settings-dialog").getByText("Light", { exact: true }).click();
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
});
