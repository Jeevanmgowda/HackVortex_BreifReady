import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockSingle = vi.fn();
const mockSelect = vi.fn(() => ({ single: mockSingle }));
const mockInsert = vi.fn(() => ({ select: mockSelect }));
const mockEq = vi.fn(() => ({ single: mockSingle }));
const mockFromSelect = vi.fn(() => ({ eq: mockEq }));
const mockFrom = vi.fn(() => ({
  insert: mockInsert,
  select: mockFromSelect,
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(() => ({
    from: mockFrom,
  })),
}));

import { getBriefById, saveBriefReview } from "@/lib/supabase/server";

describe("lib/supabase/server.ts", () => {
  const savedUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const savedKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    if (savedUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = savedUrl;
    if (savedKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = savedKey;
  });

  it("returns null gracefully when Supabase env vars are missing", async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    const saved = await saveBriefReview({
      redactedInput: "Build a website",
      clarityScore: 10,
      modeUsed: "rules",
      briefJson: { ok: true },
    });
    const fetched = await getBriefById("11111111-1111-1111-1111-111111111111");

    expect(saved).toBeNull();
    expect(fetched).toBeNull();
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("saves and fetches a brief during normal operation", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://proj.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key";

    const uuid = "22222222-2222-2222-2222-222222222222";
    mockSingle.mockResolvedValueOnce({ data: { id: uuid }, error: null });

    const saved = await saveBriefReview({
      redactedInput: "Build a website",
      clarityScore: 10,
      modeUsed: "rules",
      briefJson: { clarityScore: 10 },
    });
    expect(saved).toEqual({ id: uuid });

    mockSingle.mockResolvedValueOnce({
      data: {
        id: uuid,
        created_at: "2026-12-12T00:00:00Z",
        redacted_input: "Build a website",
        clarity_score: 10,
        mode_used: "rules",
        brief_json: { clarityScore: 10 },
      },
      error: null,
    });

    const fetched = await getBriefById(uuid);
    expect(fetched?.id).toBe(uuid);
    expect(fetched?.clarity_score).toBe(10);
  });

  it("fails open and returns null when Supabase errors or throws", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://proj.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key";

    mockSingle.mockRejectedValueOnce(new Error("network timeout"));
    const saved = await saveBriefReview({
      redactedInput: "Build a website",
      clarityScore: 10,
      modeUsed: "rules",
      briefJson: {},
    });
    expect(saved).toBeNull();

    mockSingle.mockResolvedValueOnce({
      data: null,
      error: { code: "500", message: "db unavailable" },
    });
    const fetched = await getBriefById("33333333-3333-3333-3333-333333333333");
    expect(fetched).toBeNull();
  });
});
