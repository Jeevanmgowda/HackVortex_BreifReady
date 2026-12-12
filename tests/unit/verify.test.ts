import { describe, expect, it } from "vitest";
import type { Item } from "@/lib/schema";
import {
  ensureChecklistFields,
  runVerifyGates,
  verifyQuotes,
  verifyVague,
  WEBSITE_CHECKLIST,
} from "@/lib/verify";

const SAMPLE_TEXT = "Hi, we need you to build a website that looks modern, and we need it quickly";

describe("lib/verify/quote.ts", () => {
  it("keeps confirmed item when quote is an exact substring", () => {
    const items: Item[] = [
      {
        id: "1",
        field: "scope",
        label: "confirmed",
        quote: "build a website",
        reason: "Stated.",
        question: null,
        impact: "scope",
        needsReview: false,
      },
    ];

    const res = verifyQuotes(items, SAMPLE_TEXT);
    expect(res[0].label).toBe("confirmed");
    expect(res[0].needsReview).toBe(false);
  });

  it("downgrades fabricated quote to unclear with needsReview=true", () => {
    const items: Item[] = [
      {
        id: "1",
        field: "budget",
        label: "confirmed",
        quote: "$5,000",
        reason: "Invented.",
        question: null,
        impact: "cost",
        needsReview: false,
      },
    ];

    const res = verifyQuotes(items, SAMPLE_TEXT);
    expect(res[0].label).toBe("unclear");
    expect(res[0].needsReview).toBe(true);
    expect(res[0].reason).toContain("Quote not found");
  });

  it("forces quote to null for missing items", () => {
    const items: Item[] = [
      {
        id: "1",
        field: "pages",
        label: "missing",
        quote: "some leftover text",
        reason: "Missing.",
        question: "Which pages?",
        impact: "scope",
        needsReview: false,
      },
    ];

    const res = verifyQuotes(items, SAMPLE_TEXT);
    expect(res[0].quote).toBeNull();
  });
});

describe("lib/verify/vague.ts", () => {
  it("demotes confirmed item containing a vague term to unclear", () => {
    const items: Item[] = [
      {
        id: "1",
        field: "design_refs",
        label: "confirmed",
        quote: "modern",
        reason: "Style mentioned.",
        question: null,
        impact: null,
        needsReview: false,
      },
    ];

    const res = verifyVague(items);
    expect(res[0].label).toBe("unclear");
    expect(res[0].reason).toBe("No shared meaning; ask for example sites");
    expect(res[0].question).toBeTruthy();
  });

  it("does not alter confirmed items without vague terms", () => {
    const items: Item[] = [
      {
        id: "1",
        field: "scope",
        label: "confirmed",
        quote: "build a website",
        reason: "Clear deliverable.",
        question: null,
        impact: "scope",
        needsReview: false,
      },
    ];

    const res = verifyVague(items);
    expect(res[0].label).toBe("confirmed");
  });
});

describe("lib/verify/checklist.ts & runVerifyGates", () => {
  it("injects all missing checklist fields so all 10 are always present", () => {
    const items: Item[] = [
      {
        id: "1",
        field: "scope",
        label: "confirmed",
        quote: "build a website",
        reason: "Stated.",
        question: null,
        impact: "scope",
        needsReview: false,
      },
    ];

    const res = ensureChecklistFields(items);
    expect(res).toHaveLength(WEBSITE_CHECKLIST.length);
    const budget = res.find((it) => it.field === "budget");
    expect(budget?.label).toBe("missing");
    expect(budget?.quote).toBeNull();
  });

  it("runs all 3 gates in sequence and guarantees zero invented facts", () => {
    const raw: Item[] = [
      {
        id: "1",
        field: "scope",
        label: "confirmed",
        quote: "build a website",
        reason: "Stated.",
        question: null,
        impact: "scope",
        needsReview: false,
      },
      {
        id: "2",
        field: "design_refs",
        label: "confirmed",
        quote: "modern",
        reason: "Style.",
        question: null,
        impact: "scope",
        needsReview: false,
      },
      {
        id: "3",
        field: "budget",
        label: "confirmed",
        quote: "$10,000",
        reason: "Hallucinated.",
        question: null,
        impact: "cost",
        needsReview: false,
      },
    ];

    const verified = runVerifyGates(raw, SAMPLE_TEXT);
    expect(verified).toHaveLength(10);
    expect(verified.find((i) => i.field === "scope")?.label).toBe("confirmed");
    expect(verified.find((i) => i.field === "design_refs")?.label).toBe("unclear");
    expect(verified.find((i) => i.field === "budget")?.label).toBe("unclear");
    expect(verified.find((i) => i.field === "budget")?.needsReview).toBe(true);
  });
});
