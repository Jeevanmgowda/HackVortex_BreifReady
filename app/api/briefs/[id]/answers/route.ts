import { z } from "zod";
import { applyAnswers, MAX_ANSWER, publicView } from "@/lib/briefLink";
import { fail, internal, openBrief, readJson } from "@/lib/briefRoutes";
import { Field } from "@/lib/schema";
import { updateBrief } from "@/lib/supabase/server";

const MAX_BODY_BYTES = 16 * 1024;

const AnswersRequest = z.object({
  answers: z
    .array(z.object({ field: Field, answer: z.string().trim().min(1).max(MAX_ANSWER) }))
    .min(1)
    .max(11),
});

/** The client's answers enter the brief as their own words; vague ones come back as follow-up questions. */
export async function POST(request: Request, ctx: RouteContext<"/api/briefs/[id]/answers">) {
  try {
    const body = await readJson(request, MAX_BODY_BYTES);
    if (body instanceof Response) return body;
    const parsed = AnswersRequest.safeParse(body);
    if (!parsed.success) return fail(400, "invalid_input", `Write an answer of up to ${MAX_ANSWER} characters, then send it.`);

    const brief = await openBrief(request, (await ctx.params).id);
    if (brief instanceof Response) return brief;
    if (brief.approvedAt) return fail(409, "approved", "This brief is already approved, so it can't change.");

    // shortcut: two answers sent at the same moment can overwrite each other; add a version check if links get heavy use.
    const update = applyAnswers(brief, parsed.data.answers);
    await updateBrief(brief.id, update);
    return Response.json(publicView({ ...brief, ...update }));
  } catch (err) {
    return internal("POST /api/briefs/[id]/answers", err);
  }
}
