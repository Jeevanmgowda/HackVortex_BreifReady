import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as reviewPost } from "@/app/api/review/route";
import * as rateLimitMod from "@/lib/sharedRateLimit";
import * as supabaseMod from "@/lib/supabase/server";

describe("POST /api/review & GET /api/briefs/[id] integration", () => {
  const savedRedisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const savedRedisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  const savedSbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const savedSbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  beforeEach(() => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (savedRedisUrl !== undefined) process.env.UPSTASH_REDIS_REST_URL = savedRedisUrl;
    if (savedRedisToken !== undefined) process.env.UPSTASH_REDIS_REST_TOKEN = savedRedisToken;
    if (savedSbUrl !== undefined) process.env.NEXT_PUBLIC_SUPABASE_URL = savedSbUrl;
    if (savedSbKey !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = savedSbKey;
  });

  it("works seamlessly without Redis or Supabase configured", async () => {
    const req = new Request("http://localhost/api/review", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "203.0.113.50, 10.0.0.1",
      },
      body: JSON.stringify({
        text: "Hi, we need you to build a website that looks modern, and we need it quickly",
        mode: "rules",
      }),
    });

    const res = await reviewPost(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("X-RateLimit-Remaining")).toBe("9"); // counted in memory without Redis;

    const json = await res.json();
    expect(json.modeUsed).toBe("rules");
    expect(json).not.toHaveProperty("briefId");
  });

  it("sets X-RateLimit-Remaining from Redis and stores nothing (links are created with consent)", async () => {
    vi.spyOn(rateLimitMod, "checkReviewRateLimit").mockResolvedValueOnce({
      allowed: true,
      remaining: 7,
      resetAt: Date.now() + 30_000,
      bypassed: false,
    });
    const store = vi.spyOn(supabaseMod, "createBrief");

    const req = new Request("http://localhost/api/review", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-real-ip": "198.51.100.12",
      },
      body: JSON.stringify({
        text: "Build a 5-page website for our clinic, budget ₹50,000",
        mode: "rules",
      }),
    });

    const res = await reviewPost(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("X-RateLimit-Remaining")).toBe("7");

    const json = await res.json();
    expect(json).not.toHaveProperty("briefId");
    expect(store).not.toHaveBeenCalled();
  });

  it("returns 429 with X-RateLimit-Remaining: 0 and Retry-After when rate limited", async () => {
    vi.spyOn(rateLimitMod, "checkReviewRateLimit").mockResolvedValueOnce({
      allowed: false,
      remaining: 0,
      resetAt: Date.now() + 45_000,
      bypassed: false,
    });

    const req = new Request("http://localhost/api/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "Build a website", mode: "rules" }),
    });

    const res = await reviewPost(req);
    expect(res.status).toBe(429);
    expect(res.headers.get("X-RateLimit-Remaining")).toBe("0");
    expect(Number(res.headers.get("Retry-After"))).toBeGreaterThan(0);

    const json = await res.json();
    expect(json.error).toContain("Too many requests");
  });
});
