import { expect, it } from "vitest";
// @ts-expect-error plain .mjs script, no types
import { agreement, fromCorpus, parseCsv, readSheet, sheet } from "./labels.mjs";

const corpus = [
  { id: "r1", text: 'Bhai, "jaldi" chahiye\nbudget 20 hazar', labels: { deadline: { label: "unclear" }, budget: { label: "confirmed" } } },
  { id: "r2", text: "Need a site", labels: { deadline: { label: "missing" }, budget: { label: "missing" } } },
];

it("writes a sheet that reads back, text with commas, quotes and newlines included", () => {
  const rows = parseCsv(sheet(corpus));
  expect(rows[0]).toEqual(["id", "field", "label", "text"]);
  expect(rows[1]).toEqual(["r1", "deadline", "", corpus[0].text]);
  expect(rows).toHaveLength(5);
});

it("reads a filled sheet, skipping blank or unknown labels", () => {
  const filled = 'id,field,label,text\nr1,deadline,Unclear,"x, y"\r\nr1,budget,maybe,\nr2,deadline,missing,\nr2,budget,,\n';
  const { labels, blank } = readSheet("\uFEFF" + filled);
  expect(Object.fromEntries(labels)).toEqual({ "r1.deadline": "unclear", "r2.deadline": "missing" });
  expect(blank).toBe(2);
});

it("computes agreement and Cohen's kappa, and lists disagreements", () => {
  const a = fromCorpus(corpus).labels;
  expect(agreement(a, a)).toMatchObject({ n: 4, agreed: 4, kappa: 1, disagreements: [] });
  const b = new Map(a);
  b.set("r1.budget", "unclear");
  const r = agreement(a, b);
  expect(r).toMatchObject({ n: 4, agreed: 3, disagreements: ["r1.budget: confirmed vs unclear"] });
  // po = 0.75, pe = 0.5*0.5 (missing) + 0.25*0.5 (unclear) + 0.25*0 (confirmed) = 0.375 -> kappa 0.6
  expect(r.kappa).toBeCloseTo(0.6, 5);
});
