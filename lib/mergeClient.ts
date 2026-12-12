import { derive } from "@/lib/brief/assemble";
import { reviewRules } from "@/lib/review";
import {
  ReviewResponse,
  type Item,
  type Label,
} from "@/lib/schema";
import { CHECKLIST_SPEC_BY_FIELD } from "@/lib/verify";

export interface MergeFieldChange {
  field: string;
  title: string;
  prevLabel: Label;
  nextLabel: Label;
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

  const changes: MergeFieldChange[] = [];
  for (const nextItem of nextResult.items) {
    const prevItem = prevByField.get(nextItem.field);
    if (prevItem && prevItem.label !== nextItem.label) {
      const title =
        CHECKLIST_SPEC_BY_FIELD[nextItem.field]?.title ?? nextItem.field;
      changes.push({
        field: nextItem.field,
        title,
        prevLabel: prevItem.label,
        nextLabel: nextItem.label,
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
 * Isolated frontend mock merge used only until POST /api/merge is implemented by backend.
 * - Keeps original confirmed items intact unless contradicted by answers.
 * - Flags contradictions as `unclear` with a clarifying question.
 * - Promotes newly answered missing/unclear items using exact quotes from `answers`.
 */
export function mockMergeReview(
  originalText: string,
  answers: string,
  prevItems: Item[],
  mode: "hybrid" | "rules",
): ReviewResponse {
  const answerReview = reviewRules(answers);
  const answerByField = new Map<string, Item>(
    answerReview.items.map((it) => [it.field, it]),
  );

  const combinedSource = `${originalText}\n${answers}`;

  const mergedItems: Item[] = prevItems.map((prev) => {
    const ans = answerByField.get(prev.field);
    if (!ans || ans.label === "missing" || !ans.quote) {
      return prev;
    }

    // Contradiction guard: if original request already confirmed a different value,
    // keep the field `unclear` with a clarifying question rather than auto-confirming.
    if (
      prev.label === "confirmed" &&
      prev.quote &&
      ans.label === "confirmed" &&
      ans.quote.toLowerCase() !== prev.quote.toLowerCase()
    ) {
      const spec = CHECKLIST_SPEC_BY_FIELD[prev.field];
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

  const derived = derive(mergedItems);
  return ReviewResponse.parse({
    items: mergedItems,
    ...derived,
    modeUsed: mode === "hybrid" ? "rules" : "rules",
  });
}

/**
 * Submits `{ text, answers, mode }` to `POST /api/merge`.
 * Falls back cleanly to `mockMergeReview` when `/api/merge` is not yet deployed (404/405/501)
 * without interfering with `/api/review`.
 */
export async function submitAnswerMerge(params: {
  text: string;
  answers: string;
  mode: "hybrid" | "rules";
  prevItems: Item[];
}): Promise<MergeResult> {
  const { text, answers, mode, prevItems } = params;

  try {
    const res = await fetch("/api/merge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, answers, mode }),
    });

    if (res.ok) {
      const json: unknown = await res.json();
      const parsed = ReviewResponse.safeParse(json);
      if (parsed.success) {
        return { response: parsed.data, usedMock: false };
      }
    }
  } catch {
    // Endpoint not available yet; fall through to isolated mock adapter
  }

  return {
    response: mockMergeReview(text, answers, prevItems, mode),
    usedMock: true,
  };
}
