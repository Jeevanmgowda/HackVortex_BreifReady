import { describe, expect, it } from "vitest";
import lexicon from "../../data/lexicon.json";
import { reviewRules } from "../../lib/review";

// Round 3, improvement 3: the five Hinglish vague words named in the plan.
const CASES = [
  ["jaldi", "deadline", "Website jaldi chahiye."],
  ["ekdum simple", "features", "Website ekdum simple chahiye."],
  ["kuch bhi chalega", "features", "Features mein kuch bhi chalega."],
  ["accha sa", "design_refs", "Design accha sa hona chahiye."],
  ["sasta", "budget", "Budget sasta rakhna."],
] as const;

describe("Hinglish vague words", () => {
  it.each(CASES)("lexicon lists %j for %s", (term, field) => {
    expect(lexicon.terms).toContainEqual(expect.objectContaining({ term, field }));
  });

  it.each(CASES)("flags %j as unclear %s, quoting the client", (term, field, text) => {
    const item = reviewRules(text, "website").items.find((i) => i.field === field);
    expect(item?.label).toBe("unclear");
    expect(text).toContain(item!.quote!);
    // "ekdum simple" may be quoted as just "simple", which is itself a vague word: either way it is the client's text.
    const q = item!.quote!.toLowerCase();
    expect(q.includes(term) || term.includes(q)).toBe(true);
  });
});
