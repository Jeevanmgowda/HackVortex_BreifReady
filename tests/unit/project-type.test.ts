import { describe, expect, it } from "vitest";
import corpus from "@/eval/corpus/synthetic.json";
import samples from "@/data/samples.json";
import { buildPrompt } from "@/lib/llm/prompt";
import { reviewRules } from "@/lib/review";
import { ReviewResponse } from "@/lib/schema";
import { checklistFor, detectProjectType } from "@/lib/verify";

const TRAFFIC =
  "We are looking for a development team to build an AI-powered traffic monitoring and prediction platform. " +
  "Integrate CCTV camera feeds, detect and classify vehicles using computer vision, and show an admin dashboard.";

describe("project types", () => {
  it("has a software checklist with the same 10 fields, weights summing to 100", () => {
    const web = checklistFor("website").list.map((s) => s.field);
    const sw = checklistFor("software").list;
    expect(sw.map((s) => s.field)).toEqual(web);
    expect(sw.reduce((n, s) => n + s.weight, 0)).toBe(100);
    expect(checklistFor("software").byField.pages.title).toBe("Screens and modules");
  });

  it("detects software requests, keeps every website request a website, and reads each sample with its checklist", () => {
    expect(detectProjectType(TRAFFIC)).toBe("software");
    expect(detectProjectType("Need a mobile app and an API for our delivery platform.")).toBe("software");
    expect(detectProjectType("Website for my salon with an online booking system.")).toBe("website");
    for (const r of corpus) expect(detectProjectType(r.text), r.id).toBe("website");
    for (const s of samples.samples) expect(detectProjectType(s.text), s.id).toBe(s.type);
  });

  it("scores and asks with the software checklist", () => {
    const r = reviewRules(TRAFFIC);
    expect(r.projectType).toBe("software");
    expect(r.items.find((i) => i.field === "scope")).toMatchObject({ label: "confirmed" });
    expect(r.checklist.map((c) => c.title)).toContain("Acceptance criteria");
    const pages = r.questions.find((q) => q.field === "pages");
    expect(pages?.question).toContain("screens or modules");
    expect(r.questions.map((q) => q.question).join(" ")).not.toMatch(/Home, About/);
  });

  it("lets the caller override the detected type", () => {
    expect(reviewRules(TRAFFIC, "website").projectType).toBe("website");
  });

  it("quotes the client back in rules mode again", () => {
    const vague = samples.samples.find((s) => s.id === "sample_vague")!.text;
    const deadline = reviewRules(vague).items.find((i) => i.field === "deadline");
    expect(deadline?.question).toMatch(/^You mentioned "quickly"\. /);
  });

  it("tells the AI which kind of project it is reading", () => {
    const sw = buildPrompt(TRAFFIC, ["pages", "hosting"], "software");
    expect(sw.system).toContain("a software product");
    expect(sw.user).toContain("Screens and modules");
    const web = buildPrompt("Need a website", ["pages"]);
    expect(web.system).toContain("request for a website");
    expect(web.system).not.toContain("screens and modules");
  });

  it("reads saved reviews from before project types as website reviews", () => {
    const old: Partial<ReturnType<typeof reviewRules>> = reviewRules("Need a website for my bakery by 20 May.");
    delete old.projectType;
    expect(ReviewResponse.parse(old).projectType).toBe("website");
  });
});
