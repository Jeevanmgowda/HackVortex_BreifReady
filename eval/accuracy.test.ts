// Rules-mode accuracy on the labelled test set. Run alone with `npm run eval`.
// Self-check only: the same team wrote the rules and the labels.
import { expect, it } from "vitest";
import corpus from "./corpus/synthetic.json";
import realCorpus from "./corpus/real.json";
import { reviewRules } from "@/lib/review";

type Labelled = {
  id: string;
  style?: string;
  projectType?: "website" | "software";
  text: string;
  labels: Record<string, { label: string; quote: string | null }>;
};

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

// Plan §11 "Missing-decision recall": of the fields hand-labelled Unclear or Missing (a real gap),
// how many the tool also flags (anything but Confirmed). Missing one means the builder isn't warned.
it("rules mode flags the hand-labelled gaps", () => {
  let flagged = 0;
  let gaps = 0;
  const missed: string[] = [];
  for (const req of corpus as Labelled[]) {
    const items = reviewRules(req.text).items;
    for (const [field, want] of Object.entries(req.labels)) {
      if (want.label === "confirmed") continue;
      gaps++;
      const got = items.find((i) => i.field === field)?.label;
      if (got && got !== "confirmed") flagged++;
      else missed.push(`${req.id}.${field}: want ${want.label}, got ${got}`);
    }
  }
  console.log(`Missing-decision recall: ${flagged}/${gaps} (${((100 * flagged) / gaps).toFixed(1)}%)\n${missed.join("\n")}`);
  expect(flagged / gaps).toBeGreaterThanOrEqual(0.9); // plan target
});

it("reports benchmark accuracy grouped by writing style on eval/corpus/real.json", () => {
  const byStyle = new Map<string, { ok: number; total: number; flagged: number; gaps: number }>();
  let totalOk = 0;
  let totalFields = 0;
  let totalFlagged = 0;
  let totalGaps = 0;
  let inventedQuotes = 0;

  for (const req of realCorpus as Labelled[]) {
    const style = req.style ?? "unknown";
    const bucket = byStyle.get(style) ?? { ok: 0, total: 0, flagged: 0, gaps: 0 };
    const items = reviewRules(req.text, req.projectType ?? "website").items;

    for (const item of items) {
      // Every quote shown to the user, Confirmed or Unclear, must be the client's exact words.
      if (item.label !== "missing" && (!item.quote || !req.text.includes(item.quote))) {
        inventedQuotes++;
      }
    }

    for (const [field, want] of Object.entries(req.labels)) {
      const got = items.find((i) => i.field === field)?.label;
      totalFields++;
      bucket.total++;
      if (got === want.label) {
        totalOk++;
        bucket.ok++;
      }
      if (want.label !== "confirmed") {
        totalGaps++;
        bucket.gaps++;
        if (got && got !== "confirmed") {
          totalFlagged++;
          bucket.flagged++;
        }
      }
    }
    byStyle.set(style, bucket);
  }

  const lines = [`Real benchmark (rules): ${totalOk}/${totalFields} (${((100 * totalOk) / totalFields).toFixed(1)}%), gap recall ${totalFlagged}/${totalGaps} (${((100 * totalFlagged) / totalGaps).toFixed(1)}%), invented quotes: ${inventedQuotes}`];
  for (const [style, b] of byStyle.entries()) {
    lines.push(`  - ${style}: accuracy ${b.ok}/${b.total} (${((100 * b.ok) / b.total).toFixed(1)}%), gap recall ${b.flagged}/${b.gaps} (${((100 * b.flagged) / b.gaps).toFixed(1)}%)`);
  }
  console.log(lines.join("\n"));

  expect(inventedQuotes).toBe(0);
  expect(totalFlagged / totalGaps).toBeGreaterThanOrEqual(0.9);
});
