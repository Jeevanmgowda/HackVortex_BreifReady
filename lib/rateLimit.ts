import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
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

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number | null;
  bypassed: boolean;
}

const UPSTASH_TIMEOUT_MS = 2_000;

function bypassResult(): RateLimitResult {
  return { allowed: true, remaining: 10, resetAt: null, bypassed: true };
}

async function checkUpstashRateLimit(identifier: string): Promise<RateLimitResult> {
  // Vercel's Upstash integration names them KV_REST_API_*.
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  if (!url || !token) {
    // No Redis configured: still limit, per instance, rather than let everything through.
    const now = Date.now();
    const wait = memoryLimit(identifier, now);
    return wait === null
      ? { allowed: true, remaining: LIMIT - (hits.get(identifier)?.length ?? 0), resetAt: null, bypassed: true }
      : { allowed: false, remaining: 0, resetAt: now + wait * 1000, bypassed: true };
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const ratelimit = new Ratelimit({
      redis: new Redis({ url, token }),
      limiter: Ratelimit.slidingWindow(10, "60 s"),
      prefix: "briefready:review",
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("upstash_timeout")), UPSTASH_TIMEOUT_MS);
    });

    const res = await Promise.race([ratelimit.limit(identifier), timeoutPromise]);
    return {
      allowed: res.success,
      remaining: res.remaining,
      resetAt: res.reset,
      bypassed: false,
    };
  } catch (err) {
    console.warn("Rate limit check failed open", {
      message: err instanceof Error ? err.message : "unknown_error",
    });
    return bypassResult();
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/**
 * Server side:
 * - When called with a `string` identifier, uses Upstash Redis sliding window (10 / 60s) and fails open;
 *   without Upstash keys it uses the in-memory window instead.
 * - When called with a `Request`, uses the in-memory sliding window and returns Retry-After seconds or null.
 */
export function checkRateLimit(request: Request, now?: number): number | null;
export function checkRateLimit(identifier: string): Promise<RateLimitResult>;
export function checkRateLimit(
  input: string | Request,
  now = Date.now(),
): Promise<RateLimitResult> | number | null {
  if (typeof input === "string") {
    return checkUpstashRateLimit(input);
  }
  const ip = input.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  return memoryLimit(ip, now);
}

/** In-memory sliding window per instance: null when allowed, otherwise the seconds to wait. */
function memoryLimit(ip: string, now: number): number | null {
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
