import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = "test-results/screenshots";

test.describe("BriefReady E2E", () => {
  test("full desktop flow: validation, sample, review, highlight, edit, tabs, export, a11y", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    // 1. Empty state & privacy banner
    await expect(page.getByTestId("empty-state")).toBeVisible();
    await expect(page.getByTestId("privacy-banner")).toContainText("Hybrid mode");

    // 2. Too short validation
    await page.getByTestId("paste-textarea").fill("Too short");
    await page.getByTestId("review-request-button").click();
    await expect(page.getByTestId("input-error")).toContainText(
      "Paste at least a sentence",
    );

    // 3. Over-limit blocking
    await page.getByTestId("paste-textarea").fill("x".repeat(5001));
    await expect(page.getByTestId("input-error")).toContainText(
      "over 5,000 characters",
    );
    await expect(page.getByTestId("review-request-button")).toBeDisabled();

    // 4. Switch to Rules only & select sample
    await page.getByTestId("mode-rules").click();
    await expect(page.getByTestId("privacy-banner")).toContainText(
      "Rules-only mode runs entirely in your browser",
    );

    await page.getByTestId("sample-selector-button").click();
    await page.getByTestId("sample-option-sample_vague").click();
    await page.getByTestId("review-request-button").click();

    // 5. Result state + Evidence highlighting
    await expect(page.getByTestId("clarity-gauge")).toBeVisible();
    await expect(page.getByTestId("evidence-text")).toBeVisible();
    const scopeCard = page.getByTestId("item-card-item_scope");
    await scopeCard.hover();
    await expect(page.getByTestId("evidence-mark-item_scope")).toHaveClass(
      /ring-2/,
    );

    // 6. Inline editing updates Clarity Score live
    await page.getByTestId("edit-item-item_budget").click();
    await page.getByTestId("editor-label-select").selectOption("confirmed");
    await page.getByTestId("editor-quote-input").fill("website");
    await page.getByTestId("editor-save-button").click();
    await expect(page.getByTestId("clarity-score-text")).toContainText("24/100");

    // 7. Tabs: Brief, Checklist (persistence), Questions (reorder)
    await page.getByTestId("tab-brief").click();
    await expect(page.getByTestId("brief-view")).toBeVisible();

    await page.getByTestId("tab-checklist").click();
    await expect(page.getByTestId("checklist-view")).toBeVisible();
    await page.getByTestId("checklist-checkbox-scope").check();
    await expect(page.getByTestId("checklist-checkbox-scope")).toBeChecked();

    await page.getByTestId("tab-questions").click();
    await expect(page.getByTestId("questions-view")).toBeVisible();

    // 8. Export & Toast
    await page.getByTestId("copy-brief-button").click();
    await expect(page.getByTestId("toast-item").first()).toContainText(
      "Brief copied",
    );

    const downloadPromise = page.waitForEvent("download");
    await page.getByTestId("download-md-button").click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("briefready-brief.md");

    // Capture desktop screenshot
    await page.getByTestId("tab-items").click();
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/desktop-1440.png`,
      fullPage: true,
    });

    // 9. Axe WCAG AA Accessibility check
    const axeResults = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(axeResults.violations).toEqual([]);
  });

  test("handles API server error cleanly without losing text", async ({
    page,
  }) => {
    await page.route("**/api/review", (route) =>
      route.fulfill({ status: 500, body: JSON.stringify({ error: "internal" }) }),
    );
    await page.goto("/");
    await page
      .getByTestId("paste-textarea")
      .fill("We need a 5 page website for our local clinic by 20 January.");
    await page.getByTestId("review-request-button").click();

    await expect(page.getByTestId("error-state")).toBeVisible();
    await expect(page.getByTestId("paste-textarea")).toHaveValue(
      "We need a 5 page website for our local clinic by 20 January.",
    );
  });

  test("mobile 360px layout has zero horizontal overflow", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/");

    await page.getByTestId("mode-rules").click();
    await page.getByTestId("sample-selector-button").click();
    await page.getByTestId("sample-option-sample_shop").click();
    await page.getByTestId("review-request-button").click();

    await expect(page.getByTestId("clarity-gauge")).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);

    await page.screenshot({
      path: `${SCREENSHOT_DIR}/mobile-360.png`,
      fullPage: true,
    });
  });
});
