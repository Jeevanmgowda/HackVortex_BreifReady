// Second-labeller workflow for eval/corpus/real.json. Plain Node, no dependencies.
//   node eval/labels.mjs sheet <name>         -> eval/labels/<name>.csv, one row per request and field, label column empty
//   node eval/labels.mjs agree <a> <b>        -> agreement and Cohen's kappa; <a>/<b> are CSV paths or "corpus" (the labels in real.json)
// Fill the label column with confirmed, unclear or missing, working alone and without looking at real.json.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const LABELS = ["confirmed", "unclear", "missing"];
const CORPUS = new URL("./corpus/real.json", import.meta.url);

const cell = (v) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** Rows to label: the request text only on its first row, so the sheet stays readable. */
export function sheet(corpus) {
  const rows = [["id", "field", "label", "text"]];
  for (const req of corpus) Object.keys(req.labels).forEach((f, i) => rows.push([req.id, f, "", i ? "" : req.text]));
  return rows.map((r) => r.map(cell).join(",")).join("\n") + "\n";
}

/** Minimal RFC 4180 reader: quoted cells, doubled quotes, commas and newlines inside quotes. */
export function parseCsv(src) {
  const rows = [];
  let row = [], v = "", q = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) {
      if (c === '"' && src[i + 1] === '"') { v += '"'; i++; }
      else if (c === '"') q = false;
      else v += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(v); v = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(v); rows.push(row); row = []; v = "";
    } else v += c;
  }
  if (v || row.length) { row.push(v); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

/** "id.field" -> label, from a filled sheet. Blank or unknown labels are left out and counted. */
export function readSheet(src) {
  const [head, ...body] = parseCsv(src.replace(/^\uFEFF/, ""));
  const at = (k) => head.indexOf(k);
  const out = new Map();
  let blank = 0;
  for (const r of body) {
    const label = (r[at("label")] ?? "").trim().toLowerCase();
    if (LABELS.includes(label)) out.set(`${r[at("id")]}.${r[at("field")]}`, label);
    else blank++;
  }
  return { labels: out, blank };
}

export function fromCorpus(corpus) {
  const out = new Map();
  for (const req of corpus) for (const [f, v] of Object.entries(req.labels)) out.set(`${req.id}.${f}`, v.label);
  return { labels: out, blank: 0 };
}

/** Percent agreement and Cohen's kappa over the keys both labelled; disagreements go to a third person. */
export function agreement(a, b) {
  const keys = [...a.keys()].filter((k) => b.has(k));
  const n = keys.length;
  const same = keys.filter((k) => a.get(k) === b.get(k)).length;
  const share = (m, l) => keys.filter((k) => m.get(k) === l).length / (n || 1);
  const pe = LABELS.reduce((s, l) => s + share(a, l) * share(b, l), 0);
  const po = n ? same / n : 0;
  return {
    n,
    agreed: same,
    kappa: pe === 1 ? 1 : (po - pe) / (1 - pe),
    disagreements: keys.filter((k) => a.get(k) !== b.get(k)).map((k) => `${k}: ${a.get(k)} vs ${b.get(k)}`),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const corpus = JSON.parse(readFileSync(CORPUS, "utf8"));
  const [cmd, x, y] = process.argv.slice(2);
  if (cmd === "sheet" && /^[\w-]+$/.test(x ?? "")) {
    const path = new URL(`./labels/${x}.csv`, import.meta.url);
    writeFileSync(path, sheet(corpus));
    console.log(`Wrote ${fileURLToPath(path)}. Fill the label column, then: node eval/labels.mjs agree corpus eval/labels/${x}.csv`);
  } else if (cmd === "agree" && x && y) {
    const load = (p) => (p === "corpus" ? fromCorpus(corpus) : readSheet(readFileSync(p, "utf8")));
    const [a, b] = [load(x), load(y)];
    const r = agreement(a.labels, b.labels);
    console.log(`Compared ${r.n} field decisions (${a.blank + b.blank} blank or unknown labels skipped).`);
    console.log(`Agreement: ${r.agreed}/${r.n} (${((100 * r.agreed) / (r.n || 1)).toFixed(1)}%), Cohen's kappa ${r.kappa.toFixed(2)}`);
    console.log(r.disagreements.length ? `For a third person to settle:\n${r.disagreements.map((d) => `- ${d}`).join("\n")}` : "No disagreements.");
  } else {
    console.log("Usage: node eval/labels.mjs sheet <name> | agree <a.csv|corpus> <b.csv|corpus>");
    process.exitCode = 1;
  }
}
