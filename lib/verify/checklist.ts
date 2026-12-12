import websiteData from "@/data/checklist.website.json";
import softwareData from "@/data/checklist.software.json";
import type { Field, Impact, Item, ProjectType } from "../schema";

export interface ChecklistFieldSpec {
  field: Exclude<Field, "other">;
  title: string;
  weight: number;
  defaultImpact: Impact;
  defaultQuestion: string;
}

const load = (data: typeof websiteData): readonly ChecklistFieldSpec[] =>
  data.fields.map((entry) => ({
    field: entry.field as Exclude<Field, "other">,
    title: entry.label,
    weight: entry.weight,
    defaultImpact: entry.impact as Impact,
    defaultQuestion: entry.question,
  }));

/**
 * One 10-field checklist per project type (weights sum to 100), loaded from data/checklist.<type>.json.
 * Both use the same field ids, so items, drafts and Answer Merge work the same; only titles, weights
 * and questions differ. Pure JSON import so it runs in both server and browser.
 */
const LISTS: Record<ProjectType, readonly ChecklistFieldSpec[]> = {
  website: load(websiteData),
  software: load(softwareData),
};
const BY_FIELD: Record<ProjectType, Readonly<Record<string, ChecklistFieldSpec>>> = {
  website: Object.fromEntries(LISTS.website.map((s) => [s.field, s])),
  software: Object.fromEntries(LISTS.software.map((s) => [s.field, s])),
};

export const checklistFor = (type: ProjectType = "website") => ({ list: LISTS[type], byField: BY_FIELD[type] });

/** The website checklist, for code that has no project type. */
export const WEBSITE_CHECKLIST = LISTS.website;
export const CHECKLIST_SPEC_BY_FIELD = BY_FIELD.website;

const SOFTWARE_WORDS =
  /\b(?:app|apps|application|platform|dashboard|portal|saas|crm|erp|api|apis|backend|admin panel|database|machine learning|ml|ai|artificial intelligence|computer vision|model|models|android|ios|integrat\w*|automat\w*|software|system)\b/gi;
const WEBSITE_WORDS =
  /\b(?:website|web site|site|landing page|home ?page|pages|wordpress|shopify|wix|portfolio|blog|seo|domain)\b/gi;

/**
 * Picks the checklist from the wording: software when software words clearly outnumber website words.
 * shortcut: keyword counts, so a "website with a booking system" stays a website; the user can switch type.
 */
export function detectProjectType(text: string): ProjectType {
  const software = text.match(SOFTWARE_WORDS)?.length ?? 0;
  const website = text.match(WEBSITE_WORDS)?.length ?? 0;
  return software >= 2 && software > website ? "software" : "website";
}

/**
 * Ensures all 10 checklist fields are present in the returned items list.
 * Any omitted field is injected as `missing` with `quote: null`.
 */
export function ensureChecklistFields(items: Item[], type: ProjectType = "website"): Item[] {
  const presentFields = new Set(items.map((item) => item.field));
  const injected: Item[] = [];

  for (const spec of LISTS[type]) {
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
