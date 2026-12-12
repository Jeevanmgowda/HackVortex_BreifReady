import { describe, expect, it } from "vitest";
import { GET as healthGet } from "@/app/api/health/route";
import { POST as reviewPost } from "@/app/api/review/route";
import { ReviewResponse } from "@/lib/schema";

describe("GET /api/health", () => {
  it("returns 200 healthy", async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.status).toBe("healthy");
  });

  it("reports llm true only when an API key is set", async () => {
    const saved = process.env.GEMINI_API_KEY;
    try {
      delete process.env.GEMINI_API_KEY;
      expect((await (await healthGet()).json()).llm).toBe(false);
      process.env.GEMINI_API_KEY = "test-key";
      expect((await (await healthGet()).json()).llm).toBe(true);
    } finally {
      if (saved === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = saved;
    }
  });
});

describe("POST /api/review", () => {
  it("rejects bodies over the limit in UTF-8 bytes, not characters", async () => {
    // 22,000 "€" is 22,000 chars but 66,000 bytes, over the 64 KB cap.
    const req = new Request("http://localhost/api/review", {
      method: "POST",
      body: JSON.stringify({ text: "€".repeat(22_000), mode: "rules" }),
    });
    expect((await reviewPost(req)).status).toBe(413);
  });

  it("returns contract-valid ReviewResponse in rules mode with no API key", async () => {
    const req = new Request("http://localhost/api/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: "Hi, we need you to build a website that looks modern, and we need it quickly",
        mode: "hybrid",
      }),
    });

    const res = await reviewPost(req);
    expect(res.status).toBe(200);

    const json = await res.json();
    const parsed = ReviewResponse.safeParse(json);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.modeUsed).toBe("rules");
      expect(parsed.data.checklist).toHaveLength(10);
      expect(parsed.data.brief.confirmed.some((c) => c.field === "scope")).toBe(true);
    }
  });

  it("returns 400 invalid_input when text is over 5000 chars", async () => {
    const req = new Request("http://localhost/api/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "a".repeat(5001), mode: "rules" }),
    });

    const res = await reviewPost(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toBe("invalid_input");
  });

  it("returns 400 invalid_input when text is empty or too short", async () => {
    const req = new Request("http://localhost/api/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "   ", mode: "rules" }),
    });

    const res = await reviewPost(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toBe("invalid_input");
  });
  it("returns 413 before parsing when the body is over 64 KB", async () => {
    const req = new Request("http://localhost/api/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "a".repeat(70_000), mode: "rules" }),
    });

    const res = await reviewPost(req);
    expect(res.status).toBe(413);
    expect((await res.json()).error).toBe("payload_too_large");
  });

  it("returns 400 without internal validation detail for malformed JSON", async () => {
    const req = new Request("http://localhost/api/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{not json",
    });

    const res = await reviewPost(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toBe("invalid_input");
    expect(json.detail).toBeUndefined();
  });
});
