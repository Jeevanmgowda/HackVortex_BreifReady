import type { Field, Impact, Item } from "../schema";

export interface ChecklistFieldSpec {
  field: Exclude<Field, "other">;
  title: string;
  weight: number;
  defaultImpact: Impact;
  defaultQuestion: string;
}

/**
 * 10-field website-brief checklist (weights sum to 100).
 * Pure constant so it runs in both server and browser offline mode.
 */
export const WEBSITE_CHECKLIST: readonly ChecklistFieldSpec[] = [
  {
    field: "scope",
    title: "Deliverable / Scope",
    weight: 15,
    defaultImpact: "scope",
    defaultQuestion: "What exact deliverable do you need (landing page, full site, web app)?",
  },
  {
    field: "pages",
    title: "Pages",
    weight: 12,
    defaultImpact: "scope",
    defaultQuestion: "Which pages do you need (Home, About, Services, Contact)?",
  },
  {
    field: "features",
    title: "Features",
    weight: 12,
    defaultImpact: "scope",
    defaultQuestion: "What key features do you need (contact form, booking, payment)?",
  },
  {
    field: "content_owner",
    title: "Content owner",
    weight: 10,
    defaultImpact: "timeline",
    defaultQuestion: "Who will provide the copy, images, and logo?",
  },
  {
    field: "design_refs",
    title: "Design references",
    weight: 8,
    defaultImpact: "scope",
    defaultQuestion: "Can you share 2-3 example websites whose style you like?",
  },
  {
    field: "deadline",
    title: "Deadline",
    weight: 12,
    defaultImpact: "timeline",
    defaultQuestion: "What date must the site be live, and is it fixed?",
  },
  {
    field: "budget",
    title: "Budget",
    weight: 12,
    defaultImpact: "cost",
    defaultQuestion: "What is your target budget range for this project?",
  },
  {
    field: "hosting",
    title: "Domain & hosting",
    weight: 5,
    defaultImpact: "cost",
    defaultQuestion: "Do you already have a domain and hosting provider?",
  },
  {
    field: "done_criteria",
    title: "Definition of done",
    weight: 9,
    defaultImpact: "scope",
    defaultQuestion: "What does a successful launch look like for you?",
  },
  {
    field: "revisions",
    title: "Revisions",
    weight: 5,
    defaultImpact: "cost",
    defaultQuestion: "How many rounds of revisions do you expect?",
  },
];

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
