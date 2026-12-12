import { NextResponse } from "next/server";
import { extractWithLLM } from "@/lib/llm/client";
import { rateLimitedResponse } from "@/lib/rateLimit";
import { limitRequest } from "@/lib/sharedRateLimit";
import { redactPII } from "@/lib/redact";
import { finalize, reviewRules } from "@/lib/review";
import { ReviewRequest, type Field } from "@/lib/schema";
import { detectProjectType, WEBSITE_CHECKLIST } from "@/lib/verify";

const CHECKLIST_FIELDS: Field[] = WEBSITE_CHECKLIST.map((spec) => spec.field);

// 5,000 chars stays under 32 KB even fully JSON-escaped; anything bigger is rejected before parsing.
const MAX_BODY_BYTES = 64 * 1024;
const TOO_LARGE = { error: "payload_too_large", message: "Requests are limited to 5,000 characters." };

export async function POST(request: Request) {
  try {
    if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) return NextResponse.json(TOO_LARGE, { status: 413 });
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) return NextResponse.json(TOO_LARGE, { status: 413 });
    let body: { text?: unknown } | null = null;
    try {
      body = JSON.parse(raw);
    } catch { }
    const parsed = ReviewRequest.safeParse(body);
    if (!parsed.success) {
      const tooLong = typeof body?.text === "string" && body.text.length > 5000;
      return NextResponse.json(
        {
          error: "invalid_input",
          message: tooLong
            ? "Requests are limited to 5,000 characters."
            : "Paste at least a sentence of the client's request.",
        },
        { status: 400 },
      );
    }

    const retryAfter = await limitRequest(request);
    if (retryAfter !== null) return rateLimitedResponse(retryAfter);

    const { text, mode } = parsed.data;
    const type = parsed.data.projectType ?? detectProjectType(text);
    const { redactedText } = redactPII(text);

    if (mode === "hybrid" && process.env.GEMINI_API_KEY) {
      try {
        const llmItems = await extractWithLLM(redactedText, CHECKLIST_FIELDS, type);
        // The AI only sees redacted text, but quotes are checked against the original the user sees;
        // a quote containing a [REDACTED_*] marker fails the exact-match gate and is flagged for review.
        const response = finalize(
          text,
          llmItems.map((it) => ({
            field: it.field,
            label: it.label,
            quote: it.quote,
            reason: it.reason,
            question: it.question,
          })),
          "hybrid",
          type,
        );
        return NextResponse.json(response, { status: 200 });
      } catch (llmErr) {
        // Privacy rule: never log request text anywhere.
        console.warn("LLM extraction failed; falling back to rules mode", {
          message: llmErr instanceof Error ? llmErr.message : "unknown_llm_error",
        });
      }
    }

    // Fallback (or explicit mode === "rules"): deterministic rules extractor + verify gates + brief assembly
    return NextResponse.json(reviewRules(text, type), { status: 200 });
  } catch (err) {
    // Privacy rule: never log request text anywhere.
    console.error("POST /api/review failed", {
      message: err instanceof Error ? err.message : "unknown_error",
    });
    return NextResponse.json(
      { error: "internal", message: "Something went wrong. Try again." },
      { status: 500 },
    );
  }
}
