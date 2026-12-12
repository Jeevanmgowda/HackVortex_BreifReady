import { reviewRules } from "@/lib/review";
import { ReviewRequest } from "@/lib/schema";

// Client text is processed in memory only and never stored or logged.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = ReviewRequest.safeParse(body);
  if (!parsed.success) {
    const tooLong = typeof body?.text === "string" && body.text.length > 5000;
    return Response.json({ error: tooLong ? "too_long" : "invalid", message: tooLong ? "Requests are limited to 5,000 characters." : "Paste at least a sentence of the client's request." }, { status: 400 });
  }
  // shortcut: hybrid falls back to rules until the LLM extractor is added; modeUsed tells the UI.
  return Response.json(reviewRules(parsed.data.text));
}
