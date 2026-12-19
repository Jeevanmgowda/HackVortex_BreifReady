import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const result = vi.fn(() => ({ error: null }) as unknown);
// One chainable mock for every query: insert/update/delete/select, eq, maybeSingle.
const query: Record<string, unknown> = {};
for (const m of ["insert", "update", "delete", "select", "eq", "lt"]) query[m] = vi.fn(() => query);
query.maybeSingle = vi.fn(() => result());
query.then = (resolve: (v: unknown) => void) => resolve(result());
const mockFrom = vi.fn(() => query);

vi.mock("@supabase/supabase-js", () => ({ createClient: vi.fn(() => ({ from: mockFrom })) }));

import { createBrief, deleteBrief, getBrief, linksAvailable, updateBrief } from "@/lib/supabase/server";
import { reviewRules } from "@/lib/review";

const review = reviewRules("Need a website for my bakery by 20 May.", "website");
const env = { ...process.env };

describe("lib/supabase/server.ts", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => {
    process.env = { ...env };
    vi.unstubAllEnvs();
  });

  it("keeps briefs in memory without Supabase keys, and hides expired ones", async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    const now = Date.parse("2026-12-01T00:00:00Z");

    const b = await createBrief({ sourceText: "text", review }, now);
    expect(b.expiresAt).toBe("2026-12-15T00:00:00.000Z");
    expect((await getBrief(b.id, now))?.sourceText).toBe("text");

    await updateBrief(b.id, { review, answers: [], approvedAt: "2026-12-02T00:00:00.000Z" });
    expect((await getBrief(b.id, now))?.approvedAt).toBe("2026-12-02T00:00:00.000Z");

    expect(await getBrief(b.id, Date.parse("2026-12-15T00:00:00Z"))).toBeNull();
    // Creating another link after the expiry removes the old one from memory for good.
    await createBrief({ sourceText: "new", review }, Date.parse("2026-12-16T00:00:00Z"));
    expect(await getBrief(b.id, now)).toBeNull();
    const c = await createBrief({ sourceText: "text", review }, now);
    await deleteBrief(c.id);
    expect(await getBrief(c.id, now)).toBeNull();
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("switches links off in production without keys", () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    vi.stubEnv("NODE_ENV", "production");
    expect(linksAvailable()).toBe(false);
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://proj.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key";
    expect(linksAvailable()).toBe(true);
  });

  it("reads and writes rows in Supabase when keys are set", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://proj.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key";

    const b = await createBrief({ sourceText: "text", review });
    // Expired links are deleted before a new one is stored.
    expect(query.lt).toHaveBeenCalledWith("expires_at", b.createdAt);
    expect(query.insert).toHaveBeenCalledWith(expect.objectContaining({ id: b.id, redacted_input: "text", answers: [] }));

    result.mockReturnValueOnce({
      data: { id: b.id, created_at: b.createdAt, expires_at: b.expiresAt, approved_at: null, redacted_input: "text", brief_json: review, answers: null },
      error: null,
    });
    const got = await getBrief(b.id);
    expect(got).toMatchObject({ id: b.id, sourceText: "text", answers: [], approvedAt: null });

    result.mockReturnValueOnce({ data: null, error: null });
    expect(await getBrief(b.id)).toBeNull();

    // A versioned update only matches the version it read, and says whether it saved.
    result.mockReturnValueOnce({ data: [{ id: b.id }], error: null });
    expect(await updateBrief(b.id, { review, answers: [], approvedAt: null }, 3)).toBe(true);
    expect(query.update).toHaveBeenLastCalledWith(expect.objectContaining({ version: 4 }));
    expect(query.eq).toHaveBeenLastCalledWith("version", 3);
    result.mockReturnValueOnce({ data: [], error: null });
    expect(await updateBrief(b.id, { review, answers: [], approvedAt: null }, 3)).toBe(false);
  });

  it("refuses a change made from an old copy of the brief", async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    const b = await createBrief({ sourceText: "text", review });
    expect(await updateBrief(b.id, { review, answers: [], approvedAt: null }, 0)).toBe(true);
    expect(await updateBrief(b.id, { review, answers: [], approvedAt: null }, 0)).toBe(false);
    expect((await getBrief(b.id))?.version).toBe(1);
  });

  it("throws with the error code only when Supabase fails", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://proj.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key";
    result.mockReturnValueOnce({ data: null, error: { code: "57014", message: "secret detail" } });
    await expect(getBrief("33333333-3333-3333-3333-333333333333")).rejects.toThrow("Supabase select failed: 57014");
    result.mockReturnValueOnce({ error: { code: "42501" } });
    await expect(deleteBrief("33333333-3333-3333-3333-333333333333")).rejects.toThrow("delete failed: 42501");
  });
});
