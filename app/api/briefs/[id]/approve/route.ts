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
    await updateBrief(brief.id, update);
    return Response.json(publicView({ ...brief, ...update }));
  } catch (err) {
    return internal("POST /api/briefs/[id]/approve", err);
  }
}
