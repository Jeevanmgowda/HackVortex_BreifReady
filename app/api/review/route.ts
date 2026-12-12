import { NextResponse } from "next/server";
import { reviewRules } from "@/lib/review";
import { ReviewRequest } from "@/lib/schema";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = ReviewRequest.safeParse(body);
    if (!parsed.success) {
      const tooLong = typeof body?.text === "string" && body.text.length > 5000;
      return NextResponse.json(
        {
          error: "invalid_input",
          detail: parsed.error.flatten(),
          message: tooLong ? "Requests are limited to 5,000 characters." : "Paste at least a sentence of the client's request.",
        },
        { status: 400 },
      );
    }
    // shortcut: hybrid falls back to rules until the LLM extractor is added; modeUsed tells the UI.
    return NextResponse.json(reviewRules(parsed.data.text), { status: 200 });
  } catch (err) {
    // Privacy rule: never log request text anywhere.
    console.error("POST /api/review failed", { message: err instanceof Error ? err.message : "unknown_error" });
    return NextResponse.json({ error: "internal", message: "Something went wrong. Try again." }, { status: 500 });
  }
}
