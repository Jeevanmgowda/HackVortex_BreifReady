import { derive } from "@/lib/brief/assemble";
import {
  formatRateLimitError,
  type RateLimitErrorInfo,
} from "@/lib/rateLimit";
import { reviewRules } from "@/lib/review";
import {
  ReviewResponse,
  type Item,
  type Label,
  type ProjectType,
} from "@/lib/schema";
import { checklistFor } from "@/lib/verify";

export interface MergeFieldChange {
  field: string;
  title: string;
  prevLabel: Label;
  nextLabel: Label;
  /** The client's words behind the new label, if any. */
  quote: string | null;
}

export interface MergeSummary {
  changes: MergeFieldChange[];
  prevScore: number;
  nextScore: number;
  remainingQuestions: number;
}

export interface MergeResult {
  response: ReviewResponse;
  usedMock: boolean;
}

/**
 * Computes field label changes and score delta between previous and updated reviews.
 */
export function computeMergeSummary(
  prevResult: ReviewResponse,
  nextResult: ReviewResponse,
): MergeSummary {
  const prevByField = new Map<string, Item>(
    prevResult.items.map((it) => [it.field, it]),
  );

  const { byField } = checklistFor(nextResult.projectType);
  const changes: MergeFieldChange[] = [];
  for (const nextItem of nextResult.items) {
    const prevItem = prevByField.get(nextItem.field);
    if (prevItem && prevItem.label !== nextItem.label) {
      const title =
        byField[nextItem.field]?.title ?? nextItem.field;
      changes.push({
        field: nextItem.field,
        title,
        prevLabel: prevItem.label,
        nextLabel: nextItem.label,
        quote: nextItem.label === "missing" ? null : nextItem.quote,
      });
    }
  }

  return {
    changes,
    prevScore: prevResult.clarityScore,
    nextScore: nextResult.clarityScore,
    remainingQuestions: nextResult.questions.length,
  };
}

/**
 * Browser-side rules merge: the fallback when POST /api/merge can't be reached.
 * - Keeps original confirmed items intact unless contradicted by answers.
 * - Flags contradictions as `unclear` with a clarifying question.
 * - Promotes newly answered missing/unclear items using exact quotes from `answers`.
 */
export function mockMergeReview(
  originalText: string,
  answers: string,
  prevItems: Item[],
  type: ProjectType = "website",
): ReviewResponse {
  return mergeReview(originalText, answers, reviewRules(answers, type).items, prevItems, "rules", type);
}

const numbersIn = (quote: string) => (quote.match(/\d+/g) ?? []).join(",");

/**
 * Merges items extracted from the client's answers into the previous items.
 * Shared by the browser (rules) and `POST /api/merge` (Hybrid).
 */
export function mergeReview(
  originalText: string,
  answers: string,
  answerItems: Item[],
  prevItems: Item[],
  modeUsed: "hybrid" | "rules",
  type: ProjectType = "website",
): ReviewResponse {
  const { byField } = checklistFor(type);
  const answerByField = new Map<string, Item>(
    answerItems.map((it) => [it.field, it]),
  );

  const combinedSource = `${originalText}\n${answers}`;

  const mergedItems: Item[] = prevItems.map((prev) => {
    const ans = answerByField.get(prev.field);
    if (!ans || ans.label === "missing" || !ans.quote) {
      return prev;
    }

    // A confirmed field stays confirmed unless the answer states a different number for it
    // (budget, date, page count). Different wording alone is not a contradiction.
    if (prev.label === "confirmed") {
      const prevNums = numbersIn(prev.quote ?? "");
      const ansNums = numbersIn(ans.quote);
      if (ans.label !== "confirmed" || !prevNums || !ansNums || prevNums === ansNums) {
        return prev;
      }
      const spec = byField[prev.field];
      const title = spec?.title ?? prev.field;
      return {
        ...prev,
        label: "unclear",
        quote: ans.quote,
        reason: `Client answer ("${ans.quote}") differs from original request ("${prev.quote}").`,
        question:
          spec?.defaultQuestion ??
          `Can you confirm which ${title.toLowerCase()} applies?`,
        needsReview: false,
      };
    }

    // Verify quote exists verbatim in either original request or client answers
    if (combinedSource.includes(ans.quote)) {
      return {
        ...ans,
        id: prev.id,
      };
    }

    return prev;
  });

  const derived = derive(mergedItems, type);
  return ReviewResponse.parse({
    items: mergedItems,
    ...derived,
    modeUsed,
    projectType: type,
  });
}

export class MergeRateLimitError extends Error {
  readonly info: RateLimitErrorInfo;

  constructor(retryAfterHeader: string | null | undefined) {
    const info = formatRateLimitError(retryAfterHeader);
    super(info.message);
    this.name = "MergeRateLimitError";
    this.info = info;
  }
}

/**
 * Submits `{ text, answers, prevItems }` to `POST /api/merge` (AI first; the server falls back to rules).
 * Surfaces HTTP 429 rate-limit errors without falling back to mock data.
 * Falls back cleanly to `mockMergeReview` only when `/api/merge` is unavailable
 * without interfering with `/api/review`.
 */
export async function submitAnswerMerge(params: {
  text: string;
  answers: string;
  prevItems: Item[];
  projectType?: ProjectType;
}): Promise<MergeResult> {
  const { text, answers, prevItems, projectType = "website" } = params;

  try {
    const res = await fetch("/api/merge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, answers, mode: "hybrid", prevItems, projectType }),
    });

    if (res.status === 429) {
      throw new MergeRateLimitError(res.headers.get("Retry-After"));
    }

    if (res.ok) {
      const json: unknown = await res.json();
      const parsed = ReviewResponse.safeParse(json);
      if (parsed.success) {
        return { response: parsed.data, usedMock: false };
      }
    }
  } catch (err) {
    if (err instanceof MergeRateLimitError) {
      throw err;
    }
    // Endpoint not available yet; fall through to isolated mock adapter
  }

  return {
    response: mockMergeReview(text, answers, prevItems, projectType),
    usedMock: true,
  };
}
