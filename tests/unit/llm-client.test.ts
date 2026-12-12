import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as reviewPost } from "@/app/api/review/route";
import { derive } from "@/lib/brief/assemble";
import type { Field, Item } from "@/lib/schema";

const mockCreate = vi.fn();

vi.mock("@google/genai", () => {
  return {
    GoogleGenAI: class MockGoogleGenAI {
      models = {
        generateContent: mockCreate,
      };
    },
  };
});

import { extractWithLLM } from "@/lib/llm/client";

const CHECKLIST_FIELDS: Field[] = ["scope", "budget", "deadline"];

describe("lib/llm/client.ts", () => {
  const originalApiKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GEMINI_API_KEY = "test-key";
  });

  afterEach(() => {
    if (originalApiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalApiKey;
    }
  });

  it("parses valid JSON array (including markdown fences) and validates against Item schema", async () => {
    const mockItems: Item[] = [
      {
        id: "item_scope",
        field: "scope",
        label: "confirmed",
        quote: "build a website",
        reason: "Explicitly stated.",
        question: null,
        impact: "scope",
        needsReview: false,
      },
    ];

    mockCreate.mockResolvedValueOnce({
      text: "```json\n" + JSON.stringify(mockItems) + "\n```",
    });

    const result = await extractWithLLM("We need to build a website", CHECKLIST_FIELDS);
    expect(result).toHaveLength(1);
    expect(result[0].field).toBe("scope");
    expect(result[0].quote).toBe("build a website");
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  it("retries once with the backup model and succeeds on second attempt", async () => {
    const mockItems: Item[] = [
      {
        id: "item_budget",
        field: "budget",
        label: "confirmed",
        quote: "$5,000",
        reason: "Budget stated.",
        question: null,
        impact: "cost",
        needsReview: false,
      },
    ];

    mockCreate
      .mockRejectedValueOnce(new Error('{"error":{"code":503,"status":"UNAVAILABLE"}}'))
      .mockResolvedValueOnce({ text: JSON.stringify(mockItems) });

    const result = await extractWithLLM("Our budget is $5,000", CHECKLIST_FIELDS);
    expect(result[0].field).toBe("budget");
    expect(mockCreate).toHaveBeenCalledTimes(2);
    expect(mockCreate.mock.calls[1][0].model).not.toBe(mockCreate.mock.calls[0][0].model);
  });

  it("throws after exhausting retry when LLM fails or returns invalid JSON", async () => {
    mockCreate.mockResolvedValue({ text: "not valid json" });

    await expect(
      extractWithLLM("We need a website", CHECKLIST_FIELDS),
    ).rejects.toThrow();
    expect(mockCreate).toHaveBeenCalledTimes(2);
  });

  it("tries the backup model after a timeout, then gives up within 30 s", async () => {
    vi.useFakeTimers();
    try {
      mockCreate.mockImplementation(
        ({ config }: { config: { abortSignal: AbortSignal } }) =>
          new Promise((_, reject) =>
            config.abortSignal.addEventListener("abort", () => reject(new Error("This operation was aborted"))),
          ),
      );
      const result = expect(extractWithLLM("We need a website", CHECKLIST_FIELDS)).rejects.toThrow(/timed out after/);
      await vi.advanceTimersByTimeAsync(30_000);
      await result;
      expect(mockCreate).toHaveBeenCalledTimes(2);
      expect(mockCreate.mock.calls[1][0].model).not.toBe(mockCreate.mock.calls[0][0].model);
    } finally {
      vi.useRealTimers();
    }
  });

  it("falls back gracefully to rules mode in POST /api/review when LLM fails", async () => {
    mockCreate.mockRejectedValue(new Error("timeout"));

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
    expect(json.modeUsed).toBe("rules");
    expect(json.checklist).toHaveLength(10);
  });

  it("checks hybrid quotes against the original text, not the redacted one", async () => {
    const text = "Need a 5 page website. Call 98765 43210 for details about the booking form.";
    const aiItems: Item[] = [
      { id: "item_scope", field: "scope", label: "confirmed", quote: "Need a 5 page website", reason: "Stated.", question: null, impact: null, needsReview: false },
      { id: "item_features", field: "features", label: "confirmed", quote: "Call [REDACTED_PHONE] for details about the booking form", reason: "Booking form.", question: null, impact: null, needsReview: false },
    ];
    mockCreate.mockResolvedValueOnce({ text: JSON.stringify(aiItems) });

    const res = await reviewPost(
      new Request("http://localhost/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, mode: "hybrid" }),
      }),
    );
    const json = await res.json();
    expect(json.modeUsed).toBe("hybrid");
    // The AI never saw the phone number.
    expect(JSON.stringify(mockCreate.mock.calls[0][0])).not.toContain("98765 43210");
    // Keeps Gemini inside the timeout; default thinking timed out in production.
    expect(mockCreate.mock.calls[0][0].config.thinkingConfig).toEqual({ thinkingLevel: "MINIMAL" });
    const features = json.items.find((i: Item) => i.field === "features");
    expect(features.label).toBe("unclear");
    expect(features.needsReview).toBe(true);
    for (const it of json.items as Item[]) if (it.label === "confirmed") expect(text).toContain(it.quote);
  });
});

describe("lib/brief/assemble.ts confirmed-only checklist & brief", () => {
  it("outputs 'To be confirmed' in checklist for unclear and missing fields", () => {
    const items: Item[] = [
      {
        id: "item_scope",
        field: "scope",
        label: "confirmed",
        quote: "build a website",
        reason: "Stated.",
        question: null,
        impact: "scope",
        needsReview: false,
      },
      {
        id: "item_design_refs",
        field: "design_refs",
        label: "unclear",
        quote: "modern",
        reason: "Vague.",
        question: "Share example sites?",
        impact: "scope",
        needsReview: false,
      },
    ];

    const derived = derive(items);
    expect(derived.brief.confirmed).toHaveLength(1);
    expect(derived.brief.confirmed[0].quote).toBe("build a website");

    const designRow = derived.checklist.find((r) => r.field === "design_refs");
    expect(designRow?.status).toBe("unclear");
    expect(designRow?.value).toBe("To be confirmed");

    const budgetRow = derived.checklist.find((r) => r.field === "budget");
    expect(budgetRow?.status).toBe("missing");
    expect(budgetRow?.value).toBe("To be confirmed");
  });
});
