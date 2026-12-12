import { afterEach, describe, expect, it, vi } from "vitest";
import {
  computeMergeSummary,
  mergeReview,
  mockMergeReview,
  submitAnswerMerge,
} from "@/lib/mergeClient";
import { reviewRules } from "@/lib/review";

describe("lib/mergeClient.ts", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("promotes previously missing fields when client answers confirm them verbatim", () => {
    const original = "Hi, we need a simple 5-page marketing website for our bakery.";
    const initial = reviewRules(original);
    const answers = "Our budget is $4,500 and we need it launched by June 15, 2026.";

    const updated = mockMergeReview(original, answers, initial.items, "rules");
    const summary = computeMergeSummary(initial, updated);

    const budgetItem = updated.items.find((i) => i.field === "budget");
    const deadlineItem = updated.items.find((i) => i.field === "deadline");

    expect(budgetItem?.label).toBe("confirmed");
    expect(budgetItem?.quote).toContain("$4,500");
    expect(answers).toContain(budgetItem?.quote ?? "");

    expect(deadlineItem?.label).toBe("confirmed");
    expect(summary.nextScore).toBeGreaterThan(summary.prevScore);
    expect(summary.changes.some((c) => c.field === "budget")).toBe(true);
    expect(summary.remainingQuestions).toBe(updated.questions.length);
  });

  it("keeps contradictory client answers unclear with a clarifying question instead of confirming", () => {
    const original =
      "We need a 5-page website with a budget of $5,000 launching by May 1.";
    const initial = reviewRules(original);
    const prevBudget = initial.items.find((i) => i.field === "budget");
    expect(prevBudget?.label).toBe("confirmed");

    const contradictingAnswers = "Actually our budget is $2,000.";
    const updated = mockMergeReview(
      original,
      contradictingAnswers,
      initial.items,
      "rules",
    );

    const mergedBudget = updated.items.find((i) => i.field === "budget");
    expect(mergedBudget?.label).toBe("unclear");
    expect(mergedBudget?.reason).toContain("differs from original request");
    expect(mergedBudget?.question).toBeTruthy();
  });

  it("keeps a confirmed field when the answer quotes it with different words or the same number", () => {
    // Live Hybrid case: Gemini tagged the pages sentence as scope too, which used to downgrade scope.
    const original = "Hi, we need you to build a website that looks modern, and we need it quickly.";
    const answers = "We need 4 pages: Home, Menu, About and Contact. Budget is Rs 60,000.";
    const initial = reviewRules(original);
    const prev = [
      ...initial.items.filter((i) => i.field !== "budget"),
      { id: "item_budget", field: "budget", label: "confirmed", quote: "Rs 60,000", reason: "Stated.", question: null, impact: null, needsReview: false },
    ] as typeof initial.items;
    const fromAnswers = [
      { id: "a1", field: "scope", label: "confirmed", quote: "We need 4 pages: Home, Menu, About and Contact.", reason: "Stated.", question: null, impact: null, needsReview: false },
      { id: "a2", field: "budget", label: "confirmed", quote: "Budget is Rs 60,000", reason: "Stated.", question: null, impact: null, needsReview: false },
    ] as typeof initial.items;

    const merged = mergeReview(original, answers, fromAnswers, prev, "hybrid").items;

    expect(merged.find((i) => i.field === "scope")).toMatchObject({ label: "confirmed", quote: "need you to build a website" });
    expect(merged.find((i) => i.field === "budget")).toMatchObject({ label: "confirmed", quote: "Rs 60,000" });
  });

  it("falls back to mockMergeReview cleanly when POST /api/merge is unavailable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
      }),
    );

    const original = "We want a portfolio site with Home, About, and Contact pages.";
    const initial = reviewRules(original);

    const { response, usedMock } = await submitAnswerMerge({
      text: original,
      answers: "Budget is $3,000.",
      mode: "rules",
      prevItems: initial.items,
    });

    expect(usedMock).toBe(true);
    expect(response.items.find((i) => i.field === "budget")?.label).toBe("confirmed");
  });

  it("uses the live /api/merge response when backend returns a valid ReviewResponse", async () => {
    const original = "We want a portfolio site with Home, About, and Contact pages.";
    const initial = reviewRules(original);
    const answers = "Budget is $3,000.";
    const expected = mockMergeReview(original, answers, initial.items, "hybrid");

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => expected,
      }),
    );

    const { response, usedMock } = await submitAnswerMerge({
      text: original,
      answers,
      mode: "hybrid",
      prevItems: initial.items,
    });

    expect(usedMock).toBe(false);
    expect(response.clarityScore).toBe(expected.clarityScore);
  });
});
