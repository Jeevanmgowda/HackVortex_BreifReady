import { describe, expect, it } from "vitest";
import { buildHighlightSegments } from "@/lib/highlight";
import type { Item } from "@/lib/schema";

function makeItem(overrides: Partial<Item> & { id: string }): Item {
  return {
    id: overrides.id,
    field: overrides.field ?? "scope",
    label: overrides.label ?? "confirmed",
    quote: overrides.quote ?? null,
    reason: overrides.reason ?? "Reason",
    question: overrides.question ?? null,
    impact: overrides.impact ?? "scope",
    needsReview: overrides.needsReview ?? false,
  };
}

describe("lib/highlight.ts", () => {
  it("returns empty array for empty text", () => {
    expect(buildHighlightSegments("", [])).toEqual([]);
  });

  it("highlights exact matching substrings and skips missing or non-matching quotes", () => {
    const text = "Build a 5-page marketing website within 6 weeks for $3,500.";
    const items: Item[] = [
      makeItem({ id: "i1", field: "pages", label: "confirmed", quote: "5-page marketing website" }),
      makeItem({ id: "i2", field: "deadline", label: "unclear", quote: "within 6 weeks" }),
      makeItem({ id: "i3", field: "budget", label: "missing", quote: "$3,500" }),
      makeItem({ id: "i4", field: "hosting", label: "confirmed", quote: "nonexistent quote" }),
    ];

    const segs = buildHighlightSegments(text, items);
    expect(segs.map((s) => s.text).join("")).toBe(text);

    const pagesSeg = segs.find((s) => s.itemId === "i1");
    expect(pagesSeg?.text).toBe("5-page marketing website");
    expect(pagesSeg?.label).toBe("confirmed");

    const deadlineSeg = segs.find((s) => s.itemId === "i2");
    expect(deadlineSeg?.text).toBe("within 6 weeks");
    expect(deadlineSeg?.label).toBe("unclear");

    // Missing items never produce highlighted segments
    expect(segs.some((s) => s.itemId === "i3")).toBe(false);
    expect(segs.some((s) => s.itemId === "i4")).toBe(false);
  });

  it("splits overlapping spans and retains all covering itemIds", () => {
    const text = "We need an e-commerce store with Stripe checkout by May 30.";
    const items: Item[] = [
      makeItem({
        id: "scope-item",
        field: "scope",
        label: "confirmed",
        quote: "an e-commerce store with Stripe checkout",
      }),
      makeItem({
        id: "payment-item",
        field: "features",
        label: "unclear",
        quote: "Stripe checkout",
      }),
    ];

    const segs = buildHighlightSegments(text, items);
    expect(segs.map((s) => s.text).join("")).toBe(text);

    const sharedSeg = segs.find((s) => s.text === "Stripe checkout");
    expect(sharedSeg).toBeDefined();
    expect(sharedSeg?.label).toBe("unclear");
    expect(sharedSeg?.itemIds).toEqual(
      expect.arrayContaining(["scope-item", "payment-item"]),
    );

    const firstPart = segs.find((s) => s.text === "an e-commerce store with ");
    expect(firstPart?.itemIds).toEqual(["scope-item"]);
    expect(firstPart?.label).toBe("confirmed");
  });

  it("keeps HTML-like characters as plain text strings for safe React rendering", () => {
    const text = "Use <script>alert(1)</script> safely in notes.";
    const items: Item[] = [
      makeItem({
        id: "xss-1",
        field: "scope",
        label: "confirmed",
        quote: "<script>alert(1)</script>",
      }),
    ];

    const segs = buildHighlightSegments(text, items);
    const matched = segs.find((s) => s.itemId === "xss-1");
    expect(matched?.text).toBe("<script>alert(1)</script>");
  });
});
