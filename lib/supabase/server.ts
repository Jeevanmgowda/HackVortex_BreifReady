import { createClient } from "@supabase/supabase-js";

export interface SaveBriefPayload {
  redactedInput: string;
  clarityScore: number;
  modeUsed: "hybrid" | "rules";
  briefJson: unknown;
}

export interface SavedBriefRecord {
  id: string;
  created_at: string;
  redacted_input: string;
  clarity_score: number;
  mode_used: "hybrid" | "rules";
  brief_json: unknown;
}

function getSupabaseServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return null;
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Persists a verified, redacted brief review to Supabase.
 * Fails open: returns null if env vars are missing or if Supabase errors.
 * Never logs raw or redacted client text.
 */
export async function saveBriefReview(
  payload: SaveBriefPayload,
): Promise<{ id: string } | null> {
  const client = getSupabaseServerClient();
  if (!client) {
    return null;
  }

  try {
    const { data, error } = await client
      .from("briefs")
      .insert({
        redacted_input: payload.redactedInput,
        clarity_score: payload.clarityScore,
        mode_used: payload.modeUsed,
        brief_json: payload.briefJson,
      })
      .select("id")
      .single();

    if (error || !data?.id) {
      console.warn("Supabase saveBriefReview failed", {
        code: error?.code ?? "unknown_error",
      });
      return null;
    }

    return { id: String(data.id) };
  } catch (err) {
    console.warn("Supabase saveBriefReview threw", {
      message: err instanceof Error ? err.message : "unknown_error",
    });
    return null;
  }
}

/**
 * Fetches a saved brief review by UUID for shareable links.
 * Returns null if Supabase is unconfigured, the row is missing, or an error occurs.
 */
export async function getBriefById(id: string): Promise<SavedBriefRecord | null> {
  const client = getSupabaseServerClient();
  if (!client) {
    return null;
  }

  try {
    const { data, error } = await client
      .from("briefs")
      .select("id, created_at, redacted_input, clarity_score, mode_used, brief_json")
      .eq("id", id)
      .single();

    if (error || !data) {
      if (error && error.code !== "PGRST116") {
        console.warn("Supabase getBriefById failed", {
          code: error.code ?? "unknown_error",
        });
      }
      return null;
    }

    return data as SavedBriefRecord;
  } catch (err) {
    console.warn("Supabase getBriefById threw", {
      message: err instanceof Error ? err.message : "unknown_error",
    });
    return null;
  }
}
