import { canApprove, publicView } from "@/lib/briefLink";
import { fail, internal, openBrief } from "@/lib/briefRoutes";
import { updateBrief } from "@/lib/supabase/server";

/** The client approves the brief once every question has an answer. The approval is dated and final. */
export async function POST(request: Request, ctx: RouteContext<"/api/briefs/[id]/approve">) {
  try {
    const brief = await openBrief(request, (await ctx.params).id);
    if (brief instanceof Response) return brief;
    if (brief.approvedAt) return Response.json(publicView(brief));
    if (!canApprove(brief)) return fail(409, "unanswered", "Answer every question before approving the brief.");

    const update = { review: brief.review, answers: brief.answers, approvedAt: new Date().toISOString() };
    // Approve only what the client saw: if an answer arrived in between, they check it first.
    if (!(await updateBrief(brief.id, update, brief.version))) {
      return fail(409, "busy", "The brief just changed. Check the answers, then approve again.");
    }
    return Response.json(publicView({ ...brief, ...update, version: brief.version + 1 }));
  } catch (err) {
    return internal("POST /api/briefs/[id]/approve", err);
  }
}
