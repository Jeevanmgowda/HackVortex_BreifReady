import checklistData from "@/data/checklist.website.json";
import type { Field, Impact, Item } from "../schema";

export interface ChecklistFieldSpec {
  field: Exclude<Field, "other">;
  title: string;
  weight: number;
  defaultImpact: Impact;
  defaultQuestion: string;
}

/**
 * 10-field website-brief checklist loaded directly from data/checklist.website.json
 * (weights sum to 100). Pure JSON import so it runs in both server and browser.
 */
export const WEBSITE_CHECKLIST: readonly ChecklistFieldSpec[] =
  checklistData.fields.map((entry) => ({
    field: entry.field as Exclude<Field, "other">,
    title: entry.label,
    weight: entry.weight,
    defaultImpact: entry.impact as Impact,
    defaultQuestion: entry.question,
  }));

export const CHECKLIST_SPEC_BY_FIELD: Readonly<Record<string, ChecklistFieldSpec>> =
  Object.fromEntries(WEBSITE_CHECKLIST.map((spec) => [spec.field, spec]));

/**
 * Ensures all 10 checklist fields are present in the returned items list.
 * Any omitted field is injected as `missing` with `quote: null`.
 */
export function ensureChecklistFields(items: Item[]): Item[] {
  const presentFields = new Set(items.map((item) => item.field));
  const injected: Item[] = [];

  for (const spec of WEBSITE_CHECKLIST) {
    if (!presentFields.has(spec.field)) {
      injected.push({
        id: `item_${spec.field}`,
        field: spec.field,
        label: "missing",
        quote: null,
        reason: "Not mentioned in the request.",
        question: spec.defaultQuestion,
        impact: spec.defaultImpact,
        needsReview: false,
      });
    }
  }

  return [...items, ...injected];
}
