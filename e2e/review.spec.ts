// The test server runs with no AI key, so /api/review falls back to the rules and results are fixed.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }, testInfo) => {
  // The API allows 10 reviews a minute per client; give each test its own address so the suite never hits it.
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `e2e-${testInfo.testId}` });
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
  ).toContainText("21");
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

test("questions can be reordered, edited and copied in a formal tone", async ({ page, context, browserName }) => {
  test.skip(browserName !== "chromium", "clipboard permission is Chromium-only");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByTestId("try-example-button").click();
  await page.getByRole("tab", { name: /Questions/ }).click();

  const list = page.getByTestId("questions-view").locator("ol > li");
  const first = await list.nth(0).getAttribute("data-testid");
  const second = await list.nth(1).getAttribute("data-testid");
  await page.getByTestId(first!.replace("question-", "question-down-")).click();
  await expect(list.nth(0)).toHaveAttribute("data-testid", second!);
  await expect(list.nth(1)).toHaveAttribute("data-testid", first!);

  await page.getByTestId(second!.replace("question-", "question-edit-")).click();
  await page.getByTestId("question-edit-input").fill("What pages do you need, by name?");
  await page.getByTestId("question-save-button").click();
  await expect(list.nth(0)).toContainText("What pages do you need, by name?");

  await expect(page.getByTestId("tone-intro")).toContainText("Thanks for reaching out");
  await page.getByTestId("tone-formal").click();
  // The on-screen message changes with the tone, not only the copied text.
  await expect(page.getByTestId("tone-intro")).toContainText("Thank you for your enquiry");
  await expect(page.getByTestId("tone-close")).toHaveText("Kind regards");
  await page.getByTestId("tone-whatsapp").click();
  await expect(page.getByTestId("tone-intro")).toContainText("A few quick questions before I share the quote");
  await page.getByTestId("tone-formal").click();
  await page.getByTestId("questions-copy-button").click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("Thank you for your enquiry");
  expect(copied).toContain("1. What pages do you need, by name?");
  expect(copied).toContain("Kind regards");
});

test("a refresh opens an empty page, and Restore brings the last review back", async ({ page }) => {
  await page.getByTestId("try-example-button").click();
  await expect(page.getByText("Pages: To be confirmed")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Pages: To be confirmed")).toHaveCount(0);
  await expect(page.getByRole("textbox").first()).toHaveValue("");
  await page.getByTestId("restore-draft-button").click();
  await expect(page.getByText("Pages: To be confirmed")).toBeVisible();
  await expect(page.getByTestId("restore-draft")).toHaveCount(0);
});

test("Discard forgets the last request", async ({ page }) => {
  await page.getByTestId("try-example-button").click();
  await expect(page.getByText("Pages: To be confirmed")).toBeVisible();
  await page.reload();
  await page.getByTestId("discard-draft-button").click();
  await page.reload();
  await expect(page.getByTestId("restore-draft")).toHaveCount(0);
});

test("the sample menu opens above the sticky score bar", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 700 }); // tablet: sticky bar and header menu both show, and overlap
  await page.getByTestId("try-example-button").click();
  await expect(page.getByTestId("mobile-sticky-clarity")).toBeVisible();
  await page.getByTestId("sample-selector-button").click();
  for (const option of await page.locator('[data-testid^="sample-option-"]').all()) {
    const box = (await option.boundingBox())!;
    const onTop = await page.evaluate(
      ([x, y]) => document.elementFromPoint(x, y)?.closest('[data-testid^="sample-option-"]')?.getAttribute("data-testid") ?? null,
      [box.x + box.width / 2, box.y + box.height - 4], // near the bottom edge, where the bar would cover it
    );
    expect(onTop).toBe(await option.getAttribute("data-testid"));
  }
});

test("a software request gets the software checklist, and the type can be switched", async ({ page }) => {
  await page.getByTestId("paste-textarea").fill(
    "Build an AI-powered traffic monitoring platform: integrate CCTV camera feeds, detect vehicles with computer vision, and an admin dashboard.",
  );
  await page.getByTestId("review-request-button").click();
  await expect(page.getByTestId("type-software")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("tab", { name: /Questions/ }).click();
  await expect(page.getByTestId("questions-view")).toContainText("screens or modules");

  await page.getByTestId("type-website").click();
  await expect(page.getByTestId("type-website")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("tab", { name: /Questions/ }).click();
  await expect(page.getByTestId("questions-view")).toContainText("Home, About");
});

// WCAG A/AA rules from axe-core, the engine behind Lighthouse's accessibility score.
test("no serious or critical accessibility problems, before and after a review", async ({ page }) => {
  const scan = async () => {
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    return violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.length} element(s)`);
  };
  expect(await scan()).toEqual([]);
  await page.getByTestId("try-example-button").click();
  await expect(page.getByText("Not ready to quote").filter({ visible: true }).first()).toBeVisible();
  expect(await scan()).toEqual([]);
});

test("sample cards fill the text box, and Clear empties it", async ({ page }) => {
  await page.getByTestId("sample-option-sample_hinglish").click();
  await expect(page.getByTestId("paste-textarea")).toHaveValue(/Bhai mujhe/);
  await expect(page.getByTestId("paste-textarea")).toBeFocused();
  await page.getByTestId("clear-request-button").click();
  await expect(page.getByTestId("paste-textarea")).toHaveValue("");
  await expect(page.getByTestId("clear-request-button")).toHaveCount(0);
});

test("score ring, expandable items, question tools and Save as PDF", async ({ page, browserName }) => {
  await page.getByTestId("try-example-button").click();
  await expect(page.getByTestId("clarity-score-text").or(page.getByTestId("mobile-sticky-clarity")).filter({ visible: true }).first()).toContainText("21");

  // Gaps start open with the question to ask; a toggle closes them.
  const pages = page.locator('[data-testid^="item-card-"]', { hasText: "Pages: To be confirmed" });
  const toggle = pages.locator('[data-testid^="item-toggle-"]');
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(pages).toContainText("Ask:");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(pages).not.toContainText("Ask:");

  await page.getByRole("tab", { name: /Questions/ }).click();
  const first = page.locator('[data-testid^="question-priority-"]').first();
  await expect(first).toHaveText("High");
  const total = await page.locator('[data-testid^="question-remove-"]').count();
  await expect(page.locator('[data-testid^="question-priority-"]').last()).toHaveText(total > 6 ? "Low" : total > 3 ? "Medium" : "High");

  if (browserName === "chromium") {
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.locator('[data-testid^="question-copy-"]').first().click();
    await expect(page.getByTestId("toast-item")).toHaveText("Question copied");
  }

  // Remove one, then restore the originals.
  await expect(page.getByTestId("questions-restore-button")).toHaveCount(0);
  await page.locator('[data-testid^="question-remove-"]').first().click();
  await expect(page.locator('[data-testid^="question-remove-"]')).toHaveCount(total - 1);
  await expect(page.getByRole("tab", { name: /Questions/ })).toContainText(`(${total - 1})`);
  await page.getByTestId("questions-restore-button").click();
  await expect(page.locator('[data-testid^="question-remove-"]')).toHaveCount(total);

  // Printing shows only the brief: dark text on white, with the questions.
  await page.emulateMedia({ media: "print" });
  await expect(page.getByTestId("print-brief")).toBeVisible();
  await expect(page.getByTestId("print-brief")).toContainText("Questions for the client");
  await expect(page.getByTestId("review-request-button")).toBeHidden();
  const color = await page.getByTestId("print-brief").evaluate((el) => getComputedStyle(el).color);
  expect(color).toBe("rgb(15, 23, 42)");
  await page.emulateMedia({ media: "screen" });
  await expect(page.getByTestId("print-brief")).toBeHidden();
});

test("a message shared from another app lands in the text box", async ({ page, request }) => {
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest.share_target).toMatchObject({ action: "/share", method: "POST" });

  // The share sheet posts a form to /share; the message must not end up in the URL.
  await page.goto("/");
  await page.evaluate(() => {
    const f = Object.assign(document.createElement("form"), { method: "POST", action: "/share" });
    f.innerHTML = '<input name="text" value="Bhai gym website chahiye, next week tak">';
    document.body.append(f);
    f.submit();
  });
  await expect(page.getByTestId("paste-textarea")).toHaveValue("Bhai gym website chahiye, next week tak");
  expect(page.url()).not.toContain("Bhai");
  await page.reload();
  await expect(page.getByTestId("paste-textarea")).not.toHaveValue(/Bhai gym/);
});

test("the opening logo plays once per tab and never blocks clicks", async ({ page }) => {
  const splash = page.locator(".splash");
  await expect(splash).toHaveCSS("pointer-events", "none");
  await page.getByTestId("sample-option-sample_hinglish").click(); // works while the logo is still on screen
  await expect(splash).toBeHidden({ timeout: 3000 });
  await page.reload();
  await expect(splash).toHaveCSS("display", "none");
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("the opening logo is skipped", async ({ page }) => {
    await expect(page.locator(".splash")).toHaveCSS("display", "none");
  });
});
