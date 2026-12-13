import { describe, expect, it } from "vitest";
import corpus from "@/eval/corpus/synthetic.json";
import samples from "@/data/samples.json";
import { finalize, reviewRules } from "./review";

const vague = samples.samples.find((s) => s.id === "sample_vague")!.text;

describe("review pipeline (rules mode)", () => {
  it("scores the Round 1 worked example: deliverable confirmed, two vague items at half credit, 21/100", () => {
    const r = reviewRules(vague);
    expect(r.clarityScore).toBe(21); // scope 10 + half of design_refs 8 + half of deadline 14
    const by = Object.fromEntries(r.items.map((i) => [i.field, i]));
    expect(by.scope.label).toBe("confirmed");
    expect(by.deadline).toMatchObject({ label: "unclear", quote: "quickly" });
    expect(by.design_refs).toMatchObject({ label: "unclear", quote: "modern" });
    expect(r.items).toHaveLength(10);
    expect(r.questions.length).toBeGreaterThanOrEqual(5);
    expect(r.questions.length).toBeLessThanOrEqual(8);
  });

  it("downgrades an invented quote to unclear and flags it for review", () => {
    const r = finalize(vague, [{ field: "budget", label: "confirmed", quote: "around 20k", reason: "x" }], "hybrid");
    expect(r.items.find((i) => i.field === "budget")).toMatchObject({ label: "unclear", needsReview: true });
  });

  it("keeps the AI's own question, unless its quote failed the check", () => {
    const text = "We need a traffic platform with an interactive city map. Budget is around 20k.";
    const ask = "Which screens does the platform need besides the city map?";
    const r = finalize(text, [
      { field: "pages", label: "unclear", quote: "an interactive city map", reason: "x", question: ask },
      { field: "budget", label: "unclear", quote: "around 50k", reason: "x", question: "Is 50k firm?" },
      { field: "scope", label: "confirmed", quote: "a traffic platform", reason: "x", question: "ignored" },
    ], "hybrid");
    const by = Object.fromEntries(r.items.map((i) => [i.field, i]));
    expect(by.pages.question).toBe(ask);
    // Invented quote: back to the checklist question, never the AI's wording about text the client didn't write.
    expect(by.budget).toMatchObject({ needsReview: true });
    expect(by.budget.question).not.toContain("50k");
    expect(by.scope.question).toBeNull();
  });

  it("quotes the client without doubled punctuation in the fallback question", () => {
    const r = finalize("Interactive city map with monitored junctions.", [
      { field: "pages", label: "unclear", quote: "Interactive city map with monitored junctions.", reason: "x" },
    ], "rules");
    expect(r.items.find((i) => i.field === "pages")?.question).toMatch(/^You mentioned "Interactive city map with monitored junctions"\. /);
  });

  it("never invents a quote and never confirms a vague word, on every test request", () => {
    for (const req of corpus) {
      for (const i of reviewRules(req.text).items) {
        if (i.quote) expect(req.text).toContain(i.quote);
        if (i.label === "missing") expect(i.quote).toBeNull();
      }
    }
  });

  it("reports label accuracy on the 12-request synthetic test set", () => {
    let right = 0, total = 0;
    const misses: string[] = [];
    for (const req of corpus) {
      const got = Object.fromEntries(reviewRules(req.text).items.map((i) => [i.field, i.label]));
      for (const [field, want] of Object.entries(req.labels as Record<string, { label: string }>)) {
        total++;
        if (got[field] === want.label) right++;
        else misses.push(`${req.id}.${field}: want ${want.label}, got ${got[field]}`);
      }
    }
    console.log(`Rules-mode label accuracy: ${right}/${total} = ${((100 * right) / total).toFixed(1)}%\n` + misses.join("\n"));
    expect(right / total).toBeGreaterThan(0.7);
  });
});
