// POST /api/scope-check against the in-memory brief store (no Supabase keys in tests).
import { beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/scope-check/route";
import { reviewRules } from "@/lib/review";
import type { ScopeFlag } from "@/lib/scopeCheck";
import { createBrief, updateBrief } from "@/lib/supabase/server";

const TEXT = "We need you to build a website for our bakery. 5 pages. Online booking form. Ready by 20 May. Budget Rs 25,000.";
let ip = 0;

const post = (body: unknown) =>
  POST(
    new Request("http://localhost/api/scope-check", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": `203.0.113.${++ip % 250}` },
      body: JSON.stringify(body),
    }),
  );

async function brief(approved: boolean) {
  const review = reviewRules(TEXT, "website");
  const b = await createBrief({ sourceText: TEXT, review });
  if (approved) await updateBrief(b.id, { review, answers: [], approvedAt: new Date().toISOString() });
  return b.id;
}

describe("POST /api/scope-check", () => {
  beforeEach(() => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  it("flags New and Changed requests against the approved brief, quoting the client", async () => {
    const briefId = await brief(true);
    const message = "Thanks! Can you also add UPI payments? And please make it ready by 30 May.";
    const res = await post({ briefId, message });
    expect(res.status).toBe(200);
    const { flags } = (await res.json()) as { flags: ScopeFlag[] };
    expect(flags.map((f) => `${f.field}:${f.kind}`)).toEqual(["features:new", "deadline:changed"]);
    expect(flags.find((f) => f.field === "deadline")?.agreed).toBe("Ready by 20 May");
    for (const f of flags) expect(message).toContain(f.quote);
  });

  it("finds no new requests in a thank-you", async () => {
    const res = await post({ briefId: await brief(true), message: "thanks" });
    expect(((await res.json()) as { flags: ScopeFlag[] }).flags).toEqual([]);
  });

  it("also takes the brief itself, for a client who approved outside BriefReady", async () => {
    const brief = { projectType: "website", confirmed: [{ field: "budget", quote: "Budget Rs 25,000" }] };
    const res = await post({ brief, message: "Can we do it for Rs 20,000 instead?" });
    expect(res.status).toBe(200);
    const { flags } = (await res.json()) as { flags: ScopeFlag[] };
    expect(flags.map((f) => `${f.field}:${f.kind}`)).toEqual(["budget:changed"]);
    expect((await post({ brief: { projectType: "website", confirmed: [{ field: "nope", quote: "x" }] }, message: "hi" })).status).toBe(400);
  });

  it("needs an approved brief, a message and a live link", async () => {
    expect((await post({ briefId: await brief(false), message: "Also add a blog" })).status).toBe(409);
    expect((await post({ briefId: await brief(true), message: "   " })).status).toBe(400);
    expect((await post({ briefId: await brief(true), message: "x".repeat(5001) })).status).toBe(400);
    expect((await post({ briefId: "not-a-uuid", message: "Also add a blog" })).status).toBe(404);
    expect((await post({ briefId: crypto.randomUUID(), message: "Also add a blog" })).status).toBe(404);
  });
});
