import { describe, expect, it } from "vitest";
import { MOCK_REVIEW_RESPONSE } from "@/lib/mockReviewResponse";
import { ReviewResponse, type Item } from "@/lib/schema";
import { computeClarityScore, getClarityBand } from "@/lib/brief/clarity";
import { derive } from "@/lib/brief/assemble";

describe("lib/brief/clarity.ts", () => {
  it("computes deterministic Clarity Score for worked example", () => {
    // scope 10 confirmed + design_refs 8 and deadline 14 unclear at half credit + missing 0 = 21
    const score = computeClarityScore(MOCK_REVIEW_RESPONSE.items);
    expect(score).toBe(21);
    expect(getClarityBand(score)).toBe("Not ready to quote");
  });

  it("gives unclear half credit and missing none, taking the best label per field", () => {
    const item = (field: Item["field"], label: Item["label"]) => ({ ...MOCK_REVIEW_RESPONSE.items[0], id: `${field}-${label}`, field, label });
    expect(computeClarityScore([item("budget", "unclear")])).toBe(7);
    expect(computeClarityScore([item("budget", "missing")])).toBe(0);
    expect(computeClarityScore([item("budget", "unclear"), item("budget", "confirmed")])).toBe(14);
  });

  it("maps Clarity Score bands accurately", () => {
    expect(getClarityBand(0)).toBe("Not ready to quote");
    expect(getClarityBand(39)).toBe("Not ready to quote");
    expect(getClarityBand(40)).toBe("Needs answers");
    expect(getClarityBand(79)).toBe("Needs answers");
    expect(getClarityBand(80)).toBe("Ready to quote");
    expect(getClarityBand(100)).toBe("Ready to quote");
  });

  it("keeps a high score at Needs answers while any item is still unclear", () => {
    expect(getClarityBand(89, true)).toBe("Needs answers");
    expect(getClarityBand(39, true)).toBe("Not ready to quote");
    const items: Item[] = MOCK_REVIEW_RESPONSE.items.map((i) => ({ ...i, label: "confirmed" }));
    expect(derive(items).brief.clarityBand).toBe("Ready to quote");
    items[0] = { ...items[0], label: "unclear" };
    const r = derive(items);
    expect(r.clarityScore).toBeGreaterThanOrEqual(80);
    expect(r.brief.clarityBand).toBe("Needs answers");
  });
});

describe("lib/brief/assemble.ts", () => {
  it("derives brief, 10 checklist rows, and max 8 ranked questions from items", () => {
    const result = derive(MOCK_REVIEW_RESPONSE.items);

    expect(result.clarityScore).toBe(21);
    expect(result.brief.confirmed).toHaveLength(1);
    expect(result.brief.confirmed[0].quote).toBe("build a website");
    expect(result.brief.toBeConfirmed).toHaveLength(9);
    expect(result.checklist).toHaveLength(10);
    expect(result.questions.length).toBeGreaterThanOrEqual(5);
    expect(result.questions.length).toBeLessThanOrEqual(8);
  });

  it("validates MOCK_REVIEW_RESPONSE against ReviewResponse Zod contract", () => {
    const parsed = ReviewResponse.safeParse(MOCK_REVIEW_RESPONSE);
    expect(parsed.success).toBe(true);
  });
});
