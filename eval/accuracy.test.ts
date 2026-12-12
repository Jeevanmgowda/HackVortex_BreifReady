// Rules-mode accuracy on the labelled test set. Run alone with `npm run eval`.
// Self-check only: the same team wrote the rules and the labels.
import { expect, it } from "vitest";
import corpus from "./corpus/synthetic.json";
import { reviewRules } from "@/lib/review";

type Labelled = { id: string; text: string; labels: Record<string, { label: string }> };

it("rules mode labels the test set as expected", () => {
  let ok = 0;
  let total = 0;
  const misses: string[] = [];
  for (const req of corpus as Labelled[]) {
    const items = reviewRules(req.text).items;
    for (const [field, want] of Object.entries(req.labels)) {
      total++;
      const got = items.find((i) => i.field === field)?.label;
      if (got === want.label) ok++;
      else misses.push(`${req.id}.${field}: want ${want.label}, got ${got}`);
    }
  }
  console.log(`Rules accuracy: ${ok}/${total} (${((100 * ok) / total).toFixed(1)}%)\n${misses.join("\n")}`);
  // Guard against regressions; raise this when the rules improve.
  expect(ok / total).toBeGreaterThanOrEqual(0.95);
});
