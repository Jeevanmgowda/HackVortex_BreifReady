// Scope-change check on the labelled follow-up messages. Run alone with `npm run eval:scope`.
// Self-check only: the same person wrote the check and the labels (see eval/corpus/scope.json).
// Prints a Markdown table; copy it into eval/scope-latest.md by hand (tests never write files).
import { expect, it } from "vitest";
import corpus from "./corpus/scope.json";
import { checkScope, type ScopeKind } from "@/lib/scopeCheck";
import type { Field, ProjectType } from "@/lib/schema";

type Want = { field: string; kind: string };
type Tally = { tp: number; fp: number; fn: number; right: number; total: number };
const pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(1)}%` : "n/a");

it("flags New and Changed requests in follow-up messages", () => {
  const briefs = new Map(corpus.briefs.map((b) => [b.id, b]));
  const by = new Map<string, Tally>();
  const lines: string[] = [];
  let invented = 0;

  for (const m of corpus.messages) {
    const b = briefs.get(m.brief)!;
    const confirmed = Object.entries(b.confirmed).map(([field, quote]) => ({ field: field as Field, quote }));
    const got = checkScope(confirmed, m.message, b.projectType as ProjectType);
    invented += got.filter((g) => !m.message.includes(g.quote)).length;

    // A flag matches a label of the same kind and field; an "other" flag matches any field of its kind.
    const left: Want[] = [...m.expected];
    let tp = 0;
    for (const g of got) {
      const i = left.findIndex((w) => w.kind === (g.kind as ScopeKind) && (g.field === "other" || w.field === g.field));
      if (i >= 0) {
        tp++;
        left.splice(i, 1);
      }
    }
    const fp = got.length - tp;
    const fn = left.length;
    const ok = fp === 0 && fn === 0;
    for (const key of ["all", m.style]) {
      const t = by.get(key) ?? { tp: 0, fp: 0, fn: 0, right: 0, total: 0 };
      by.set(key, { tp: t.tp + tp, fp: t.fp + fp, fn: t.fn + fn, right: t.right + (ok ? 1 : 0), total: t.total + 1 });
    }
    if (!ok)
      lines.push(`- ${m.id} (${m.style}): want ${JSON.stringify(m.expected.map((w) => `${w.field}:${w.kind}`))}, got ${JSON.stringify(got.map((g) => `${g.field}:${g.kind}`))}`);
  }

  const rows = [...by].map(([k, t]) => `| ${k} | ${t.total} | ${pct(t.right, t.total)} | ${pct(t.tp, t.tp + t.fp)} | ${pct(t.tp, t.tp + t.fn)} |`);
  console.log(
    [
      "| Writing style | Messages | Messages fully right | Precision | Recall |",
      "|---|---|---|---|---|",
      ...rows,
      "",
      `Invented quotes: ${invented}`,
      "",
      "Misses:",
      ...lines,
    ].join("\n"),
  );

  const all = by.get("all")!;
  expect(invented).toBe(0);
  // Regression guards at the first measured run (see eval/scope-latest.md); raise them when the check improves.
  expect(all.tp / (all.tp + all.fp)).toBeGreaterThanOrEqual(0.95);
  expect(all.tp / (all.tp + all.fn)).toBeGreaterThanOrEqual(0.85);
});
