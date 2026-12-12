import type {
  Brief,
  BriefConfirmedEntry,
  BriefTbcEntry,
  ChecklistRow,
  Impact,
  Item,
  Question,
} from "../schema";
import {
  CHECKLIST_SPEC_BY_FIELD,
  WEBSITE_CHECKLIST,
} from "../verify/checklist";
import { computeClarityScore, getClarityBand } from "./clarity";

const IMPACT_WEIGHT: Record<Impact, number> = {
  scope: 3,
  cost: 3,
  timeline: 2,
};

/**
 * Assembles the Brief strictly from verified items.
 * Only `confirmed` items with a non-null quote appear in `confirmed`.
 * `unclear` and `missing` items appear in `toBeConfirmed`.
 */
export function assembleBrief(items: Item[], clarityScore: number): Brief {
  const confirmed: BriefConfirmedEntry[] = [];
  const toBeConfirmed: BriefTbcEntry[] = [];

  for (const item of items) {
    const title = CHECKLIST_SPEC_BY_FIELD[item.field]?.title ?? item.field;
    if (item.label === "confirmed" && item.quote) {
      confirmed.push({
        field: item.field,
        title,
        quote: item.quote,
      });
    } else {
      toBeConfirmed.push({
        field: item.field,
        title,
        status: item.label === "missing" ? "missing" : "unclear",
        reason: item.reason,
        quote: item.quote,
      });
    }
  }

  return {
    title: "Project brief (draft for review)",
    clarityBand: getClarityBand(clarityScore),
    confirmed,
    toBeConfirmed,
  };
}

/**
 * Builds the 10-row deliverables checklist in canonical checklist order.
 */
export function buildChecklistRows(items: Item[]): ChecklistRow[] {
  const itemByField = new Map<string, Item>();
  for (const item of items) {
    if (!itemByField.has(item.field)) {
      itemByField.set(item.field, item);
    }
  }

  return WEBSITE_CHECKLIST.map((spec) => {
    const item = itemByField.get(spec.field);
    const status = item?.label ?? "missing";
    const value =
      status === "confirmed" && item?.quote ? item.quote : "To be confirmed";

    return {
      field: spec.field,
      title: spec.title,
      status,
      value,
      weight: spec.weight,
    };
  });
}

/**
 * Ranks client follow-up questions (up to 8, at most one per field).
 * score = impactWeight * fieldWeight * labelBoost (missing 1.0, unclear 0.8)
 */
export function rankQuestions(items: Item[]): Question[] {
  const seenFields = new Set<string>();
  const scored: Question[] = [];

  for (const item of items) {
    if (item.label === "confirmed" || seenFields.has(item.field)) continue;

    const spec = CHECKLIST_SPEC_BY_FIELD[item.field];
    const questionText = item.question ?? spec?.defaultQuestion ?? null;
    if (!questionText) continue;

    const impact: Impact = item.impact ?? spec?.defaultImpact ?? "scope";
    const fieldWeight = spec?.weight ?? 5;
    const labelBoost = item.label === "missing" ? 1.0 : 0.8;
    const score = Number(
      (IMPACT_WEIGHT[impact] * fieldWeight * labelBoost).toFixed(2),
    );

    seenFields.add(item.field);
    scored.push({
      id: `q_${item.field}`,
      field: item.field,
      question: questionText,
      impact,
      score,
    });
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, 8);
}

/**
 * Pure derivation function for both server responses and Shrikrishna's
 * browser store (`derive(items)`).
 */
export function derive(items: Item[]): {
  brief: Brief;
  checklist: ChecklistRow[];
  questions: Question[];
  clarityScore: number;
} {
  const clarityScore = computeClarityScore(items);
  return {
    brief: assembleBrief(items, clarityScore),
    checklist: buildChecklistRows(items),
    questions: rankQuestions(items),
    clarityScore,
  };
}
