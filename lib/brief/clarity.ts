import type { ClarityBand, Item, Label, ProjectType } from "../schema";
import { checklistFor } from "../verify/checklist";

const LABEL_CREDIT: Record<Label, number> = {
  confirmed: 1.0,
  unclear: 0.5, // half credit: the client said something, it just needs pinning down
  missing: 0,
};

/**
 * Computes deterministic Clarity Score (0-100) from checklist item labels.
 * If multiple items exist for the same field, takes the highest credit for that field.
 */
export function computeClarityScore(items: Item[], type: ProjectType = "website"): number {
  const { byField } = checklistFor(type);
  const bestCreditByField = new Map<string, number>();

  for (const item of items) {
    if (!byField[item.field]) continue;
    const credit = LABEL_CREDIT[item.label];
    const prev = bestCreditByField.get(item.field) ?? 0;
    if (credit > prev) {
      bestCreditByField.set(item.field, credit);
    }
  }

  let total = 0;
  for (const [field, credit] of bestCreditByField.entries()) {
    const weight = byField[field]?.weight ?? 0;
    total += weight * credit;
  }

  return Math.max(0, Math.min(100, Math.round(total)));
}

/** "Ready to quote" also needs every item settled: any Unclear item caps the band at "Needs answers". */
export function getClarityBand(score: number, hasUnclear = false): ClarityBand {
  if (score >= 80 && !hasUnclear) return "Ready to quote";
  if (score >= 40) return "Needs answers";
  return "Not ready to quote";
}
