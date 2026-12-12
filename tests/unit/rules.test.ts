import { describe, expect, it } from "vitest";
import { extractRules } from "../../lib/rules";
import { reviewRules } from "../../lib/review";

describe("lib/rules.ts", () => {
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
});
