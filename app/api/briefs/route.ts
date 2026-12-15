import { z } from "zod";
import { fail, internal, readJson } from "@/lib/briefRoutes";
import { rateLimitedResponse } from "@/lib/rateLimit";
import { redactPII } from "@/lib/redact";
import { ReviewResponse } from "@/lib/schema";
import { limitRequest } from "@/lib/sharedRateLimit";
import { createBrief, linksAvailable } from "@/lib/supabase/server";

// A 5,000-character request plus its review stays well under this.
const MAX_BODY_BYTES = 128 * 1024;

const CreateRequest = z.object({
  text: z.string().trim().min(10).max(5000),
  review: ReviewResponse,
  // The builder ticks a box saying the client's text may be stored for the link's lifetime.
  consent: z.literal(true),
});

/** Creates a client link for a reviewed request. */
export async function POST(request: Request) {
  try {
    if (!linksAvailable()) return fail(503, "links_off", "Client links are not set up on this server yet.");
    const body = await readJson(request, MAX_BODY_BYTES);
    if (body instanceof Response) return body;
    const parsed = CreateRequest.safeParse(body);
    if (!parsed.success) {
      const noConsent = (body as { consent?: unknown } | undefined)?.consent !== true;
      return fail(400, "invalid_input", noConsent ? "Tick the box to agree to storing the brief first." : "Review the request again, then create the link.");
    }

    const retryAfter = await limitRequest(request);
    if (retryAfter !== null) return rateLimitedResponse(retryAfter);

    // The review's quotes were built in the browser from the unredacted text, so redact it here too before storing.
    const review = ReviewResponse.parse(JSON.parse(redactPII(JSON.stringify(parsed.data.review)).redactedText));
    const brief = await createBrief({ sourceText: redactPII(parsed.data.text).redactedText, review });
    return Response.json({ id: brief.id, path: `/b/${brief.id}`, expiresAt: brief.expiresAt }, { status: 201 });
  } catch (err) {
    return internal("POST /api/briefs", err);
  }
}
