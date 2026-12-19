// What the client sees through a brief link, and how their answers enter the brief.
import { mergeReview } from "@/lib/mergeClient";
import { redactPII } from "@/lib/redact";
import { reviewRules } from "@/lib/review";
import type { Field, Item, ReviewResponse } from "@/lib/schema";
import type { BriefUpdate, ClientAnswer, SharedBrief } from "@/lib/supabase/server";
import { checklistFor, verifyVague } from "@/lib/verify";

export const MAX_ANSWER = 500;

export interface OpenQuestion {
  field: Field;
  title: string;
  question: string;
  answered: boolean;
}

/** The client's view. Leaves out the builder's notes (item reasons) and the original request. */
export interface PublicBrief {
  id: string;
  projectType: SharedBrief["review"]["projectType"];
  confirmed: { field: Field; title: string; quote: string }[];
  questions: OpenQuestion[];
  answers: ClientAnswer[];
  approvedAt: string | null;
  expiresAt: string;
  canApprove: boolean;
}

export function openQuestions(b: SharedBrief): OpenQuestion[] {
  const { byField } = checklistFor(b.review.projectType);
  const answered = new Set(b.answers.map((a) => a.field));
  return b.review.questions.map((q) => ({
    field: q.field,
    title: byField[q.field]?.title ?? q.field,
    question: q.question,
    answered: answered.has(q.field),
  }));
}

/** Approve once the client has answered every open question at least once. A vague answer stays Unclear in the approved brief. */
export function canApprove(b: SharedBrief): boolean {
  return b.approvedAt === null && openQuestions(b).every((q) => q.answered);
}

export function publicView(b: SharedBrief): PublicBrief {
  return {
    id: b.id,
    projectType: b.review.projectType,
    confirmed: b.review.brief.confirmed.map(({ field, title, quote }) => ({ field, title, quote })),
    questions: openQuestions(b),
    answers: b.answers,
    approvedAt: b.approvedAt,
    expiresAt: b.expiresAt,
    canApprove: canApprove(b),
  };
}

// "Not sure yet" is a fine answer, but it confirms nothing. "No" and "None" are real answers (no extra features).
const NOT_SURE =
  /\b(not sure|unsure|don['’]?t know|do not know|dunno|no idea|not decided|undecided|haven['’]?t decided|maybe|later|depends|tbd|tbc|pata nahi|malum nahi|abhi nahi|dekhte hain)\b|^\s*\?+\s*$/i;

/**
 * Turns one answer into the item for its question's field.
 * The rules extractor reads it first ("by 20 May" → deadline); if it finds nothing for that field,
 * the whole answer is the quote ("15k" for budget). Either way the quote is the client's exact words,
 * and the vague-word check can still mark it Unclear with a follow-up question.
 */
function itemFor(field: Field, answer: string, type: SharedBrief["review"]["projectType"]): Item {
  if (NOT_SURE.test(answer)) {
    const spec = checklistFor(type).byField[field];
    return {
      id: `a_${field}`, field, label: "unclear", quote: answer, reason: "The client isn't sure yet.",
      question: spec?.defaultQuestion ?? null, impact: spec?.defaultImpact ?? null, needsReview: false,
    };
  }
  const found = reviewRules(answer, type).items.find((it) => it.field === field && it.label !== "missing" && it.quote);
  if (found) return found;
  return verifyVague([
    { id: `a_${field}`, field, label: "confirmed", quote: answer, reason: "The client's answer.", question: null, impact: null, needsReview: false },
  ])[0];
}

/** Answers to fields that are not open questions are ignored. Emails and phone numbers are redacted before anything is stored. */
export function applyAnswers(b: SharedBrief, input: { field: Field; answer: string }[], now = Date.now()): BriefUpdate {
  const open = new Map(openQuestions(b).map((q) => [q.field, q.question]));
  const at = new Date(now).toISOString();
  const fresh: ClientAnswer[] = input
    .filter((a) => open.has(a.field) && a.answer.trim())
    .map((a) => ({ field: a.field, question: open.get(a.field)!, answer: redactPII(a.answer.trim()).redactedText, at }));

  const type = b.review.projectType;
  const answerItems = fresh.map((a) => itemFor(a.field, a.answer, type));
  const review = mergeReview(b.sourceText, fresh.map((a) => a.answer).join("\n"), answerItems, b.review.items, b.review.modeUsed, type);
  return { review, answers: [...b.answers, ...fresh], approvedAt: null };
}

/**
 * The builder's review with the client's link answers merged in, the same way the server merges them.
 * Always start from the review as it was when the link was made, so polling never applies an answer twice.
 */
export function reviewWithAnswers(sourceText: string, review: ReviewResponse, answers: ClientAnswer[]): ReviewResponse {
  if (!answers.length) return review;
  const base: SharedBrief = { id: "", createdAt: "", expiresAt: "", approvedAt: null, sourceText, review, answers: [], version: 0 };
  return applyAnswers(base, answers.map(({ field, answer }) => ({ field, answer }))).review;
}
