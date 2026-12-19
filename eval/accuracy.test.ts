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
  source?: string;
  labellers?: string[];
  heldOut?: boolean;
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

// A source counts once it can be checked: a link, or a note that the client shared it with permission.
const cited = (source?: string) => /^https?:\/\//.test(source ?? "") || source === "shared-with-permission";
// "draft" is a placeholder, not a person.
const humans = (labellers?: string[]) => (labellers ?? []).filter((l) => l.trim() && l !== "draft").length;

it("reports the benchmark on eval/corpus/real.json by writing style, project type and split", () => {
  type Tally = { ok: number; total: number; flagged: number; gaps: number };
  const groups = new Map<string, Tally>();
  const add = (key: string, ok: boolean, gap: boolean, flagged: boolean) => {
    const t = groups.get(key) ?? { ok: 0, total: 0, flagged: 0, gaps: 0 };
    t.total++;
    if (ok) t.ok++;
    if (gap) t.gaps++;
    if (gap && flagged) t.flagged++;
    groups.set(key, t);
  };
  let inventedQuotes = 0;
  const reqs = realCorpus as Labelled[];

  for (const req of reqs) {
    const type = req.projectType ?? "website";
    const items = reviewRules(req.text, type).items;
    // Every quote shown to the user, Confirmed or Unclear, must be the client's exact words.
    for (const item of items) if (item.label !== "missing" && (!item.quote || !req.text.includes(item.quote))) inventedQuotes++;

    const keys = ["Overall", `Style: ${req.style ?? "unknown"}`, `Type: ${type}`, `Split: ${req.heldOut ? "held out (not used for tuning)" : "used for tuning"}`];
    for (const [field, want] of Object.entries(req.labels)) {
      const got = items.find((i) => i.field === field)?.label;
      for (const k of keys) add(k, got === want.label, want.label !== "confirmed", Boolean(got && got !== "confirmed"));
    }
  }

  const f = (a: number, b: number) => (b ? `${a}/${b} (${((100 * a) / b).toFixed(1)}%)` : "n/a");
  const lines = [...groups].sort(([a], [b]) => (a === "Overall" ? -1 : b === "Overall" ? 1 : a.localeCompare(b))).map(([k, t]) => `  ${k}: accuracy ${f(t.ok, t.total)}, gap recall ${f(t.flagged, t.gaps)}`);
  console.log(
    [
      `Real benchmark (rules), ${reqs.length} requests, invented quotes: ${inventedQuotes}`,
      ...lines,
      `  Sources cited: ${reqs.filter((r) => cited(r.source)).length}/${reqs.length}; labelled by two people: ${reqs.filter((r) => humans(r.labellers) >= 2).length}/${reqs.length}`,
    ].join("\n"),
  );

  const all = groups.get("Overall")!;
  expect(inventedQuotes).toBe(0);
  expect(all.flagged / all.gaps).toBeGreaterThanOrEqual(0.9);
});
