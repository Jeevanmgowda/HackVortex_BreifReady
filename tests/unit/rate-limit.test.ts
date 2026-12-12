import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MERGE_SUPPORTS_LOCAL_RULES,
  MergeRateLimitError,
  submitAnswerMerge,
} from "@/lib/mergeClient";
import {
  formatRateLimitError,
  parseRetryAfterSeconds,
  submitHybridReview,
} from "@/lib/rateLimit";
import { reviewRules } from "@/lib/review";

describe("lib/rateLimit.ts", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("parses valid positive integer Retry-After seconds and rejects invalid headers", () => {
    expect(parseRetryAfterSeconds("42")).toBe(42);
    expect(parseRetryAfterSeconds(" 15 ")).toBe(15);
    expect(parseRetryAfterSeconds(null)).toBeNull();
    expect(parseRetryAfterSeconds("")).toBeNull();
    expect(parseRetryAfterSeconds("0")).toBeNull();
    expect(parseRetryAfterSeconds("-5")).toBeNull();
    expect(parseRetryAfterSeconds("abc")).toBeNull();
    expect(parseRetryAfterSeconds("Wed, 21 Oct 2026 07:28:00 GMT")).toBeNull();
  });

  it("formats Hybrid 429 message with valid Retry-After and Rules-only tip", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: "rate_limited" }), {
          status: 429,
          headers: { "Retry-After": "37", "Content-Type": "application/json" },
        }),
      ),
    );

    const outcome = await submitHybridReview(
      "Build a 5-page marketing website with contact form.",
    );

    expect(outcome).toEqual({
      ok: false,
      kind: "rate_limited",
      alert: {
        message: "Too many reviews in a minute. Try again in 37 seconds.",
        tip: "Or switch to Rules only, which runs in your browser.",
      },
    });
  });

  it("formats Hybrid 429 fallback message cleanly when Retry-After is missing or invalid", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: "rate_limited" }), {
          status: 429,
          headers: { "Retry-After": "invalid-value" },
        }),
      ),
    );

    const outcome = await submitHybridReview(
      "Build a 5-page marketing website with contact form.",
    );

    expect(outcome).toEqual({
      ok: false,
      kind: "rate_limited",
      alert: {
        message: "Too many reviews in a minute. Try again shortly.",
        tip: "Or switch to Rules only, which runs in your browser.",
      },
    });
  });

  it("still falls back to local rules on non-429 API failures", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: "upstream_down" }), {
          status: 503,
        }),
      ),
    );

    const outcome = await submitHybridReview(
      "Build a 5-page marketing website with contact form and booking calendar.",
    );

    expect(outcome.ok).toBe(true);
    if (outcome.ok) {
      expect(outcome.fellBack).toBe(true);
      expect(outcome.response.modeUsed).toBe("rules");
    }
  });

  it("omits Rules-only tip unless explicitly enabled", () => {
    expect(formatRateLimitError("12", { showRulesOnlyTip: false })).toEqual({
      retryAfterSeconds: 12,
      message: "Too many reviews in a minute. Try again in 12 seconds.",
    });
    expect(MERGE_SUPPORTS_LOCAL_RULES).toBe(true);
  });

  it("handles HTTP 429 on /api/merge with valid Retry-After and the Rules-only tip", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: "rate_limited" }), {
          status: 429,
          headers: { "Retry-After": "28", "Content-Type": "application/json" },
        }),
      ),
    );

    const original = "Build a 5-page bakery site.";
    const initial = reviewRules(original);

    await expect(
      submitAnswerMerge({
        text: original,
        answers: "Budget is $4,000.",
        mode: "hybrid",
        prevItems: initial.items,
      }),
    ).rejects.toSatisfy((err: unknown) => {
      if (!(err instanceof MergeRateLimitError)) return false;
      expect(err.info.retryAfterSeconds).toBe(28);
      expect(err.info.message).toBe(
        "Too many reviews in a minute. Try again in 28 seconds.",
      );
      expect(err.info.tip).toBe("Or switch to Rules only, which runs in your browser.");
      return true;
    });
  });

  it("handles HTTP 429 on /api/merge with missing Retry-After without falling back to mock merge", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: "rate_limited" }), {
          status: 429,
        }),
      ),
    );

    const original = "Build a 5-page bakery site.";
    const initial = reviewRules(original);

    await expect(
      submitAnswerMerge({
        text: original,
        answers: "Budget is $4,000.",
        mode: "hybrid",
        prevItems: initial.items,
      }),
    ).rejects.toSatisfy((err: unknown) => {
      if (!(err instanceof MergeRateLimitError)) return false;
      expect(err.info.retryAfterSeconds).toBeNull();
      expect(err.info.message).toBe(
        "Too many reviews in a minute. Try again shortly.",
      );
      return true;
    });
  });

  it("merges Rules-only answers in the browser without calling /api/merge", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const original = "Build a 5-page bakery site.";
    const { usedMock } = await submitAnswerMerge({
      text: original,
      answers: "Budget is $4,000.",
      mode: "rules",
      prevItems: reviewRules(original).items,
    });
    expect(usedMock).toBe(true);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
