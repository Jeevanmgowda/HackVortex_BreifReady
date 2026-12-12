// Extractor output -> shared verify gates (lib/verify) -> derive (lib/brief). Everything after extraction is plain code, never the LLM.
import lexicon from "@/data/lexicon.json";
import { derive } from "./brief/assemble";
import { extractRules, type RawItem } from "./rules/extractor";
import { ReviewResponse, type Field, type Item, type ProjectType } from "./schema";
import { checklistFor, detectProjectType, runVerifyGates, type VagueLexiconEntry } from "./verify";

const LEXICON: VagueLexiconEntry[] = lexicon.terms.map((t) => ({ term: t.term, field: t.field as Field, reason: t.reason }));
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const VAGUE = LEXICON.map((t) => ({ ...t, re: new RegExp(`\\b${esc(t.term)}\\b`, "i") }));
const cap = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

/** Runs the gates on raw extracted items (from rules or, later, an LLM) and builds the full response. */
export function finalize(text: string, raw: RawItem[], modeUsed: "hybrid" | "rules", type: ProjectType = "website"): ReviewResponse {
  const { byField } = checklistFor(type);
  const seen = new Set<Field>();
  const items: Item[] = [];
  // Questions the AI wrote, by field. Rules-mode items carry checklist defaults, which are not kept.
  const aiQuestion = new Map<Field, string>();
  const add = (field: Field, label: Item["label"], quote: string | null, reason: string) => {
    seen.add(field);
    items.push({ id: `item_${field}`, field, label, quote, reason: cap(reason, 160), question: null, impact: null, needsReview: false });
  };
  for (const r of raw) {
    if (r.field === "other" || seen.has(r.field)) continue;
    add(r.field, r.label, r.quote, r.reason);
    if (modeUsed === "hybrid" && r.question?.trim()) aiQuestion.set(r.field, cap(r.question.trim(), 200));
  }
  // A vague word on its own marks an otherwise empty field unclear.
  for (const v of VAGUE) {
    const m = v.re.exec(text);
    if (m && !seen.has(v.field)) add(v.field, "unclear", m[0], v.reason);
  }

  const verified = runVerifyGates(items, text, LEXICON, type).map((it) => {
    const spec = byField[it.field];
    if (it.label === "confirmed" || !spec) return { ...it, question: null };
    // Keep the AI's question, which fits the actual project, unless its quote failed the exact-match check.
    const ask = aiQuestion.get(it.field);
    if (ask && !it.needsReview) return { ...it, impact: it.impact ?? spec.defaultImpact, question: ask };
    // Otherwise the checklist question; unclear ones quote the client back, so the reply reads as listening.
    const lead = it.label === "unclear" && it.quote && !it.needsReview ? `You mentioned "${it.quote.replace(/[.!?,;:\s]+$/, "")}". ` : "";
    const question = lead.length + spec.defaultQuestion.length <= 200 ? lead + spec.defaultQuestion : spec.defaultQuestion;
    return { ...it, impact: it.impact ?? spec.defaultImpact, question };
  });
  return ReviewResponse.parse({ items: verified, ...derive(verified, type), modeUsed, projectType: type });
}

export const reviewRules = (text: string, type: ProjectType = detectProjectType(text)) =>
  finalize(text, extractRules(text), "rules", type);
