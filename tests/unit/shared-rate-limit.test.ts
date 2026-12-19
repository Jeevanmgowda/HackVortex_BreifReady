import { afterEach, describe, expect, it, vi } from "vitest";
import { limitRequest } from "@/lib/sharedRateLimit";

const req = (ip: string) => new Request("http://x/api/review", { headers: { "x-forwarded-for": ip } });
const redisReply = (count: number) => new Response(JSON.stringify([{ result: count }, { result: 1 }]), { status: 200 });

describe("lib/sharedRateLimit.ts", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("uses one shared Redis count, sends only a hashed IP, and waits until the window ends", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://redis.test");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "t");
    const fetchMock = vi.fn().mockResolvedValueOnce(redisReply(10)).mockResolvedValueOnce(redisReply(11));
    vi.stubGlobal("fetch", fetchMock);
    const now = 120_000 + 15_000; // 15 s into a minute window
    expect(await limitRequest(req("203.0.113.9"), now)).toBeNull();
    expect(await limitRequest(req("203.0.113.9"), now)).toBe(45);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://redis.test/pipeline");
    expect(init.headers.Authorization).toBe("Bearer t");
    expect(String(init.body)).not.toContain("203.0.113.9");
    expect(String(init.body)).toMatch(/"INCR","rl:[0-9a-f]{32}:2"/);
  });

  it("falls back to the per-instance limit when Redis fails or no keys are set", async () => {
    vi.stubEnv("KV_REST_API_URL", "https://redis.test");
    vi.stubEnv("KV_REST_API_TOKEN", "t");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
    const t = 9_000_000;
    for (let i = 0; i < 10; i++) expect(await limitRequest(req("198.51.100.7"), t + i)).toBeNull();
    expect(await limitRequest(req("198.51.100.7"), t + 10)).toBe(60);
    vi.unstubAllEnvs();
    expect(await limitRequest(req("198.51.100.8"), t)).toBeNull();
  });

  it("gives link reads their own looser count, which doesn't use up the shared one", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    const read = { name: "read", limit: 60 };
    const t = 30_000_000;
    for (let i = 0; i < 60; i++) expect(await limitRequest(req("192.0.2.40"), t + i, read)).toBeNull();
    expect(await limitRequest(req("192.0.2.40"), t + 60, read)).toBe(60);
    expect(await limitRequest(req("192.0.2.40"), t + 61)).toBeNull(); // reviews and answers still allowed

    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://redis.test");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "t");
    const fetchMock = vi.fn().mockResolvedValue(redisReply(60));
    vi.stubGlobal("fetch", fetchMock);
    expect(await limitRequest(req("192.0.2.41"), t, read)).toBeNull();
    expect(String(fetchMock.mock.calls[0][1].body)).toMatch(/"INCR","rl:read:[0-9a-f]{32}:/);
  });
});
