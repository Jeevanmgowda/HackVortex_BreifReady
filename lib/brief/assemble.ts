import type {
  Brief,
  BriefConfirmedEntry,
  BriefTbcEntry,
  ChecklistRow,
  Impact,
  Item,
  ProjectType,
  Question,
} from "../schema";
import { checklistFor } from "../verify/checklist";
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
export function assembleBrief(items: Item[], clarityScore: number, type: ProjectType = "website"): Brief {
  const { byField } = checklistFor(type);
  const confirmed: BriefConfirmedEntry[] = [];
  const toBeConfirmed: BriefTbcEntry[] = [];

  for (const item of items) {
    const title = byField[item.field]?.title ?? item.field;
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
    clarityBand: getClarityBand(clarityScore, items.some((i) => i.label === "unclear" && byField[i.field])),
    confirmed,
    toBeConfirmed,
  };
}

/**
 * Builds the 10-row deliverables checklist in canonical checklist order.
 */
export function buildChecklistRows(items: Item[], type: ProjectType = "website"): ChecklistRow[] {
  const itemByField = new Map<string, Item>();
  for (const item of items) {
    if (!itemByField.has(item.field)) {
      itemByField.set(item.field, item);
    }
  }

  return checklistFor(type).list.map((spec) => {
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
export function rankQuestions(items: Item[], type: ProjectType = "website"): Question[] {
  const { byField } = checklistFor(type);
  const seenFields = new Set<string>();
  const scored: Question[] = [];

  for (const item of items) {
    if (item.label === "confirmed" || seenFields.has(item.field)) continue;

    const spec = byField[item.field];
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
export function derive(items: Item[], type: ProjectType = "website"): {
  brief: Brief;
  checklist: ChecklistRow[];
  questions: Question[];
  clarityScore: number;
} {
  const clarityScore = computeClarityScore(items, type);
  return {
    brief: assembleBrief(items, clarityScore, type),
    checklist: buildChecklistRows(items, type),
    questions: rankQuestions(items, type),
    clarityScore,
  };
}
