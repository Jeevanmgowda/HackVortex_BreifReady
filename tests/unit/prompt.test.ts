import { describe, expect, it } from "vitest";
import { buildPrompt } from "../../lib/llm/prompt";

describe("lib/llm/prompt.ts", () => {
  it("lists every checklist field and wraps the request as data", () => {
    const { system, user } = buildPrompt("Need a website by 20 May", ["scope", "deadline"]);
    expect(system).toContain("Return ONLY a JSON array");
    expect(user).toContain("- scope:");
    expect(user).toContain("- deadline:");
    expect(user).toContain("<request>Need a website by 20 May</request>");
  });
});
