import { describe, expect, it } from "vitest";
import {
  formatBriefForClipboard,
  formatChecklistForClipboard,
  formatMarkdownExport,
  formatQuestionsForClipboard,
} from "@/lib/export";
import { MOCK_REVIEW_RESPONSE } from "@/lib/mockReviewResponse";

describe("lib/export.ts", () => {
  it("formats Markdown matching the Role Guide specification", () => {
    const md = formatMarkdownExport({
      brief: MOCK_REVIEW_RESPONSE.brief,
      clarityScore: 10,
      questions: MOCK_REVIEW_RESPONSE.questions.slice(0, 2),
    });

    expect(md).toContain("# Project brief (draft for review)");
    expect(md).toContain("**Clarity:** 10/100 - Not ready to quote");
    expect(md).toContain("## Confirmed");
    expect(md).toContain('- Deliverable / Scope: _("build a website")_');
    expect(md).toContain("## To be confirmed");
    expect(md).toContain("## Questions for the client");
    expect(md).toContain("1. Which pages do you need");
    expect(md).toContain("[Scope]");
  });

  it("formats questions for clipboard with intro line and preserves order", () => {
    const text = formatQuestionsForClipboard(
      MOCK_REVIEW_RESPONSE.questions.slice(0, 2),
    );
    const lines = text.split("\n");
    expect(lines[0]).toBe(
      "Thanks for reaching out. A few quick questions so I can give you an accurate quote:",
    );
    expect(lines[2]).toMatch(/^1\. /);
    expect(lines[3]).toMatch(/^2\. /);
  });

  it("formats brief and checklist cleanly for Gmail/WhatsApp", () => {
    const briefText = formatBriefForClipboard(MOCK_REVIEW_RESPONSE.brief, 10);
    expect(briefText).toContain("Project brief (draft for review)");
    expect(briefText).toContain("Confirmed:");

    const checklistText = formatChecklistForClipboard(
      MOCK_REVIEW_RESPONSE.checklist,
      { scope: true },
    );
    expect(checklistText).toContain("- [x] Deliverable / Scope:");
    expect(checklistText).toContain("To be confirmed:");
  });
});
