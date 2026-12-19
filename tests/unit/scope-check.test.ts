import { describe, expect, it } from "vitest";
import { changeRequest, checkScope, features, values } from "@/lib/scopeCheck";

const BRIEF = [
  { field: "scope" as const, quote: "build a website" },
  { field: "pages" as const, quote: "5 pages" },
  { field: "features" as const, quote: "Online booking form" },
  { field: "deadline" as const, quote: "Ready by 20 May" },
  { field: "budget" as const, quote: "Budget Rs 25,000" },
  { field: "hosting" as const, quote: "We already have hosting on Hostinger" },
];
const check = (msg: string) => checkScope(BRIEF, msg, "website").map((f) => `${f.field}:${f.kind}`);

describe("values", () => {
  it("reads amounts, word numbers, ordinals and months", () => {
    expect([...values("Rs 25,000")]).toEqual(["25000"]);
    expect([...values("25k")]).toEqual(["25000"]);
    expect([...values("two rounds")]).toEqual(["2"]);
    expect([...values("by 20th May")].sort()).toEqual(["20", "m5"]);
    expect([...values("September 3")].sort()).toEqual(["3", "m9"]);
  });
});

describe("features", () => {
  it("treats word forms as one feature", () => {
    expect([...features("Booking forms and payments, log in")].sort()).toEqual(["book", "form", "login", "payment"]);
  });
});

describe("checkScope", () => {
  it("finds nothing in thanks, approval or a restated value", () => {
    expect(check("Thanks, the website looks great!")).toEqual([]);
    expect(check("The budget is still 25k, right?")).toEqual([]);
    expect(check("Budget unchanged, no change in budget.")).toEqual([]);
  });

  it("tags a moved date or a longer timeline as a deadline change, against the agreed date", () => {
    expect(check("And move the deadline to 30 January.")).toEqual(["deadline:changed"]);
    expect(check("Can we push it to 10 June?")).toEqual(["deadline:changed"]);
    expect(check("Deadline 2 hafte aage kar do")).toEqual(["deadline:changed"]);
    expect(check("Can we move it to 20 May?")).toEqual([]);
    const [flag] = checkScope(BRIEF, "Please shift the launch to 30 January.", "website");
    expect(flag).toMatchObject({ field: "deadline", title: "Deadline", agreed: "Ready by 20 May", quote: "Please shift the launch to 30 January." });
  });

  it("flags a new feature, and an agreed feature asked for again with more", () => {
    expect(check("Can you add UPI payments?")).toEqual(["features:new"]);
    expect(check("Booking form bhi chahiye for events")).toEqual(["features:new"]);
    expect(check("The booking form works well")).toEqual([]);
  });

  it("flags a changed value", () => {
    expect(check("Please make it ready by 30 May")).toEqual(["deadline:changed"]);
    expect(check("Make it 7 pages.")).toEqual(["pages:changed"]);
  });

  it("flags a value field mentioned without its value, unless it says no change", () => {
    const brief = [{ field: "revisions" as const, quote: "Two rounds of revisions" }];
    expect(checkScope(brief, "Can we have unlimited revisions?", "website").map((f) => f.kind)).toEqual(["changed"]);
    expect(checkScope(brief, "Revisions: no change.", "website")).toEqual([]);
  });

  it("flags a field the brief never confirmed as New, with the agreed text when there is one", () => {
    const [f] = checkScope(BRIEF, "We will send the photos and text.", "website");
    expect(f).toMatchObject({ field: "content_owner", kind: "new", agreed: null, quote: "We will send the photos and text" });
    expect(checkScope(BRIEF, "Ready by 30 May", "website")[0].agreed).toBe("Ready by 20 May");
  });

  it("compares other fields by their words", () => {
    expect(check("Hosting on Hostinger.")).toEqual([]);
    expect(check("Let's use hosting on Netlify.")).toEqual(["hosting:changed"]);
  });

  it("flags other sentences that ask to add or change something", () => {
    expect(check("Also add a blog.")).toEqual(["other:new"]);
    expect(check("Can we push it a little?")).toEqual(["other:changed"]);
    expect(check("Colours: no change please.")).toEqual([]);
    expect(check("We need a contact page too.")).toEqual(["other:new"]);
    // Chit-chat with "also" or "bhi" asks for nothing.
    expect(check("Thanks, I'll also send the logo tomorrow.")).toEqual([]);
    expect(check("Photos bhi bhej diye.")).toEqual([]);
    expect(check("Also, great work on the brief!")).toEqual([]);
    const [f] = checkScope(BRIEF, "Also add a blog.", "website");
    expect(f).toMatchObject({ title: "Other request", quote: "Also add a blog.", agreed: null });
  });

  it("quotes only the client's words", () => {
    const msg = "Thanks! Also add a chat widget. And can we move the launch to 1 June?";
    for (const f of checkScope(BRIEF, msg, "website")) expect(msg).toContain(f.quote);
  });
});

describe("changeRequest", () => {
  const flags = checkScope(BRIEF, "Can you add UPI payments? Please make it ready by 30 May.", "website");

  it("lists each request in the client's words, with what was agreed for a change", () => {
    const friendly = changeRequest(flags, "friendly");
    expect(friendly).toContain('1. New: "Can you add UPI payments"');
    expect(friendly).toContain('2. Change: "ready by 30 May" (we agreed: "Ready by 20 May")');
    expect(friendly).toMatch(/updated quote and timeline/);
    expect(friendly.endsWith("Thanks!")).toBe(true);
  });

  it("has a formal wording", () => {
    const formal = changeRequest(flags, "formal");
    expect(formal).toMatch(/^Thank you for your message\. The following requests are outside the scope/);
    expect(formal.endsWith("Kind regards")).toBe(true);
  });

  it("has a short WhatsApp wording that still quotes the client", () => {
    const short = changeRequest(flags, "whatsapp");
    expect(short).toMatch(/^Hi! Got your message\./);
    expect(short).toContain('"Can you add UPI payments"');
    expect(short.length).toBeLessThan(changeRequest(flags, "friendly").length);
  });
});
