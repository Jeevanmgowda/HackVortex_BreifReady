import type { Item } from "../schema";
import { ensureChecklistFields } from "./checklist";
import { verifyQuotes } from "./quote";
import { verifyVague, type VagueLexiconEntry } from "./vague";

/**
 * Runs all deterministic verification gates in order:
 * 1. Quote gate (exact substring)
 * 2. Vague gate (lexicon demotion)
 * 3. Checklist gate (ensure all 10 fields are present)
 */
export function runVerifyGates(
  items: Item[],
  text: string,
  lexicon?: readonly VagueLexiconEntry[],
): Item[] {
  const afterQuotes = verifyQuotes(items, text);
  const afterVague = verifyVague(afterQuotes, lexicon);
  return ensureChecklistFields(afterVague);
}

export { ensureChecklistFields, WEBSITE_CHECKLIST, CHECKLIST_SPEC_BY_FIELD } from "./checklist";
export { verifyQuotes } from "./quote";
export { verifyVague, DEFAULT_VAGUE_LEXICON, type VagueLexiconEntry } from "./vague";
