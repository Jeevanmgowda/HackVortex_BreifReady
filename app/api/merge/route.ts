import { NextResponse } from "next/server";
import { z } from "zod";
import { extractWithLLM } from "@/lib/llm/client";
import { mergeReview } from "@/lib/mergeClient";
import { rateLimitedResponse } from "@/lib/rateLimit";
import { limitRequest } from "@/lib/sharedRateLimit";
import { redactPII } from "@/lib/redact";
import { finalize, reviewRules } from "@/lib/review";
import { Item, ReviewRequest, type Field } from "@/lib/schema";
import { detectProjectType, WEBSITE_CHECKLIST } from "@/lib/verify";

const CHECKLIST_FIELDS: Field[] = WEBSITE_CHECKLIST.map((spec) => spec.field);

// Two 5,000-char texts plus at most 11 items stay well under this.
const MAX_BODY_BYTES = 128 * 1024;

const MergeRequest = ReviewRequest.extend({
  answers: z.string().trim().min(2).max(5000),
  prevItems: z.array(Item).max(20),
});

const bad = (message: string, status = 400) => NextResponse.json({ error: "invalid_input", message }, { status });

export async function POST(request: Request) {
  try {
    if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) return bad("Requests are limited to 5,000 characters.", 413);
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) return bad("Requests are limited to 5,000 characters.", 413);
    let body: unknown = null;
    try {
      body = JSON.parse(raw);
    } catch { }
    const parsed = MergeRequest.safeParse(body);
    if (!parsed.success) return bad("Paste the client's answers (up to 5,000 characters) and try again.");

    const retryAfter = await limitRequest(request);
    if (retryAfter !== null) return rateLimitedResponse(retryAfter);

    const { text, answers, mode, prevItems } = parsed.data;
    // The browser sends the type of the review being updated; older clients get it detected again.
    const type = parsed.data.projectType ?? detectProjectType(text);

    if (mode === "hybrid" && process.env.GEMINI_API_KEY) {
      try {
        const llmItems = await extractWithLLM(redactPII(answers).redactedText, CHECKLIST_FIELDS, type);
        // Same code gates as /api/review: quotes are checked word-for-word against the answers.
        const answerItems = finalize(answers, llmItems, "hybrid", type).items;
        return NextResponse.json(mergeReview(text, answers, answerItems, prevItems, "hybrid", type), { status: 200 });
      } catch (llmErr) {
        // Privacy rule: never log request text anywhere.
        console.warn("LLM merge extraction failed; falling back to rules mode", {
          message: llmErr instanceof Error ? llmErr.message : "unknown_llm_error",
        });
      }
    }

    return NextResponse.json(mergeReview(text, answers, reviewRules(answers, type).items, prevItems, "rules", type), { status: 200 });
  } catch (err) {
    console.error("POST /api/merge failed", {
      message: err instanceof Error ? err.message : "unknown_error",
    });
    return NextResponse.json({ error: "internal", message: "Something went wrong. Try again." }, { status: 500 });
  }
}
