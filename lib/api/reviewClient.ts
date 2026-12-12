import { COPY } from "@/lib/copy";
import { runBrowserRulesReview } from "@/lib/rules/browserRules";
import { ReviewRequest, ReviewResponse } from "@/lib/schema";

export type ReviewSubmissionResult =
  | {
      ok: true;
      data: ReviewResponse;
      isFallback: boolean;
    }
  | {
      ok: false;
      errorMessage: string;
    };

/**
 * Submits a client request for review.
 * - In `rules` mode: executes deterministically in the browser with zero API calls.
 * - In `hybrid` mode: calls `POST /api/review` and validates with Zod `ReviewResponse`.
 */
export async function submitReview(input: {
  text: string;
  mode: "hybrid" | "rules";
}): Promise<ReviewSubmissionResult> {
  const parsedReq = ReviewRequest.safeParse(input);
  if (!parsedReq.success) {
    const trimmedLength = input.text.trim().length;
    if (trimmedLength > 5000) {
      return { ok: false, errorMessage: COPY.errors.tooLong };
    }
    return { ok: false, errorMessage: COPY.errors.tooShort };
  }

  const { text, mode } = parsedReq.data;

  if (mode === "rules") {
    const data = runBrowserRulesReview(text);
    return { ok: true, data, isFallback: false };
  }

  try {
    const res = await fetch("/api/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, mode: "hybrid" }),
    });

    if (!res.ok) {
      return { ok: false, errorMessage: COPY.errors.serverError };
    }

    const json: unknown = await res.json();
    const parsedRes = ReviewResponse.safeParse(json);
    if (!parsedRes.success) {
      return { ok: false, errorMessage: COPY.errors.serverError };
    }

    return {
      ok: true,
      data: parsedRes.data,
      isFallback: parsedRes.data.modeUsed === "rules",
    };
  } catch {
    return { ok: false, errorMessage: COPY.errors.serverError };
  }
}
