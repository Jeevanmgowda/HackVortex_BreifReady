import samples from "@/data/samples.json";
import { buildHighlightSegments } from "@/lib/highlight";
import { reviewRules } from "@/lib/review";
import type { Label } from "@/lib/schema";

// The landing page's example is real output: the built-in rules run on the Hinglish sample at build time.
// Nothing here is typed in by hand, so the page can never show a result the product would not give.
const sample = samples.samples.find((s) => s.id === "sample_hinglish")!;
export const exampleText = sample.text;
export const example = reviewRules(sample.text);
export const exampleSegments = buildHighlightSegments(sample.text, example.items);
export const exampleCounts = (["confirmed", "unclear", "missing"] as Label[]).map((label) => ({
  label,
  count: example.checklist.filter((c) => c.status === label).length,
}));
