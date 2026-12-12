import { ReviewResponse } from "@/lib/schema";

export const DRAFT_KEY = "briefready-draft";
export const DRAFT_VERSION = 2;

export interface SavedDraft {
  v?: number;
  text: string;
  answers?: string;
  checkedFields?: Record<string, boolean>;
  /** v2: the last review, so a refresh keeps the result. */
  review?: { reviewed: string; result: ReviewResponse };
}

const isTicks = (x: unknown): x is Record<string, boolean> =>
  !!x && typeof x === "object" && !Array.isArray(x);

/**
 * Reads any saved draft shape and migrates it to the current one:
 * v0 plain text, the old zustand `{ state: {...} }` wrapper, v1 `{ text, answers, checkedFields }`, and v2 with `review`.
 * Broken JSON keeps the raw text; a review that fails the schema is dropped, never trusted.
 */
export function readDraft(raw: string): SavedDraft {
  if (!raw.startsWith("{")) return { v: DRAFT_VERSION, text: raw };
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { v: DRAFT_VERSION, text: raw };
  }
  const state = (isTicks(parsed.state) ? parsed.state : {}) as Record<string, unknown>;
  const text = typeof parsed.text === "string" ? parsed.text : typeof state.text === "string" ? state.text : "";
  const answers = typeof parsed.answers === "string" ? parsed.answers : undefined;
  const ticks = isTicks(parsed.checkedFields) ? parsed.checkedFields : isTicks(state.checkedFields) ? state.checkedFields : undefined;
  const rv = isTicks(parsed.review) ? (parsed.review as Record<string, unknown>) : null;
  const result = rv ? ReviewResponse.safeParse(rv.result) : null;
  const review =
    rv && typeof rv.reviewed === "string" && result?.success ? { reviewed: rv.reviewed, result: result.data } : undefined;
  return {
    v: DRAFT_VERSION,
    text,
    ...(answers !== undefined ? { answers } : {}),
    ...(ticks ? { checkedFields: ticks } : {}),
    ...(review ? { review } : {}),
  };
}
