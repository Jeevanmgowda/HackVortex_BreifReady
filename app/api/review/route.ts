import { NextResponse } from "next/server";
import { reviewRules } from "@/lib/review";
import { ReviewRequest } from "@/lib/schema";

// 5,000 chars stays under 32 KB even fully JSON-escaped; anything bigger is rejected before parsing.
const MAX_BODY_BYTES = 64 * 1024;
const TOO_LARGE = { error: "payload_too_large", message: "Requests are limited to 5,000 characters." };

export async function POST(request: Request) {
  try {
    if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) return NextResponse.json(TOO_LARGE, { status: 413 });
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) return NextResponse.json(TOO_LARGE, { status: 413 });
    let body: { text?: unknown } | null = null;
    try {
      body = JSON.parse(raw);
    } catch {}
    const parsed = ReviewRequest.safeParse(body);
    if (!parsed.success) {
      const tooLong = typeof body?.text === "string" && body.text.length > 5000;
      return NextResponse.json(
        {
          error: "invalid_input",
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
