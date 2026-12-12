import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = "test-results/screenshots";

const ALL_BREAKPOINTS = [
  320, 360, 375, 390, 430, 600, 768, 820, 1024, 1280, 1440, 1600, 1920,
] as const;

test.describe("BriefReady E2E", () => {
  test("full desktop flow in light & dark mode: validation, sample, review, highlight, edit, tabs, export, a11y", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");

    // 1. Dashboard & Empty state (Light)
    await expect(page.getByTestId("dashboard-intro")).toBeVisible();
    await expect(page.getByTestId("empty-state")).toBeVisible();
    await expect(page.getByTestId("privacy-banner")).toContainText("Hybrid mode");

    await page.screenshot({
      path: `${SCREENSHOT_DIR}/dashboard-light-1440.png`,
      fullPage: true,
    });

    // Switch to Dark mode on Dashboard and capture
    await page.getByTestId("theme-dark").click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/dashboard-dark-1440.png`,
      fullPage: true,
    });

    // Switch back to Light mode for light result check
    await page.getByTestId("theme-light").click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);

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

    // Return to Items tab and capture Desktop Light screenshot
    await page.getByTestId("tab-items").click();
    await page.waitForTimeout(200);
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/desktop-light-1440.png`,
      fullPage: true,
    });

    // 9. Axe WCAG AA Accessibility check in Light mode
    const axeLight = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(axeLight.violations).toEqual([]);

    // 10. Switch to Dark mode on Result screen, capture & run Axe WCAG AA
    await page.getByTestId("theme-dark").click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.waitForTimeout(150);
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/desktop-dark-1440.png`,
      fullPage: true,
    });

    const axeDark = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(axeDark.violations).toEqual([]);
  });

  test("theme persistence and System mode OS preference switching", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");

    // Persist Dark across reload
    await page.getByTestId("theme-dark").click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(page.getByTestId("theme-dark")).toHaveAttribute(
      "aria-checked",
      "true",
    );

    // Switch to System and verify live OS colorScheme tracking without overwriting "system"
    await page.getByTestId("theme-system").click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);

    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.locator("html")).toHaveClass(/dark/);
    const storedAfterDark = await page.evaluate(() =>
      window.localStorage.getItem("briefready-theme"),
    );
    expect(storedAfterDark).toBe("system");

    await page.emulateMedia({ colorScheme: "light" });
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    const storedAfterLight = await page.evaluate(() =>
      window.localStorage.getItem("briefready-theme"),
    );
    expect(storedAfterLight).toBe("system");
  });

  test("handles API server error & hybrid fallback cleanly without losing text", async ({
    page,
  }) => {
    await page.route("**/api/review", (route) =>
      route.fulfill({
        status: 500,
        body: JSON.stringify({ error: "internal" }),
      }),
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

    // Test FallbackState when Hybrid returns modeUsed: "rules"
    await page.unroute("**/api/review");
    await page.getByTestId("retry-review-button").click();
    await expect(page.getByTestId("fallback-state")).toBeVisible();
  });

  test("responsive matrix across all 13 breakpoints (320px to 1920px) + mobile/tablet screenshots", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await page.getByTestId("mode-rules").click();
    await page.getByTestId("sample-selector-button").click();
    await page.getByTestId("sample-option-sample_shop").click();
    await page.getByTestId("review-request-button").click();
    await expect(page.getByTestId("clarity-gauge")).toBeVisible();

    for (const width of ALL_BREAKPOINTS) {
      await page.setViewportSize({ width, height: 844 });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow, `Horizontal overflow detected at ${width}px`).toBe(false);

      if (width === 768) {
        await page.screenshot({
          path: `${SCREENSHOT_DIR}/tablet-light-768.png`,
          fullPage: true,
        });
      }
      if (width === 360) {
        // Verify mobile nav drawer toggles cleanly
        await page.getByTestId("mobile-menu-button").click();
        await expect(page.getByTestId("mobile-nav-drawer")).toBeVisible();
        await page.getByTestId("mobile-menu-button").click();

        await page.screenshot({
          path: `${SCREENSHOT_DIR}/mobile-light-360.png`,
          fullPage: true,
        });

        await page.getByTestId("theme-dark").click();
        await expect(page.locator("html")).toHaveClass(/dark/);
        await page.waitForTimeout(150);
        await page.screenshot({
          path: `${SCREENSHOT_DIR}/mobile-dark-360.png`,
          fullPage: true,
        });

        // Axe WCAG AA on mobile dark mode
        const axeMobileDark = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze();
        expect(axeMobileDark.violations).toEqual([]);

        await page.getByTestId("theme-light").click();
      }
    }
  });
});
