import { z } from "zod";
import { fail, internal, openBrief, readJson } from "@/lib/briefRoutes";
import { checkScope } from "@/lib/scopeCheck";

const MAX_BODY_BYTES = 32 * 1024;

const ScopeRequest = z.object({
  briefId: z.string(),
  message: z.string().trim().min(1).max(5000),
});

/** Checks a client's new message against their approved brief. Nothing is stored. */
export async function POST(request: Request) {
  try {
    const body = await readJson(request, MAX_BODY_BYTES);
    if (body instanceof Response) return body;
    const parsed = ScopeRequest.safeParse(body);
    if (!parsed.success) return fail(400, "invalid_input", "Paste the client's new message (up to 5,000 characters), then check it.");

    const brief = await openBrief(request, parsed.data.briefId);
    if (brief instanceof Response) return brief;
    if (!brief.approvedAt) return fail(409, "not_approved", "The client hasn't approved the brief yet, so there is nothing to compare with.");

    const flags = checkScope(brief.review.brief.confirmed, parsed.data.message, brief.review.projectType);
    return Response.json({ flags }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return internal("POST /api/scope-check", err);
  }
}
