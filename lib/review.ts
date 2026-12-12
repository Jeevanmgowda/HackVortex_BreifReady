// Extractor output -> shared verify gates (lib/verify) -> derive (lib/brief). Everything after extraction is plain code, never the LLM.
import lexicon from "@/data/lexicon.json";
import { derive } from "./brief/assemble";
import { extractRules, type RawItem } from "./rules/extractor";
import { ReviewResponse, type Field, type Item } from "./schema";
import { CHECKLIST_SPEC_BY_FIELD, runVerifyGates, type VagueLexiconEntry } from "./verify";

const LEXICON: VagueLexiconEntry[] = lexicon.terms.map((t) => ({ term: t.term, field: t.field as Field, reason: t.reason }));
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const VAGUE = LEXICON.map((t) => ({ ...t, re: new RegExp(`\\b${esc(t.term)}\\b`, "i") }));
const cap = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

/** Runs the gates on raw extracted items (from rules or, later, an LLM) and builds the full response. */
export function finalize(text: string, raw: RawItem[], modeUsed: "hybrid" | "rules"): ReviewResponse {
  const seen = new Set<Field>();
  const items: Item[] = [];
  const add = (field: Field, label: Item["label"], quote: string | null, reason: string, question: string | null = null) => {
    seen.add(field);
    items.push({ id: `item_${field}`, field, label, quote, reason: cap(reason, 160), question: question?.trim() ? cap(question.trim(), 200) : null, impact: null, needsReview: false });
  };
  for (const r of raw) if (r.field !== "other" && !seen.has(r.field)) add(r.field, r.label, r.quote, r.reason, r.question);
  // A vague word on its own marks an otherwise empty field unclear.
  for (const v of VAGUE) {
    const m = v.re.exec(text);
    if (m && !seen.has(v.field)) add(v.field, "unclear", m[0], v.reason);
  }

  const verified = runVerifyGates(items, text, LEXICON).map((it) => {
    const spec = CHECKLIST_SPEC_BY_FIELD[it.field];
    if (it.label === "confirmed" || !spec) return { ...it, question: null };
    // Keep the AI's question, which fits the actual project, unless its quote failed the exact-match check.
    if (it.question && !it.needsReview) return { ...it, impact: it.impact ?? spec.defaultImpact };
    // Otherwise the checklist question; unclear ones quote the client back, so the reply reads as listening.
    const lead = it.label === "unclear" && it.quote && !it.needsReview ? `You mentioned "${it.quote.replace(/[.!?,;:\s]+$/, "")}". ` : "";
    const question = lead.length + spec.defaultQuestion.length <= 200 ? lead + spec.defaultQuestion : spec.defaultQuestion;
    return { ...it, impact: it.impact ?? spec.defaultImpact, question };
  });
  return ReviewResponse.parse({ items: verified, ...derive(verified), modeUsed });
}

export const reviewRules = (text: string) => finalize(text, extractRules(text), "rules");
