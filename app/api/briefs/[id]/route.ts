import { publicView } from "@/lib/briefLink";
import { internal, openBrief } from "@/lib/briefRoutes";
import { deleteBrief } from "@/lib/supabase/server";

/** The client's view of a brief: open questions, answers so far and approval. 404 once expired or deleted. */
export async function GET(request: Request, ctx: RouteContext<"/api/briefs/[id]">) {
  try {
    // Not rate limited: the builder's status check and the client page both read it often.
    const brief = await openBrief(request, (await ctx.params).id, false);
    if (brief instanceof Response) return brief;
    return Response.json(publicView(brief), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return internal("GET /api/briefs/[id]", err);
  }
}

/** Either side can delete the brief: it and every answer are removed for good. */
export async function DELETE(request: Request, ctx: RouteContext<"/api/briefs/[id]">) {
  try {
    const brief = await openBrief(request, (await ctx.params).id);
    if (brief instanceof Response) return brief;
    await deleteBrief(brief.id);
    return new Response(null, { status: 204 });
  } catch (err) {
    return internal("DELETE /api/briefs/[id]", err);
  }
}
