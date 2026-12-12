// Verification gates + assembly. Everything after extraction is plain code, never the LLM.
import checklist from "@/data/checklist.website.json";
import lexicon from "@/data/lexicon.json";
import { derive } from "./brief/assemble";
import { extractRules, type RawItem } from "./rules";
import { ReviewResponse, type Field, type Impact, type Item } from "./schema";

const FIELDS = checklist.fields as { field: Field; label: string; weight: number; impact: Impact; question: string }[];
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const VAGUE = lexicon.terms.map((t) => ({ ...t, field: t.field as Field, re: new RegExp(`\\b${esc(t.term)}\\b`, "i") }));
const cap = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

/** Runs the gates on raw extracted items (from rules or, later, an LLM) and builds the full response. */
export function finalize(text: string, raw: RawItem[], modeUsed: "hybrid" | "rules"): ReviewResponse {
  const byField = new Map<Field, Item>();
  for (const r of raw) {
    if (byField.has(r.field) || r.field === "other") continue;
    let item: Item = { id: r.field, field: r.field, label: r.label, quote: r.quote, reason: cap(r.reason, 160), question: null, impact: null, needsReview: false };
    // Gate 1: a quote must appear word-for-word in the request.
    if (item.label !== "missing" && (!item.quote || !text.includes(item.quote))) {
      item = { ...item, label: "unclear", needsReview: true, reason: "We could not find this exact wording in the request. Check it before you use it." };
    }
    // Gate 2: a confirmed quote containing a vague word is not confirmed.
    const vague = item.label === "confirmed" && item.quote ? VAGUE.find((v) => v.re.test(item.quote!)) : undefined;
    if (vague) item = { ...item, label: "unclear", reason: vague.reason };
    byField.set(item.field, item);
  }
  // Gate 3: a vague word on its own marks an otherwise empty field unclear.
  for (const v of VAGUE) {
    const m = v.re.exec(text);
    if (m && !byField.has(v.field)) byField.set(v.field, { id: v.field, field: v.field, label: "unclear", quote: m[0], reason: v.reason, question: null, impact: null, needsReview: false });
  }

  // Gate 4: checklist merge; anything not found is missing. Questions come from the checklist.
  const items: Item[] = FIELDS.map((f) => {
    const it = byField.get(f.field) ?? { id: f.field, field: f.field, label: "missing" as const, quote: null, reason: "Not mentioned.", question: null, impact: null, needsReview: false };
    if (it.label === "confirmed") return it;
    const lead = it.label === "unclear" && it.quote ? `You mentioned "${it.quote}". ` : "";
    return { ...it, impact: f.impact, question: cap(lead.length + f.question.length <= 200 ? lead + f.question : f.question, 200) };
  });

  return ReviewResponse.parse({ items, ...derive(items), modeUsed });
}

export const reviewRules = (text: string) => finalize(text, extractRules(text), "rules");
export { FIELDS };
