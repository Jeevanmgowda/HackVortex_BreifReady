// Server only. One shared count across all serverless instances, via Upstash Redis's REST API.
// Without Upstash keys, or if Redis fails, it falls back to the per-instance limit in lib/rateLimit.ts.
import { checkRateLimit } from "./rateLimit";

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
export async function limitRequest(request: Request, now = Date.now()): Promise<number | null> {
  const { url, token } = env();
  if (!url || !token) return checkRateLimit(request, now);
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
    const window = Math.floor(now / 1000 / WINDOW_S);
    const key = `rl:${await hashIp(ip)}:${window}`;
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
    if (count <= LIMIT) return null;
    return Math.max(1, (window + 1) * WINDOW_S - Math.floor(now / 1000));
  } catch {
    // Redis down or slow: keep serving, with the per-instance limit.
    return checkRateLimit(request, now);
  }
}
