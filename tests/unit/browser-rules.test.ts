import { describe, expect, it } from "vitest";
import samplesData from "@/data/samples.json";
import { runBrowserRulesReview } from "@/lib/rules/browserRules";
import { ReviewResponse } from "@/lib/schema";

describe("lib/rules/browserRules.ts", () => {
  it("produces schema-valid ReviewResponse for all 3 sample requests", () => {
    for (const sample of samplesData.samples) {
      const res = runBrowserRulesReview(sample.text);
      const parsed = ReviewResponse.safeParse(res);
      expect(parsed.success).toBe(true);
      expect(res.modeUsed).toBe("rules");
      expect(res.checklist).toHaveLength(10);
      expect(res.questions.length).toBeLessThanOrEqual(8);
    }
  });

  it("demotes vague words like modern and quickly to unclear", () => {
    const vagueSample = samplesData.samples[0].text;
    const res = runBrowserRulesReview(vagueSample);

    const design = res.items.find((i) => i.field === "design_refs");
    const deadline = res.items.find((i) => i.field === "deadline");
    expect(design?.label).toBe("unclear");
    expect(deadline?.label).toBe("unclear");
  });
});
