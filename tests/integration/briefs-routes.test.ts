// The client-link journey against the in-memory store (no Supabase keys in tests).
import { beforeEach, describe, expect, it } from "vitest";
import { POST as createPost } from "@/app/api/briefs/route";
import { DELETE as briefDelete, GET as briefGet } from "@/app/api/briefs/[id]/route";
import { POST as answersPost } from "@/app/api/briefs/[id]/answers/route";
import { POST as approvePost } from "@/app/api/briefs/[id]/approve/route";
import { reviewRules } from "@/lib/review";
import type { PublicBrief } from "@/lib/briefLink";

const TEXT = "Hi, we need you to build a website that looks modern, and we need it quickly. Call me on 98450 12345.";
let ip = 0;

function req(path: string, method: string, body?: unknown) {
  // A fresh IP per request keeps the rate limit out of the way.
  return new Request(`http://localhost${path}`, {
    method,
    headers: { "content-type": "application/json", "x-forwarded-for": `198.51.100.${++ip % 250}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

async function createLink() {
  const res = await createPost(req("/api/briefs", "POST", { text: TEXT, review: reviewRules(TEXT, "website"), consent: true }));
  expect(res.status).toBe(201);
  return (await res.json()) as { id: string; path: string; expiresAt: string };
}

describe("client link routes", () => {
  beforeEach(() => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  it("needs consent to create a link", async () => {
    const res = await createPost(req("/api/briefs", "POST", { text: TEXT, review: reviewRules(TEXT, "website") }));
    expect(res.status).toBe(400);
    expect((await res.json()).message).toMatch(/Tick the box/);
  });

  it("goes from a vague request to an approved brief, with every answer dated", async () => {
    const { id, path } = await createLink();
    expect(path).toBe(`/b/${id}`);

    const view = (await (await briefGet(req(path, "GET"), ctx(id))).json()) as PublicBrief & Record<string, unknown>;
    expect(view.questions.length).toBeGreaterThan(3);
    expect(view.canApprove).toBe(false);
    // The builder's notes and the original request stay private.
    expect(JSON.stringify(view)).not.toContain("98450");
    expect(view).not.toHaveProperty("review");

    expect((await approvePost(req(`${path}/approve`, "POST"), ctx(id))).status).toBe(409);

    const words: Record<string, string> = { budget: "15k", deadline: "by 20 May", design_refs: "something modern", pages: "5 pages" };
    const answers = view.questions.map((q) => ({ field: q.field, answer: words[q.field] ?? `Answer about ${q.title}` }));
    const res = await answersPost(req(`${path}/answers`, "POST", { answers }), ctx(id));
    expect(res.status).toBe(200);
    const after = (await res.json()) as PublicBrief;

    expect(after.answers).toHaveLength(answers.length);
    expect(after.answers.every((a) => !Number.isNaN(Date.parse(a.at)))).toBe(true);
    expect(after.confirmed).toContainEqual(expect.objectContaining({ field: "budget", quote: "15k" }));
    expect(after.confirmed).toContainEqual(expect.objectContaining({ field: "deadline", quote: "by 20 May" }));
    // A vague answer comes back as a follow-up question, already answered once.
    expect(after.questions).toContainEqual(expect.objectContaining({ field: "design_refs", answered: true }));
    // At most 8 questions show at once, so the remaining fields come up as a second round.
    const second = after.questions.filter((q) => !q.answered).map((q) => ({ field: q.field, answer: `Answer about ${q.title}` }));
    expect(after.canApprove).toBe(second.length === 0);
    if (second.length) {
      const res2 = await answersPost(req(`${path}/answers`, "POST", { answers: second }), ctx(id));
      expect(((await res2.json()) as PublicBrief).canApprove).toBe(true);
    }

    const approved = (await (await approvePost(req(`${path}/approve`, "POST"), ctx(id))).json()) as PublicBrief;
    expect(approved.approvedAt).not.toBeNull();
    expect((await answersPost(req(`${path}/answers`, "POST", { answers }), ctx(id))).status).toBe(409);
  });

  it("keeps both answers when two arrive at the same moment", async () => {
    const { id, path } = await createLink();
    const [a, b] = await Promise.all([
      answersPost(req(`${path}/answers`, "POST", { answers: [{ field: "budget", answer: "15000 rupees" }] }), ctx(id)),
      answersPost(req(`${path}/answers`, "POST", { answers: [{ field: "pages", answer: "Home, Services and Contact" }] }), ctx(id)),
    ]);
    expect([a.status, b.status]).toEqual([200, 200]);
    const view = (await (await briefGet(req(path, "GET"), ctx(id))).json()) as PublicBrief;
    expect(view.answers.map((x) => x.field).sort()).toEqual(["budget", "pages"]);
  });

  it("rejects long answers and redacts phone numbers in stored answers", async () => {
    const { id, path } = await createLink();
    const long = await answersPost(req(`${path}/answers`, "POST", { answers: [{ field: "budget", answer: "x".repeat(501) }] }), ctx(id));
    expect(long.status).toBe(400);

    const res = await answersPost(req(`${path}/answers`, "POST", { answers: [{ field: "budget", answer: "15k, call 98450 12345" }] }), ctx(id));
    const view = (await res.json()) as PublicBrief;
    expect(JSON.stringify(view.answers)).not.toContain("98450");
  });

  it("redacts emails inside the review's quotes before storing it", async () => {
    const text = "Need a website for my bakery. Send the design to owner@bakery.in by 20 May.";
    const review = reviewRules(text, "website");
    review.items[0] = { ...review.items[0], label: "confirmed", quote: "Send the design to owner@bakery.in" };
    review.brief.confirmed.push({ field: review.items[0].field, title: "Test", quote: "Send the design to owner@bakery.in" });
    const res = await createPost(req("/api/briefs", "POST", { text, review, consent: true }));
    const { id, path } = await res.json();
    const view = await (await briefGet(req(path, "GET"), ctx(id))).text();
    expect(view).not.toContain("owner@bakery.in");
    expect(view).toContain("[REDACTED_EMAIL]");
  });

  it("keeps 'not sure yet' as Unclear with a follow-up, but 'No' answers the question", async () => {
    const { id, path } = await createLink();
    const res = await answersPost(
      req(`${path}/answers`, "POST", { answers: [{ field: "budget", answer: "Not sure yet" }, { field: "features", answer: "No" }] }),
      ctx(id),
    );
    const view = (await res.json()) as PublicBrief;
    expect(view.questions).toContainEqual(expect.objectContaining({ field: "budget", answered: true }));
    expect(view.confirmed.map((c) => c.field)).not.toContain("budget");
    expect(view.confirmed).toContainEqual(expect.objectContaining({ field: "features", quote: "No" }));
  });

  it("returns 404 after deletion and for made-up ids", async () => {
    const { id, path } = await createLink();
    expect((await briefDelete(req(path, "DELETE"), ctx(id))).status).toBe(204);
    expect((await briefGet(req(path, "GET"), ctx(id))).status).toBe(404);
    expect((await briefGet(req("/api/briefs/nope", "GET"), ctx("nope"))).status).toBe(404);
  });
});
