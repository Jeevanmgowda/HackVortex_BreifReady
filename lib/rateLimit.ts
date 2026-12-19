import { reviewRules } from "@/lib/review";
import type { ProjectType, ReviewResponse } from "@/lib/schema";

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
 * Formats HTTP 429 rate-limit feedback.
 */
export function formatRateLimitError(
  retryAfterHeader: string | null | undefined,
): RateLimitErrorInfo {
  const retryAfterSeconds = parseRetryAfterSeconds(retryAfterHeader);
  const message =
    retryAfterSeconds !== null
      ? `Too many reviews in a minute. Try again in ${retryAfterSeconds} seconds.`
      : "Too many reviews in a minute. Try again shortly.";

  return { retryAfterSeconds, message };
}

/**
 * Calls `POST /api/review` (AI first; the server falls back to rules).
 * Returns explicit alert outcomes for HTTP 400 and HTTP 429 without triggering fallback.
 * Falls back to `reviewRules` only on non-429 server/network failures.
 */
export async function submitHybridReview(
  reqText: string,
  projectType?: ProjectType,
): Promise<HybridReviewOutcome> {
  try {
    const res = await fetch("/api/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: reqText, mode: "hybrid", projectType }),
    });

    if (res.status === 429) {
      const info = formatRateLimitError(res.headers.get("Retry-After"));
      return {
        ok: false,
        kind: "rate_limited",
        alert: { message: info.message },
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
      response: reviewRules(reqText, projectType),
      fellBack: true,
    };
  }
}

const WINDOW_MS = 60_000;
const LIMIT = 10;
const hits = new Map<string, number[]>();

/** A separate count with its own limit, e.g. for reads that are polled. Without one, requests share the 10-a-minute count. */
export interface RateBucket {
  name: string;
  limit: number;
}

/** Server side, in-memory sliding window per instance: Retry-After seconds, or null when allowed. */
export function checkRateLimit(request: Request, now = Date.now(), bucket?: RateBucket): number | null {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  return memoryLimit(bucket ? `${bucket.name}:${ip}` : ip, now, bucket?.limit);
}

/** Requests left for this IP in the in-memory window. */
export const memoryRemaining = (ip: string) => LIMIT - (hits.get(ip)?.length ?? 0);

/** In-memory sliding window per instance: null when allowed, otherwise the seconds to wait. */
export function memoryLimit(ip: string, now: number, limit = LIMIT): number | null {
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= limit) {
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
