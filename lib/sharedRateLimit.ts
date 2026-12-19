// Server only. One shared count across all serverless instances, via Upstash Redis's REST API.
// Without Upstash keys, or if Redis fails, it falls back to the per-instance limit in lib/rateLimit.ts.
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { checkRateLimit, memoryLimit, memoryRemaining, type RateBucket } from "./rateLimit";

const LIMIT = 10;
const WINDOW_S = 60;

const env = () => ({
  url: process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN,
});

// Only a hash of the IP is sent to Redis, never the address itself.
async function hashIp(ip: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`briefready:${ip}`));
  return Buffer.from(bytes).toString("hex").slice(0, 32);
}

/** Returns null when allowed, otherwise the seconds to wait (for `Retry-After`). */
export async function limitRequest(request: Request, now = Date.now(), bucket?: RateBucket): Promise<number | null> {
  const { url, token } = env();
  if (!url || !token) return checkRateLimit(request, now, bucket);
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
    const window = Math.floor(now / 1000 / WINDOW_S);
    const key = `rl:${bucket ? `${bucket.name}:` : ""}${await hashIp(ip)}:${window}`;
    // Fixed one-minute window: count this request, and let the key expire with the window.
    const res = await fetch(`${url}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify([["INCR", key], ["EXPIRE", key, String(WINDOW_S * 2)]]),
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) throw new Error(String(res.status));
    const [{ result: count }] = (await res.json()) as [{ result: number }, unknown];
    if (typeof count !== "number") throw new Error("bad reply");
    if (count <= (bucket?.limit ?? LIMIT)) return null;
    return Math.max(1, (window + 1) * WINDOW_S - Math.floor(now / 1000));
  } catch {
    // Redis down or slow: keep serving, with the per-instance limit.
    return checkRateLimit(request, now, bucket);
  }
}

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

/**
 * /api/review: Upstash sliding window (10 / 60s), failing open on Redis errors;
 * without Upstash keys it uses the in-memory window instead.
 */
export async function checkReviewRateLimit(identifier: string): Promise<RateLimitResult> {
  // Vercel's Upstash integration names them KV_REST_API_*.
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  if (!url || !token) {
    // No Redis configured: still limit, per instance, rather than let everything through.
    const now = Date.now();
    const wait = memoryLimit(identifier, now);
    return wait === null
      ? { allowed: true, remaining: memoryRemaining(identifier), resetAt: null, bypassed: true }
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
