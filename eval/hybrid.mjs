// AI-path accuracy and response time against a running site (default: the live one).
// Run: npm run eval:hybrid   (or BASE_URL=http://localhost:3000 npm run eval:hybrid)
// CORPUS=real runs the 30-request benchmark (eval/corpus/real.json) and writes eval/hybrid-real-latest.md, with results per writing style.
// Calls are spaced ~7 s apart to stay under the API's 10-a-minute limit. Writes eval/hybrid-latest.md.
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "https://hack-vortex-breif-ready.vercel.app";
const NAME = process.env.CORPUS === "real" ? "real" : "synthetic";
const corpus = JSON.parse(readFileSync(new URL(`./corpus/${NAME}.json`, import.meta.url), "utf8"));
const OUT = NAME === "real" ? "./hybrid-real-latest.md" : "./hybrid-latest.md";
const byStyle = new Map();
const sha = (() => { try { return execSync("git rev-parse --short HEAD").toString().trim(); } catch { return "unknown"; } })();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let ok = 0, total = 0, gaps = 0, flagged = 0, invented = 0, ai = 0;
const times = [], misses = [], scores = [];
for (const [n, req] of corpus.entries()) {
  if (n) await sleep(7000);
  const t0 = performance.now();
  const res = await fetch(`${BASE}/api/review`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: req.text, mode: "hybrid", ...(req.projectType ? { projectType: req.projectType } : {}) }) });
  times.push(performance.now() - t0);
  if (!res.ok) throw new Error(`${req.id}: HTTP ${res.status}`);
  const r = await res.json();
  if (r.modeUsed === "hybrid") ai++;
  scores.push(`| ${req.id} | ${r.clarityScore} | ${r.brief.clarityBand} |`);
  for (const it of r.items) if (it.label !== "missing" && it.quote && !req.text.includes(it.quote)) invented++;
  const st = byStyle.get(req.style ?? "all") ?? { ok: 0, total: 0, gaps: 0, flagged: 0 };
  byStyle.set(req.style ?? "all", st);
  for (const [field, want] of Object.entries(req.labels)) {
    const got = r.items.find((i) => i.field === field)?.label;
    total++;
    st.total++;
    if (got === want.label) { ok++; st.ok++; } else misses.push(`${req.id}.${field}: want ${want.label}, got ${got}`);
    if (want.label !== "confirmed") { gaps++; st.gaps++; if (got && got !== "confirmed") { flagged++; st.flagged++; } }
  }
  process.stdout.write(`${req.id} ${r.modeUsed} ${Math.round(times.at(-1))} ms\n`);
}
const sorted = [...times].sort((a, b) => a - b);
const pct = (p) => Math.round(sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)]);
const f = (a, b) => `${a}/${b} (${((100 * a) / b).toFixed(1)}%)`;
const md = `# AI-path eval (${new Date().toISOString().slice(0, 10)})

Site: ${BASE} · repo commit when run: \`${sha}\` · ${corpus.length} requests from \`eval/corpus/${NAME}.json\`.
Self-check only: the same team wrote the requests and the labels, and the AI may answer differently on another run.

| Metric | Result | Target |
|---|---|---|
| Answered by the AI (not the rules fallback) | ${ai}/${corpus.length} | all |
| Label accuracy | ${f(ok, total)} | ≥ 85% |
| Missing-decision recall | ${f(flagged, gaps)} | ≥ 90% |
| Invented quotes (Confirmed or Unclear) | ${invented} | 0 |
| Response time, median / p90 / slowest | ${pct(50)} ms / ${pct(90)} ms / ${Math.round(sorted.at(-1))} ms | p90 < 8,000 ms |

${byStyle.size > 1 ? `By writing style:\n\n| Style | Label accuracy | Missing-decision recall |\n|---|---|---|\n${[...byStyle].map(([k, t]) => `| ${k} | ${f(t.ok, t.total)} | ${f(t.flagged, t.gaps)} |`).join("\n")}\n\n` : ""}Clarity Score per request (Confirmed full weight, Unclear half):

| Request | Score | Band |
|---|---|---|
${scores.join("\n")}

Label mismatches:
${misses.map((m) => `- ${m}`).join("\n") || "- none"}
`;
writeFileSync(new URL(OUT, import.meta.url), md);
console.log("\n" + md);
