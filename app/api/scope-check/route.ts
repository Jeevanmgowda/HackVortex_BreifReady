import { z } from "zod";
import { fail, internal, openBrief, readJson } from "@/lib/briefRoutes";
import { rateLimitedResponse } from "@/lib/rateLimit";
import { BriefConfirmedEntry, ProjectType } from "@/lib/schema";
import { checkScope } from "@/lib/scopeCheck";
import { limitRequest } from "@/lib/sharedRateLimit";

const MAX_BODY_BYTES = 64 * 1024;
const Message = z.string().trim().min(1).max(5000);

// Either a client link the client approved, or the brief itself (approved outside BriefReady, e.g. on WhatsApp).
const ScopeRequest = z.union([
  z.object({ briefId: z.string(), message: Message }),
  z.object({
    brief: z.object({ projectType: ProjectType, confirmed: z.array(BriefConfirmedEntry.pick({ field: true, quote: true })).max(20) }),
    message: Message,
  }),
]);

/** Checks a client's new message against their approved brief. Nothing is stored. */
export async function POST(request: Request) {
  try {
    const body = await readJson(request, MAX_BODY_BYTES);
    if (body instanceof Response) return body;
    const parsed = ScopeRequest.safeParse(body);
    if (!parsed.success) return fail(400, "invalid_input", "Paste the client's new message (up to 5,000 characters), then check it.");

    let confirmed: { field: BriefConfirmedEntry["field"]; quote: string }[];
    let type: ProjectType;
    if ("briefId" in parsed.data) {
      const brief = await openBrief(request, parsed.data.briefId);
      if (brief instanceof Response) return brief;
      if (!brief.approvedAt) return fail(409, "not_approved", "The client hasn't approved the brief yet, so there is nothing to compare with.");
      confirmed = brief.review.brief.confirmed;
      type = brief.review.projectType;
    } else {
      const retryAfter = await limitRequest(request);
      if (retryAfter !== null) return rateLimitedResponse(retryAfter);
      ({ confirmed, projectType: type } = parsed.data.brief);
    }

    return Response.json({ flags: checkScope(confirmed, parsed.data.message, type) }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return internal("POST /api/scope-check", err);
  }
}
