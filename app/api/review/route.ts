import { NextResponse } from "next/server";
import { extractWithLLM } from "@/lib/llm/client";
import { checkReviewRateLimit } from "@/lib/sharedRateLimit";
import { redactPII } from "@/lib/redact";
import { finalize, reviewRules } from "@/lib/review";
import { ReviewRequest, type Field } from "@/lib/schema";
import { saveBriefReview } from "@/lib/supabase/server";
import { checklistFor, detectProjectType } from "@/lib/verify";

const MAX_BODY_BYTES = 64 * 1024; // 64 KB

function extractClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "anonymous";
}

export async function POST(request: Request) {
  try {
    const ip = extractClientIp(request);
    const rateLimit = await checkReviewRateLimit(ip);
    if (!rateLimit.allowed) {
      const retryAfterSeconds = rateLimit.resetAt
        ? Math.max(1, Math.ceil((rateLimit.resetAt - Date.now()) / 1000))
        : 60;
      return NextResponse.json(
        { error: "Too many requests. Please wait a minute before trying again." },
        {
          status: 429,
          headers: {
            "X-RateLimit-Remaining": "0",
            "Retry-After": String(retryAfterSeconds),
          },
        },
      );
    }

    const rawText = await request.text();
    if (Buffer.byteLength(rawText, "utf8") > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: "payload_too_large", message: "Request body exceeds 64 KB limit." },
        { status: 413 },
      );
    }

    let body: unknown = null;
    try {
      body = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        { error: "invalid_input", message: "Paste at least a sentence of the client's request." },
        { status: 400 },
      );
    }

    const parsed = ReviewRequest.safeParse(body);
    if (!parsed.success) {
      const tooLong =
        typeof (body as { text?: unknown } | null)?.text === "string" &&
        (body as { text: string }).text.length > 5000;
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

    const { text, mode } = parsed.data;
    const type = parsed.data.projectType ?? detectProjectType(text);
    const checklistFields: Field[] = checklistFor(type).list.map((spec) => spec.field);
    const { redactedText } = redactPII(text);

    let responsePayload = null;

    if (mode === "hybrid" && (process.env.GEMINI_API_KEY || process.env.ANTHROPIC_API_KEY)) {
      try {
        const llmItems = await extractWithLLM(redactedText, checklistFields);
        responsePayload = finalize(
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
      } catch (llmErr) {
        // Catch every LLM error (including 429 quota errors) and fall back to rules.
        // Privacy rule: never log request text anywhere.
        console.warn("LLM extraction failed; falling back to rules mode", {
          message: llmErr instanceof Error ? llmErr.message : "unknown_llm_error",
        });
      }
    }

    if (!responsePayload) {
      responsePayload = reviewRules(text, type);
    }

    const saved = await saveBriefReview({
      redactedInput: redactedText,
      clarityScore: responsePayload.clarityScore,
      modeUsed: responsePayload.modeUsed,
      briefJson: responsePayload,
    });

    return NextResponse.json(
      {
        ...responsePayload,
        briefId: saved?.id ?? null,
      },
      {
        status: 200,
        headers: {
          "X-RateLimit-Remaining": String(rateLimit.remaining),
        },
      },
    );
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
