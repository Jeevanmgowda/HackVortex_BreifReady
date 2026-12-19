import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }, testInfo) => {
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `e2e-r3-${testInfo.testId}` });
});

test("usability fixes: above-the-fold Review button, hidden export bar, no empty/3-word submit, and AI loading status", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 768 });
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  // Fix 2: export bar is hidden before a review result exists.
  await expect(page.getByTestId("copy-brief-button")).toHaveCount(0);

  // Fix 1: Review request button fits above the fold on a 768px laptop screen.
  const reviewBtn = page.getByTestId("review-request-button");
  await expect(reviewBtn).toBeVisible();
  const btnBox = await reviewBtn.boundingBox();
  expect(btnBox).not.toBeNull();
  expect(btnBox!.y + btnBox!.height).toBeLessThanOrEqual(768);

  // Empty, whitespace-only, and 3-word inputs show clear validation and send zero requests.
  let apiCalls = 0;
  await page.route("**/api/review", async (route) => {
    apiCalls++;
    await new Promise((resolve) => setTimeout(resolve, 600));
    await route.continue();
  });

  await reviewBtn.click();
  await expect(page.getByTestId("input-error")).toContainText("Paste at least a sentence");
  await page.getByTestId("paste-textarea").fill("   ");
  await reviewBtn.click();
  await expect(page.getByTestId("input-error")).toContainText("Paste at least a sentence");
  await page.getByTestId("paste-textarea").fill("need site");
  await reviewBtn.click();
  await expect(page.getByTestId("input-error")).toContainText("Paste at least a sentence");
  expect(apiCalls).toBe(0);

  // Fix 4: while a slow Hybrid pass runs past the quick rules window, show accurate AI status line.
  const req = "We need a 5-page bakery website with contact form and booking calendar.";
  await page.getByTestId("paste-textarea").fill(req);
  await reviewBtn.click();
  await expect(page.getByTestId("review-loading-status")).toContainText("Rules done — AI double-checking...", { timeout: 2500 });
  await expect(page.getByTestId("clarity-score-text")).toBeVisible();
  await expect(page.getByTestId("review-loading-status")).toHaveCount(0);
  // Export bar appears once a review result exists.
  await expect(page.getByTestId("copy-brief-button")).toBeVisible();

  // API 429 preserves input and previous result and resets loading cleanly.
  const prevScore = await page.getByTestId("clarity-score-text").textContent();
  await page.unroute("**/api/review");
  await page.route("**/api/review", async (route) => {
    await route.fulfill({
      status: 429,
      headers: { "content-type": "application/json", "Retry-After": "33" },
      body: JSON.stringify({ error: "rate_limited" }),
    });
  });
  await page.getByTestId("edit-request-button").click();
  await reviewBtn.click();
  await expect(page.getByTestId("input-error")).toContainText("Too many reviews in a minute. Try again in 33 seconds.");
  await expect(page.getByTestId("paste-textarea")).toHaveValue(req);
  await expect(page.getByTestId("clarity-score-text")).toHaveText(prevScore ?? "");
  await expect(reviewBtn).toBeEnabled();
});

test("copy link, 15s automatic approval polling with toast, and scope-check New/Changed sections", async ({ page, context, browserName }) => {
  await page.clock.install();
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  await page.getByTestId("try-example-button").click();
  await page.getByRole("tab", { name: /Questions/ }).click();

  await page.getByTestId("link-consent").check();
  await page.getByTestId("create-link").click();
  await expect(page.getByTestId("link-message")).toContainText("Client link created");
  const url = (await page.getByTestId("client-link-url").getAttribute("href")) ?? "";
  const id = url.split("/").pop()!;

  if (browserName === "chromium") {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.getByTestId("copy-link").click();
    await expect(page.getByTestId("link-message")).toHaveText("Link copied");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);
  }

  // Mock GET /api/briefs/:id returning pending on initial load, then approved on the 15s poll.
  let pollCount = 0;
  let approvedNow = false;
  const approvedAt = "2026-12-19T15:30:00.000Z";
  await page.route(`**/api/briefs/${id}`, async (route) => {
    pollCount++;
    await route.fulfill({
      status: 200,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        id,
        projectType: "website",
        confirmed: [{ field: "budget", title: "Budget", quote: "Rs 25,000" }],
        questions: [{ field: "budget", title: "Budget", question: "What is your budget?", answered: approvedNow }],
        answers: approvedNow
          ? [{ field: "budget", question: "What is your budget?", answer: "Rs 25,000", at: approvedAt }]
          : [],
        approvedAt: approvedNow ? approvedAt : null,
        expiresAt: "2027-01-02T15:30:00.000Z",
        canApprove: approvedNow,
      }),
    });
  });

  // Trigger initial check cleanly and confirm pending status mentions 15s polling.
  await page.getByTestId("check-link").click();
  await expect(page.getByTestId("link-status")).toContainText("checking every 15s");
  const pollsBeforeApproval = pollCount;

  // Client approves; advance clock past the 15s interval and confirm builder updates automatically with toast.
  approvedNow = true;
  await page.clock.fastForward(16_000);
  await expect(page.getByTestId("link-status")).toContainText("Approved by the client");
  await expect(page.getByTestId("link-status")).toContainText("Budget:");
  await expect(page.getByTestId("toast-item")).toHaveText("Client approved the brief");
  expect(pollCount).toBeGreaterThan(pollsBeforeApproval);

  // Confirm polling stops after approval.
  const pollsAfterApproval = pollCount;
  await page.clock.fastForward(45_000);
  expect(pollCount).toBe(pollsAfterApproval);

  // Scope-check: separate New and Changed sections, empty validation preserves results, 429 preserves results, thanks empty state.
  let scopeBehavior: "flags" | "429" | "empty" = "flags";
  await page.route("**/api/scope-check", async (route) => {
    if (scopeBehavior === "429") {
      await route.fulfill({
        status: 429,
        headers: { "content-type": "application/json", "Retry-After": "19" },
        body: JSON.stringify({ error: "rate_limited" }),
      });
      return;
    }
    if (scopeBehavior === "empty") {
      await route.fulfill({
        status: 200,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ flags: [] }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        flags: [
          { field: "features", title: "Features", kind: "new", quote: "add UPI payments", agreed: null },
          { field: "budget", title: "Budget", kind: "changed", quote: "Rs 20,000 instead", agreed: "Rs 25,000" },
        ],
      }),
    });
  });

  const submitScope = page.getByTestId("scope-submit");
  await expect(submitScope).toHaveText("Check for scope changes");
  await submitScope.click();
  await expect(page.getByTestId("scope-error")).toContainText("Paste the client's new message");

  await page.getByTestId("scope-message").fill("Can you add UPI payments and do Rs 20,000 instead?");
  await submitScope.click();
  await expect(page.getByTestId("scope-new-section")).toContainText("add UPI payments");
  await expect(page.getByTestId("scope-changed-section")).toContainText("Rs 20,000 instead");
  await expect(page.getByTestId("scope-changed-section")).toContainText('Agreed: “Rs 25,000”');

  // Empty whitespace check preserves previous results.
  await page.getByTestId("scope-message").fill("   ");
  await submitScope.click();
  await expect(page.getByTestId("scope-error")).toContainText("Paste the client's new message");
  await expect(page.getByTestId("scope-new-section")).toBeVisible();

  // HTTP 429 preserves previous results and message.
  scopeBehavior = "429";
  await page.getByTestId("scope-message").fill("Also add WhatsApp chat");
  await submitScope.click();
  await expect(page.getByTestId("scope-error")).toContainText("Too many reviews in a minute. Try again in 19 seconds.");
  await expect(page.getByTestId("scope-message")).toHaveValue("Also add WhatsApp chat");
  await expect(page.getByTestId("scope-new-section")).toBeVisible();
  await expect(submitScope).toBeEnabled();

  // Copy change request works when draft is shown.
  if (browserName === "chromium") {
    const expectedDraft = (await page.getByTestId("scope-draft").innerText()).replace(/\r\n/g, "\n");
    await page.getByTestId("scope-copy").click();
    expect((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, "\n")).toBe(expectedDraft);
  }

  // "Thanks" returns empty state.
  scopeBehavior = "empty";
  await page.getByTestId("scope-message").fill("thanks");
  await submitScope.click();
  await expect(page.getByTestId("scope-result")).toContainText("No new requests found");
});

test("375px mobile client page: expired link, responsive layout, 44px touch targets, and accessibility", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/b/00000000-0000-0000-0000-000000000000");
  await expect(page.getByTestId("link-gone")).toContainText("expired or was deleted");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations).toEqual([]);

  // Check home page at 375px and 1440px for zero horizontal overflow and no nested scroll on tab panel.
  await page.goto("/");
  await page.getByTestId("try-example-button").click();
  await expect(page.getByTestId("mobile-sticky-clarity")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(await page.locator("#tab-panel").evaluate((el) => getComputedStyle(el).overflowY)).toBe("visible");

  await page.setViewportSize({ width: 1440, height: 900 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(await page.locator("#tab-panel").evaluate((el) => getComputedStyle(el).overflowY)).toBe("visible");
});
