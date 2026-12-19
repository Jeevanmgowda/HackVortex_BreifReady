// Shared pieces of the /api/briefs routes.
import { rateLimitedResponse, type RateBucket } from "@/lib/rateLimit";
import { limitRequest } from "@/lib/sharedRateLimit";
import { getBrief, linksAvailable, type SharedBrief } from "@/lib/supabase/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const fail = (status: number, error: string, message: string) => Response.json({ error, message }, { status });

export const gone = () =>
  fail(404, "not_found", "This link has expired or was deleted. Ask for a new link if you still need it.");

/** Request text parsed as JSON, or a Response to return: too large, or not JSON (undefined body). */
export async function readJson(request: Request, maxBytes: number): Promise<unknown | Response> {
  const tooLarge = () => fail(413, "invalid_input", "That is too long to send in one go.");
  if (Number(request.headers.get("content-length")) > maxBytes) return tooLarge();
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > maxBytes) return tooLarge();
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

// Reading a link has its own, looser count: the builder's page checks it every 15 s and the client reloads it.
export const READ_LIMIT: RateBucket = { name: "read", limit: 60 };

/** Checks that links are on, rate limits the request, then loads a live brief, or returns the Response to send. */
export async function openBrief(request: Request, id: string, bucket?: RateBucket): Promise<SharedBrief | Response> {
  if (!linksAvailable()) return fail(503, "links_off", "Client links are not set up on this server yet.");
  if (!UUID_RE.test(id)) return gone();
  const retryAfter = await limitRequest(request, undefined, bucket);
  if (retryAfter !== null) return rateLimitedResponse(retryAfter);
  return (await getBrief(id)) ?? gone();
}

/** Logs only the error message, never stored or submitted text. */
export function internal(route: string, err: unknown) {
  console.error(`${route} failed`, { message: err instanceof Error ? err.message : "unknown_error" });
  return fail(500, "internal", "Something went wrong. Try again.");
}
