import { z } from "zod";

// lib/schema.ts (locked on Day 2; any change needs a PR reviewed by Megharaj)

export const Label = z.enum(["confirmed", "unclear", "missing"]);
export type Label = z.infer<typeof Label>;

export const Field = z.enum([
  "scope",
  "pages",
  "features",
  "content_owner",
  "design_refs",
  "deadline",
  "budget",
  "hosting",
  "done_criteria",
  "revisions",
  "other",
]);
export type Field = z.infer<typeof Field>;

export const Impact = z.enum(["scope", "cost", "timeline"]);
export type Impact = z.infer<typeof Impact>;

export const ClarityBand = z.enum([
  "Not ready to quote",
  "Needs answers",
  "Ready to quote",
]);
export type ClarityBand = z.infer<typeof ClarityBand>;

export const Item = z.object({
  id: z.string(),
  field: Field,
  label: Label,
  quote: z.string().nullable(), // exact substring of request, null if missing
  reason: z.string().max(160),
  question: z.string().max(200).nullable(),
  impact: Impact.nullable(),
  needsReview: z.boolean().default(false),
});
export type Item = z.infer<typeof Item>;

export const BriefConfirmedEntry = z.object({
  field: Field,
  title: z.string(),
  quote: z.string(),
});
export type BriefConfirmedEntry = z.infer<typeof BriefConfirmedEntry>;

export const BriefTbcEntry = z.object({
  field: Field,
  title: z.string(),
  status: z.enum(["unclear", "missing"]),
  reason: z.string(),
  quote: z.string().nullable(),
});
export type BriefTbcEntry = z.infer<typeof BriefTbcEntry>;

export const Brief = z.object({
  title: z.string(),
  clarityBand: ClarityBand,
  confirmed: z.array(BriefConfirmedEntry),
  toBeConfirmed: z.array(BriefTbcEntry),
});
export type Brief = z.infer<typeof Brief>;

export const ChecklistRow = z.object({
  field: Field,
  title: z.string(),
  status: Label,
  value: z.string(),
  weight: z.number().int().min(0),
});
export type ChecklistRow = z.infer<typeof ChecklistRow>;

export const Question = z.object({
  id: z.string(),
  field: Field,
  question: z.string().max(200),
  impact: Impact,
  score: z.number(),
});
export type Question = z.infer<typeof Question>;

export const ProjectType = z.enum(["website", "software"]);
export type ProjectType = z.infer<typeof ProjectType>;

export const ReviewRequest = z.object({
  text: z.string().trim().min(10).max(5000),
  mode: z.enum(["hybrid", "rules"]).default("hybrid"),
  // Omit to detect it from the text; send it when the user overrides the detected type.
  projectType: ProjectType.optional(),
});
export type ReviewRequest = z.infer<typeof ReviewRequest>;

export const ReviewResponse = z.object({
  items: z.array(Item),
  brief: Brief,
  checklist: z.array(ChecklistRow),
  questions: z.array(Question),
  clarityScore: z.number().int().min(0).max(100),
  modeUsed: z.enum(["hybrid", "rules"]),
  // Older saved drafts have no type; they were all website reviews.
  projectType: ProjectType.default("website"),
});
export type ReviewResponse = z.infer<typeof ReviewResponse>;
