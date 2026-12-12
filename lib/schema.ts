// API contract (locked on Day 2; any change needs a PR reviewed by Megharaj).
import { z } from "zod";

export const Label = z.enum(["confirmed", "unclear", "missing"]);
export const Field = z.enum([
  "scope", "pages", "features", "content_owner", "design_refs",
  "deadline", "budget", "hosting", "done_criteria", "revisions", "other",
]);
export const Impact = z.enum(["scope", "cost", "timeline"]);

export const Item = z.object({
  id: z.string(),
  field: Field,
  label: Label,
  quote: z.string().nullable(), // exact substring of the request, null if missing
  reason: z.string().max(160),
  question: z.string().max(200).nullable(),
  impact: Impact.nullable(),
  needsReview: z.boolean().default(false),
});

export const BriefRow = z.object({ field: Field, label: z.string(), value: z.string(), quote: z.string().nullable(), note: z.string().nullable() });
export const ChecklistRow = z.object({ field: Field, label: z.string(), done: z.boolean(), detail: z.string().nullable() });
export const Question = z.object({ field: Field, text: z.string(), impact: Impact });

export const ReviewRequest = z.object({
  text: z.string().min(10).max(5000),
  mode: z.enum(["hybrid", "rules"]).default("hybrid"),
});

export const ReviewResponse = z.object({
  items: z.array(Item),
  brief: z.array(BriefRow),
  checklist: z.array(ChecklistRow),
  questions: z.array(Question),
  clarityScore: z.number().int().min(0).max(100),
  modeUsed: z.enum(["hybrid", "rules"]),
});

export type Label = z.infer<typeof Label>;
export type Field = z.infer<typeof Field>;
export type Impact = z.infer<typeof Impact>;
export type Item = z.infer<typeof Item>;
export type BriefRow = z.infer<typeof BriefRow>;
export type ChecklistRow = z.infer<typeof ChecklistRow>;
export type Question = z.infer<typeof Question>;
export type ReviewResponse = z.infer<typeof ReviewResponse>;
