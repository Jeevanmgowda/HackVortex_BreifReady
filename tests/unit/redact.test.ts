import { describe, expect, it } from "vitest";
import { redactPII } from "@/lib/redact";

describe("lib/redact.ts", () => {
  it("masks email addresses and Indian/international phone numbers", () => {
    const input =
      "Contact me at manish.dev@example.com or +91 94800 73269 / 9876543210, US: +1 (555) 123-4567.";
    const res = redactPII(input);

    expect(res.redactedText).not.toContain("manish.dev@example.com");
    expect(res.redactedText).not.toContain("94800 73269");
    expect(res.redactedText).not.toContain("9876543210");
    expect(res.redactedText).not.toContain("123-4567");
    expect(res.redactedText).toContain("[REDACTED_EMAIL]");
    expect(res.redactedText).toContain("[REDACTED_PHONE]");
    expect(res.redactionsCount).toBe(4);
  });

  it("preserves budgets, dates, and URLs without corrupting them", () => {
    const input =
      "Budget is ₹50,000 or $5,000 (Rs. 60000). Launch by 2026-12-12 or 12/12/2026. Ref: https://example.com/site-v2";
    const res = redactPII(input);

    expect(res.redactedText).toBe(input);
    expect(res.redactionsCount).toBe(0);
  });
});
