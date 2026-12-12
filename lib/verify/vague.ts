import type { Field, Item } from "../schema";
import { CHECKLIST_SPEC_BY_FIELD } from "./checklist";

export interface VagueLexiconEntry {
  term: string;
  field: Field;
  reason: string;
}

/**
 * Seed vague-term lexicon (kept pure for browser & server reuse).
 * Mirrors data/lexicon.json seed terms.
 */
export const DEFAULT_VAGUE_LEXICON: readonly VagueLexiconEntry[] = [
  { term: "modern", field: "design_refs", reason: "No shared meaning; ask for example sites" },
  { term: "asap", field: "deadline", reason: "Not a date" },
  { term: "quickly", field: "deadline", reason: "Could mean days or months" },
  { term: "simple", field: "features", reason: "Hides feature count" },
  { term: "user-friendly", field: "design_refs", reason: "Not testable" },
  { term: "some pages", field: "pages", reason: "No number" },
  { term: "affordable", field: "budget", reason: "No figure" },
];

/**
 * Checks `confirmed` items against the vague-term lexicon.
 * If an item's quote contains a vague term for its field (case-insensitive),
 * it is demoted to `unclear` with the lexicon reason and a default question if missing.
 */
export function verifyVague(
  items: Item[],
  lexicon: readonly VagueLexiconEntry[] = DEFAULT_VAGUE_LEXICON,
): Item[] {
  return items.map((it) => {
    if (it.label !== "confirmed" || !it.quote) {
      return it;
    }

    const lowerQuote = it.quote.toLowerCase();
    const match = lexicon.find(
      (entry) =>
        entry.field === it.field && lowerQuote.includes(entry.term.toLowerCase()),
    );

    if (!match) {
      return it;
    }

    const spec = CHECKLIST_SPEC_BY_FIELD[it.field];
    return {
      ...it,
      label: "unclear",
      reason: match.reason.slice(0, 160),
      question: it.question ?? spec?.defaultQuestion ?? null,
      impact: it.impact ?? spec?.defaultImpact ?? null,
    };
  });
}
