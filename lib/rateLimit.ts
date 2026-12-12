import { reviewRules } from "@/lib/review";
import type { ReviewResponse } from "@/lib/schema";

export interface AlertMessage {
  message: string;
  tip?: string;
}

export interface RateLimitErrorInfo extends AlertMessage {
  retryAfterSeconds: number | null;
}

export type HybridReviewOutcome =
  | { ok: true; response: ReviewResponse; fellBack: boolean }
  | { ok: false; kind: "bad_request" | "rate_limited"; alert: AlertMessage };

/**
 * Parses HTTP `Retry-After` seconds when provided as a positive integer string.
 * Returns `null` when missing, empty, non-numeric, zero, or negative.
 */
export function parseRetryAfterSeconds(
  headerValue: string | null | undefined,
): number | null {
  if (!headerValue) return null;
  const trimmed = headerValue.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const seconds = Number(trimmed);
  if (!Number.isSafeInteger(seconds) || seconds <= 0) return null;
  return seconds;
}

/**
 * Formats HTTP 429 rate-limit feedback with optional Rules-only guidance.
 */
export function formatRateLimitError(
  retryAfterHeader: string | null | undefined,
  options?: { showRulesOnlyTip?: boolean },
): RateLimitErrorInfo {
  const retryAfterSeconds = parseRetryAfterSeconds(retryAfterHeader);
  const message =
    retryAfterSeconds !== null
      ? `Too many reviews in a minute. Try again in ${retryAfterSeconds} seconds.`
      : "Too many reviews in a minute. Try again shortly.";

  return {
    retryAfterSeconds,
    message,
    ...(options?.showRulesOnlyTip
      ? { tip: "Or switch to Rules only, which runs in your browser." }
      : {}),
  };
}

/**
 * Calls `POST /api/review` in Hybrid mode.
 * Returns explicit alert outcomes for HTTP 400 and HTTP 429 without triggering fallback.
 * Falls back to `reviewRules` only on non-429 server/network failures.
 */
export async function submitHybridReview(
  reqText: string,
): Promise<HybridReviewOutcome> {
  try {
    const res = await fetch("/api/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: reqText, mode: "hybrid" }),
    });

    if (res.status === 429) {
      const info = formatRateLimitError(res.headers.get("Retry-After"), {
        showRulesOnlyTip: true,
      });
      return {
        ok: false,
        kind: "rate_limited",
        alert: { message: info.message, tip: info.tip },
      };
    }

    if (res.status === 400) {
      const body: { message?: unknown } = await res.json().catch(() => ({}));
      return {
        ok: false,
        kind: "bad_request",
        alert: {
          message:
            typeof body.message === "string"
              ? body.message
              : "Enter a request between 10 and 5,000 characters.",
        },
      };
    }

    if (!res.ok) {
      throw new Error(String(res.status));
    }

    const r = (await res.json()) as ReviewResponse;
    return {
      ok: true,
      response: r,
      fellBack: r.modeUsed === "rules",
    };
  } catch {
    return {
      ok: true,
      response: reviewRules(reqText),
      fellBack: true,
    };
  }
}

const WINDOW_MS = 60_000;
const LIMIT = 10;
const hits = new Map<string, number[]>();

/**
 * Server side: sliding window of 10 requests a minute per IP.
 * Returns null when allowed, otherwise the seconds to wait (for `Retry-After`).
 * shortcut: memory is per server instance, so on Vercel each instance counts separately; move to Upstash if abuse shows up.
 */
export function checkRateLimit(request: Request, now = Date.now()): number | null {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= LIMIT) {
    hits.set(ip, recent);
    return Math.max(1, Math.ceil((recent[0] + WINDOW_MS - now) / 1000));
  }
  if (hits.size > 10_000) hits.clear(); // bound memory
  recent.push(now);
  hits.set(ip, recent);
  return null;
}

export function rateLimitedResponse(retryAfterSeconds: number): Response {
  return Response.json(
    { error: "rate_limited", message: "Too many reviews in a minute. Try again shortly." },
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } },
  );
}
