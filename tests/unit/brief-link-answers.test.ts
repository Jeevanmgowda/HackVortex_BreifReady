import { expect, it } from "vitest";
import { reviewWithAnswers } from "@/lib/briefLink";
import { reviewRules } from "@/lib/review";

const text = "Hi, we need you to build a website that looks modern, and we need it quickly.";
const at = "2026-12-19T15:00:00.000Z";

it("merges the client's link answers into the builder's review: score, items and questions", () => {
  const before = reviewRules(text);
  const after = reviewWithAnswers(text, before, [
    { field: "pages", question: "Which pages?", answer: "Home, Services and Contact pages", at },
    { field: "budget", question: "Budget?", answer: "15000 rupees", at },
  ]);
  const label = (f: string) => after.items.find((i) => i.field === f)?.label;
  expect(label("pages")).toBe("confirmed");
  expect(label("budget")).toBe("confirmed");
  expect(after.clarityScore).toBeGreaterThan(before.clarityScore);
  expect(after.questions.map((q) => q.field)).not.toContain("budget");
});

it("leaves the review alone with no answers, and gives the same result when polled again", () => {
  const before = reviewRules(text);
  expect(reviewWithAnswers(text, before, [])).toBe(before);
  const answers = [{ field: "budget" as const, question: "Budget?", answer: "not sure yet", at }];
  const once = reviewWithAnswers(text, before, answers);
  expect(once.items.find((i) => i.field === "budget")?.label).toBe("unclear");
  expect(reviewWithAnswers(text, before, answers)).toEqual(once);
});
