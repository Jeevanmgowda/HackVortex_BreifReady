import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockLimit = vi.fn();

vi.mock("@upstash/ratelimit", () => {
  class MockRatelimit {
    static slidingWindow = vi.fn(() => "sliding-window");
    limit = mockLimit;
  }
  return { Ratelimit: MockRatelimit };
});

vi.mock("@upstash/redis", () => {
  class MockRedis {}
  return { Redis: MockRedis };
});

import { checkReviewRateLimit as checkRateLimit } from "@/lib/sharedRateLimit";

describe("Upstash checkRateLimit(identifier)", () => {
  const savedUrl = process.env.UPSTASH_REDIS_REST_URL;
  const savedToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    if (savedUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = savedUrl;
    if (savedToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = savedToken;
  });

  it("falls back to the in-memory limit when Upstash env vars are missing", async () => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    vi.stubEnv("KV_REST_API_URL", "");
    vi.stubEnv("KV_REST_API_TOKEN", "");

    for (let i = 0; i < 10; i++) {
      expect(await checkRateLimit("203.0.113.1")).toMatchObject({ allowed: true, bypassed: true });
    }
    const refused = await checkRateLimit("203.0.113.1");
    expect(refused).toMatchObject({ allowed: false, remaining: 0, bypassed: true });
    expect(refused.resetAt).toBeGreaterThan(Date.now());
    expect(await checkRateLimit("203.0.113.99")).toMatchObject({ allowed: true }); // other clients unaffected
    expect(mockLimit).not.toHaveBeenCalled();
  });

  it("returns allowed=true and remaining count during normal operation", async () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.com";
    process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";
    mockLimit.mockResolvedValueOnce({
      success: true,
      remaining: 9,
      reset: 1_700_000_000_000,
    });

    const res = await checkRateLimit("203.0.113.2");
    expect(res).toEqual({
      allowed: true,
      remaining: 9,
      resetAt: 1_700_000_000_000,
      bypassed: false,
    });
  });

  it("uses Vercel's KV_REST_API_* names when the UPSTASH_* ones are missing", async () => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    vi.stubEnv("KV_REST_API_URL", "https://redis.example.com");
    vi.stubEnv("KV_REST_API_TOKEN", "test-token");
    mockLimit.mockResolvedValueOnce({ success: false, remaining: 0, reset: 1_700_000_060_000 });

    const res = await checkRateLimit("203.0.113.5");
    expect(res).toMatchObject({ allowed: false, bypassed: false });
  });

  it("returns allowed=false when Upstash rate limit is exceeded", async () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.com";
    process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";
    mockLimit.mockResolvedValueOnce({
      success: false,
      remaining: 0,
      reset: 1_700_000_060_000,
    });

    const res = await checkRateLimit("203.0.113.3");
    expect(res.allowed).toBe(false);
    expect(res.remaining).toBe(0);
    expect(res.bypassed).toBe(false);
  });

  it("fails open when Upstash throws a network error", async () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.com";
    process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";
    mockLimit.mockRejectedValueOnce(new Error("ECONNRESET"));

    const res = await checkRateLimit("203.0.113.4");
    expect(res).toEqual({
      allowed: true,
      remaining: 10,
      resetAt: null,
      bypassed: true,
    });
  });
});
