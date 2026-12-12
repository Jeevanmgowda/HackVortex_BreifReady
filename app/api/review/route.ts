import { NextResponse } from "next/server";
import { derive } from "@/lib/brief/assemble";
import {
  ReviewRequest,
  ReviewResponse,
  type Field,
  type Item,
} from "@/lib/schema";
import {
  CHECKLIST_SPEC_BY_FIELD,
  DEFAULT_VAGUE_LEXICON,
  runVerifyGates,
} from "@/lib/verify";

/**
 * Day 5 rules-mode skeleton extractor.
 * Preserves exact character slices from `text` so every quote passes verifyQuotes.
 * TODO (Days 6-7): replace with Thejas's `lib/rules/extractor.ts` and wire `lib/llm/client.ts`.
 */
function runSkeletonRulesExtractor(text: string): Item[] {
  const items: Item[] = [];
  const lower = text.toLowerCase();

  const sliceMatch = (regex: RegExp): string | null => {
    const match = regex.exec(text);
    return match ? text.slice(match.index, match.index + match[0].length) : null;
  };

  const pushMatch = (
    field: Exclude<Field, "other">,
    label: "confirmed" | "unclear",
    quote: string,
    reason: string,
  ) => {
    const spec = CHECKLIST_SPEC_BY_FIELD[field];
    items.push({
      id: `item_${field}`,
      field,
      label,
      quote,
      reason: reason.slice(0, 160),
      question: label === "confirmed" ? null : (spec?.defaultQuestion ?? null),
      impact: spec?.defaultImpact ?? null,
      needsReview: false,
    });
  };

  // Scope
  const scopeQuote = sliceMatch(
    /\b(build|create|design|develop|make)\s+(a\s+|an\s+)?(website|web\s*app|landing\s*page|site|store|shop)\b/i,
  );
  if (scopeQuote) {
    pushMatch("scope", "confirmed", scopeQuote, "Core deliverable stated.");
  }

  // Pages
  const pagesQuote = sliceMatch(
    /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+pages?\b|\b\d+\s*-\s*\d+\s+pages?\b/i,
  );
  if (pagesQuote) {
    pushMatch("pages", "confirmed", pagesQuote, "Page count mentioned.");
  }

  // Budget (INR / USD)
  const budgetQuote = sliceMatch(
    /(?:rs\.?|inr|\$|usd)\s*\d[\d,]*(?:\s*(?:k|l|lakh|lakhs))?/i,
  );
  if (budgetQuote) {
    pushMatch("budget", "confirmed", budgetQuote, "Budget figure provided.");
  }

  // Deadline (explicit date vs relative)
  const exactDateQuote = sliceMatch(
    /\b\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i,
  );
  if (exactDateQuote) {
    pushMatch("deadline", "confirmed", exactDateQuote, "Target date provided.");
  }

  // Features
  const featuresQuote = sliceMatch(
    /\b(contact\s+form|booking|payment|login|blog|gallery|whatsapp)\b/i,
  );
  if (featuresQuote) {
    pushMatch("features", "confirmed", featuresQuote, "Feature requirement stated.");
  }

  // Vague-term scan for fields not yet matched
  const matchedFields = new Set(items.map((it) => it.field));
  for (const entry of DEFAULT_VAGUE_LEXICON) {
    if (matchedFields.has(entry.field)) continue;
    const idx = lower.indexOf(entry.term.toLowerCase());
    if (idx !== -1) {
      const exactSlice = text.slice(idx, idx + entry.term.length);
      pushMatch(entry.field as Exclude<Field, "other">, "unclear", exactSlice, entry.reason);
      matchedFields.add(entry.field);
    }
  }

  return items;
}

export async function POST(request: Request) {
  try {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { error: "invalid_input", detail: "Request body must be valid JSON." },
        { status: 400 },
      );
    }

    const parsed = ReviewRequest.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "invalid_input", detail: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const { text } = parsed.data;

    // Day 5 Gate 2: works with no API key via deterministic rules mode.
    // Even if `mode === "hybrid"` is requested, fall back to `"rules"` until Day 6-7 LLM integration.
    const rawItems = runSkeletonRulesExtractor(text);
    const verifiedItems = runVerifyGates(rawItems, text);
    const derived = derive(verifiedItems);

    const payload = ReviewResponse.parse({
      items: verifiedItems,
      ...derived,
      modeUsed: "rules",
    });

    return NextResponse.json(payload, { status: 200 });
  } catch (err) {
    // Privacy rule: never log request text anywhere.
    console.error("POST /api/review failed", {
      message: err instanceof Error ? err.message : "unknown_error",
    });
    return NextResponse.json({ error: "internal" }, { status: 500 });
  }
}
