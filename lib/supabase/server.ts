// Server only. Stores briefs shared with a client through a link, in Supabase.
// Without Supabase keys it keeps them in memory, but only outside production:
// on Vercel each instance has its own memory, so a link would break on the next request.
import { createClient } from "@supabase/supabase-js";
import type { Field, ReviewResponse } from "@/lib/schema";

export const LINK_DAYS = 14;

export interface ClientAnswer {
  field: Field;
  question: string;
  answer: string;
  at: string;
}

export interface SharedBrief {
  id: string;
  createdAt: string;
  expiresAt: string;
  approvedAt: string | null;
  /** The builder's original request, with emails and phone numbers redacted. */
  sourceText: string;
  review: ReviewResponse;
  answers: ClientAnswer[];
  /** Goes up by one on every saved change, so two changes sent at once can't overwrite each other. */
  version: number;
}

export type BriefUpdate = Pick<SharedBrief, "review" | "answers" | "approvedAt">;

interface Row {
  id: string;
  created_at: string;
  expires_at: string;
  approved_at: string | null;
  redacted_input: string;
  brief_json: ReviewResponse;
  answers: ClientAnswer[] | null;
  version: number;
}

const COLUMNS = "id, created_at, expires_at, approved_at, redacted_input, brief_json, answers, version";

function supabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

// Kept on globalThis so links survive the dev server reloading this module.
// shortcut: in-memory links vanish when the dev server restarts; fine for local runs and e2e tests.
const g = globalThis as { __briefStore?: Map<string, SharedBrief> };
const memory = () => (g.__briefStore ??= new Map());

/** False in production without Supabase keys: client links are switched off there. */
export function linksAvailable(): boolean {
  return supabase() !== null || process.env.NODE_ENV !== "production";
}

const fromRow = (r: Row): SharedBrief => ({
  id: r.id,
  createdAt: r.created_at,
  expiresAt: r.expires_at,
  approvedAt: r.approved_at,
  sourceText: r.redacted_input,
  review: r.brief_json,
  answers: r.answers ?? [],
  version: r.version ?? 0,
});

const expired = (b: SharedBrief, now: number) => Date.parse(b.expiresAt) <= now;

// Errors from Supabase are thrown with their code only, never the stored text; routes turn them into a 500.
function fail(op: string, code?: string): never {
  throw new Error(`Supabase ${op} failed: ${code ?? "unknown_error"}`);
}

export async function createBrief(
  input: { sourceText: string; review: ReviewResponse },
  now = Date.now(),
): Promise<SharedBrief> {
  const brief: SharedBrief = {
    id: crypto.randomUUID(),
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + LINK_DAYS * 86_400_000).toISOString(),
    approvedAt: null,
    sourceText: input.sourceText,
    review: input.review,
    answers: [],
    version: 0,
  };
  // Expired links are deleted, not only hidden, so nothing is kept past the 14 days the builder agreed to.
  // shortcut: this runs when a link is created; add a scheduled job if links are created rarely.
  const db = supabase();
  if (!db) {
    for (const [id, b] of memory()) if (expired(b, now)) memory().delete(id);
    memory().set(brief.id, brief);
    return brief;
  }
  const purge = await db.from("briefs").delete().lt("expires_at", brief.createdAt);
  if (purge.error) fail("purge", purge.error.code);
  const { error } = await db.from("briefs").insert({
    id: brief.id,
    created_at: brief.createdAt,
    expires_at: brief.expiresAt,
    redacted_input: brief.sourceText,
    clarity_score: brief.review.clarityScore,
    mode_used: brief.review.modeUsed,
    brief_json: brief.review,
    answers: [],
  });
  if (error) fail("insert", error.code);
  return brief;
}

/** Null when the brief does not exist, was deleted, or its link has expired. */
export async function getBrief(id: string, now = Date.now()): Promise<SharedBrief | null> {
  const db = supabase();
  let brief: SharedBrief | null;
  if (!db) {
    brief = memory().get(id) ?? null;
  } else {
    const { data, error } = await db.from("briefs").select(COLUMNS).eq("id", id).maybeSingle();
    if (error) fail("select", error.code);
    brief = data ? fromRow(data as Row) : null;
  }
  return brief && !expired(brief, now) ? brief : null;
}

/**
 * Saves the change only if the brief is still at `version` (the one it was read at), and returns false if someone
 * else saved first. Without `version` it saves regardless.
 */
export async function updateBrief(id: string, update: BriefUpdate, version?: number): Promise<boolean> {
  const db = supabase();
  if (!db) {
    const brief = memory().get(id);
    if (!brief || (version !== undefined && brief.version !== version)) return false;
    memory().set(id, { ...brief, ...update, version: brief.version + 1 });
    return true;
  }
  let query = db
    .from("briefs")
    .update({
      brief_json: update.review,
      clarity_score: update.review.clarityScore,
      answers: update.answers,
      approved_at: update.approvedAt,
      ...(version !== undefined && { version: version + 1 }),
    })
    .eq("id", id);
  if (version !== undefined) query = query.eq("version", version);
  const { data, error } = await query.select("id");
  if (error) fail("update", error.code);
  return (data?.length ?? 0) > 0;
}

/** Removes the brief and every answer for good. */
export async function deleteBrief(id: string): Promise<void> {
  const db = supabase();
  if (!db) {
    memory().delete(id);
    return;
  }
  const { error } = await db.from("briefs").delete().eq("id", id);
  if (error) fail("delete", error.code);
}
