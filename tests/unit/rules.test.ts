import { describe, expect, it } from "vitest";
import { extractRules } from "../../lib/rules/extractor";
import { reviewRules } from "../../lib/review";
import { Item } from "../../lib/schema";

describe("lib/rules/extractor.ts", () => {
  it("confirms content_owner only when a content object is named", () => {
    const confirmed = extractRules("I will send all text and photos.");
    expect(confirmed.find((i) => i.field === "content_owner")?.label).toBe("confirmed");

    const invoice = extractRules("I will send the invoice.");
    expect(invoice.find((i) => i.field === "content_owner")).toBeUndefined();
  });

  it("does not treat content-delivery dates as launch deadlines", () => {
    const contentDate = extractRules("I will send all text and photos by 20 May.");
    expect(contentDate.find((i) => i.field === "deadline")).toBeUndefined();

    const deliveryDate = extractRules("Need it before 5 January because of the new year sale.");
    expect(deliveryDate.find((i) => i.field === "deadline")?.label).toBe("confirmed");

    const launchDate = extractRules("The site must be live by 31 January.");
    expect(launchDate.find((i) => i.field === "deadline")?.label).toBe("confirmed");
  });

  it("parses valid budget amounts and ranges without backtracking on long numbers", () => {
    const range = extractRules("Budget is 40,000 to 50,000 INR.");
    expect(range.find((i) => i.field === "budget")?.label).toBe("confirmed");

    const inr = extractRules("Budget around 15000 rupees.");
    expect(inr.find((i) => i.field === "budget")?.label).toBe("confirmed");

    const longDigits = extractRules("Reference number 123456789012345678901234567890 without currency.");
    expect(longDigits.find((i) => i.field === "budget")).toBeUndefined();
  });

  it("marks undecided hosting as unclear and concrete hosting as confirmed", () => {
    const undecided = reviewRules(
      "We need a 3-page website (Home, About, Contact) with a contact form. We will send all text and photos, using our existing logo. Budget is 30,000 INR and launch date 30 June. Two revision rounds included. Done means all pages are live. Hosting is not decided yet.",
    );
    const hostingItem = undecided.items.find((i) => i.field === "hosting");
    expect(hostingItem?.label).toBe("unclear");
    expect(hostingItem?.question).toBeTruthy();
    expect(undecided.questions.some((q) => q.field === "hosting")).toBe(true);

    const concrete = extractRules("We already own the domain and have hosting with GoDaddy.");
    expect(concrete.find((i) => i.field === "hosting")?.label).toBe("confirmed");
  });

  it("confirms counted revisions and marks bare revision mentions as unclear", () => {
    const counted = extractRules("Two revision rounds included.");
    expect(counted.find((i) => i.field === "revisions")?.label).toBe("confirmed");

    const bare = reviewRules(
      "We need a 3-page website (Home, About, Contact) with a contact form. We will send all text and photos, using our existing logo. We already own the domain and hosting with GoDaddy. Budget is 30,000 INR and launch date 30 June. Done means all pages are live. Revisions included.",
    );
    const revItem = bare.items.find((i) => i.field === "revisions");
    expect(revItem?.label).toBe("unclear");
    expect(revItem?.question).toBeTruthy();
    expect(bare.questions.some((q) => q.field === "revisions")).toBe(true);
  });
  it("marks hedged features, details-later and flexible budgets as unclear", () => {
    const label = (text: string, field: string) => extractRules(text).find((i) => i.field === field)?.label;
    expect(label("Clients should be able to book sessions and maybe pay online.", "features")).toBe("unclear");
    expect(label("Clients should be able to book sessions.", "features")).toBe("confirmed");
    expect(label("We will pay 50% advance.", "features")).toBeUndefined();
    expect(label("We will share details later.", "content_owner")).toBe("unclear");
    expect(label("We will share the photos and text.", "content_owner")).toBe("confirmed");
    expect(label("Budget is flexible but not too much.", "budget")).toBe("unclear");
    expect(label("Budget is flexible, around Rs 20,000.", "budget")).toBe("confirmed");
  });

  it("scores the fitness sample lower once hedges are unclear", () => {
    const r = reviewRules("Hello, we are starting a fitness coaching business and want a professional website like the big gyms have. It should look premium and work well on mobile. Clients should be able to book sessions and maybe pay online. We will share details later. Need it ASAP, cost should be reasonable.");
    const by = (f: string) => r.items.find((i) => i.field === f)?.label;
    expect([by("features"), by("content_owner"), by("budget")]).toEqual(["unclear", "unclear", "unclear"]);
    expect(r.brief.clarityBand).toBe("Not ready to quote");
  });
});

describe("extractRules output contract", () => {
  it("returns items that match the locked Item schema", () => {
    const items = extractRules("Need a 5 page website with booking, budget maybe flexible, 2 revisions, live by 20 May.");
    expect(items.length).toBeGreaterThan(0);
    for (const it of items) expect(Item.safeParse(it).success).toBe(true);
  });

  it("reads informal English and quotes the client exactly", () => {
    const text = "bro need site for my shop, 4-5 pages";
    const r = reviewRules(text);
    const scope = r.items.find((i) => i.field === "scope");
    const pages = r.items.find((i) => i.field === "pages");
    expect(scope?.label).toBe("confirmed");
    expect(pages?.quote).toBe("4-5 pages");
    // Team decision (Dec 12): a page-count range is enough to quote, so it counts as Confirmed.
    expect(pages?.label).toBe("confirmed");
    for (const it of r.items) if (it.quote) expect(text.includes(it.quote)).toBe(true);
  });
});
