import { describe, expect, it } from "vitest";
import { DRAFT_VERSION, readDraft } from "@/lib/draft";
import { reviewRules } from "@/lib/review";

describe("lib/draft.ts readDraft", () => {
  it("migrates plain text, the zustand wrapper and v1 drafts", () => {
    expect(readDraft("hello there")).toEqual({ v: DRAFT_VERSION, text: "hello there" });
    expect(readDraft(JSON.stringify({ state: { text: "old", checkedFields: { scope: true } } }))).toEqual({
      v: DRAFT_VERSION,
      text: "old",
      checkedFields: { scope: true },
    });
    expect(readDraft(JSON.stringify({ text: "v1", answers: "ans" }))).toEqual({ v: DRAFT_VERSION, text: "v1", answers: "ans" });
  });

  it("keeps broken JSON as text instead of losing it", () => {
    expect(readDraft("{not json")).toEqual({ v: DRAFT_VERSION, text: "{not json" });
  });

  it("restores a valid saved review and drops one that fails the schema", () => {
    const text = "Build a modern website quickly.";
    const result = reviewRules(text);
    const ok = readDraft(JSON.stringify({ v: 2, text, review: { reviewed: text, result } }));
    expect(ok.review?.result.clarityScore).toBe(result.clarityScore);
    const bad = readDraft(JSON.stringify({ v: 2, text, review: { reviewed: text, result: { items: "nope" } } }));
    expect(bad.review).toBeUndefined();
    expect(bad.text).toBe(text);
  });
});
