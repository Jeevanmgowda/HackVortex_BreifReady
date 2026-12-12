import { describe, expect, it } from "vitest";
import { buildHighlightSegments } from "@/lib/highlight";
import type { Item } from "@/lib/schema";

function makeItem(overrides: Partial<Item>): Item {
  return {
    id: "item_1",
    field: "scope",
    label: "confirmed",
    quote: null,
    reason: "Reason",
    question: null,
    impact: "scope",
    needsReview: false,
    ...overrides,
  };
}

describe("lib/highlight.ts", () => {
  it("highlights exact substring quotes and preserves surrounding text", () => {
    const text = "Hi, we need a website that looks modern quickly.";
    const items = [
      makeItem({ id: "i1", field: "scope", label: "confirmed", quote: "website" }),
      makeItem({ id: "i2", field: "design_refs", label: "unclear", quote: "modern" }),
    ];

    const segs = buildHighlightSegments(text, items);
    expect(segs.map((s) => s.text).join("")).toBe(text);

    const marks = segs.filter((s) => s.label !== null);
    expect(marks).toHaveLength(2);
    expect(marks[0]).toMatchObject({ text: "website", itemId: "i1", label: "confirmed" });
    expect(marks[1]).toMatchObject({ text: "modern", itemId: "i2", label: "unclear" });
  });

  it("handles overlapping spans cleanly and prefers unclear label", () => {
    const text = "Build a modern website";
    const items = [
      makeItem({ id: "i1", field: "scope", label: "confirmed", quote: "modern website" }),
      makeItem({ id: "i2", field: "design_refs", label: "unclear", quote: "modern" }),
    ];

    const segs = buildHighlightSegments(text, items);
    expect(segs.map((s) => s.text).join("")).toBe(text);
    const overlapSeg = segs.find((s) => s.text === "modern");
    expect(overlapSeg?.label).toBe("unclear");
    expect(overlapSeg?.itemIds).toEqual(["i1", "i2"]);
  });

  it("keeps HTML-like input inert as plain text segments", () => {
    const text = "<script>alert(1)</script> build a website";
    const items = [
      makeItem({ id: "i1", field: "scope", label: "confirmed", quote: "build a website" }),
    ];
    const segs = buildHighlightSegments(text, items);
    expect(segs[0]).toMatchObject({
      text: "<script>alert(1)</script> ",
      itemId: null,
      label: null,
    });
  });
});
