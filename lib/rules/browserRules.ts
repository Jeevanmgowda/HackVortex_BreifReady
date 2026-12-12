import lexiconData from "@/data/lexicon.json";
import { derive } from "@/lib/brief/assemble";
import { ReviewResponse, type Field, type Item } from "@/lib/schema";
import {
  CHECKLIST_SPEC_BY_FIELD,
  runVerifyGates,
  type VagueLexiconEntry,
} from "@/lib/verify";

const LEXICON_ENTRIES: readonly VagueLexiconEntry[] = lexiconData.terms.map(
  (entry) => ({
    term: entry.term,
    field: entry.field as Field,
    reason: entry.reason,
  }),
);

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function findWholeWordSlice(text: string, term: string): string | null {
  const regex = new RegExp(`\\b${escapeRegex(term)}\\b`, "i");
  const match = regex.exec(text);
  return match ? text.slice(match.index, match.index + match[0].length) : null;
}

/**
 * Deterministic browser-side rules-only extractor.
 * Uses exact slices from `text`, `data/lexicon.json`, `runVerifyGates`, and `derive`
 * so Rules-only mode runs 100% offline in the browser with zero API calls.
 */
export function runBrowserRulesReview(text: string): ReviewResponse {
  const rawItems: Item[] = [];
  const matchedFields = new Set<Field>();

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
    if (matchedFields.has(field)) return;
    matchedFields.add(field);
    const spec = CHECKLIST_SPEC_BY_FIELD[field];
    rawItems.push({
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

  // 1. Scope / Deliverable
  const scopeQuote = sliceMatch(
    /\b(?:build|create|design|develop|make|want|need)\s+(?:a\s+|an\s+|the\s+)?(?:\d+-page\s+)?(?:website|web\s*app|landing\s*page|site|store|shop)\b/i,
  );
  if (scopeQuote) {
    pushMatch("scope", "confirmed", scopeQuote, "Core deliverable is stated.");
  }

  // 2. Pages (explicit count or named pages list)
  const pagesQuote =
    sliceMatch(
      /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)(?:-|\s+)pages?\b(?:\s*:\s*[^.!\n]+)?/i,
    ) ??
    sliceMatch(
      /\b(?:Home|About|Menu|Services|Team|Blog|Contact)(?:\s*,\s*(?:Home|About|Menu|Services|Team|Blog|Contact))*(?:\s+and\s+(?:Home|About|Menu|Services|Team|Blog|Contact))?\s+pages\b/i,
    );
  if (pagesQuote) {
    pushMatch("pages", "confirmed", pagesQuote, "Pages or page count specified.");
  }

  // 3. Features
  const featuresQuote = sliceMatch(
    /\b(?:form\s+for\s+[^.!,\n]+|contact\s+form[^.!,\n]*|booking(?:\s+system)?|payment(?:s)?|login(?:s)?|e-?commerce|whatsapp\s+integration)\b/i,
  );
  if (featuresQuote) {
    pushMatch("features", "confirmed", featuresQuote, "Specific feature requirement stated.");
  }

  // 4. Content owner
  const contentQuote = sliceMatch(
    /\b(?:we|i)\s+(?:will\s+)?(?:send|provide|write|supply)\s+(?:all\s+)?(?:the\s+)?(?:text|copy|content|photos|images|menu)[^.!,\n]*/i,
  );
  if (contentQuote) {
    pushMatch("content_owner", "confirmed", contentQuote, "Content ownership is stated.");
  }

  // 5. Design refs (explicit existing assets or URLs)
  const designQuote = sliceMatch(
    /\buse\s+our\s+existing\s+logo(?:\s+and\s+colou?rs)?\b/i,
  );
  if (designQuote) {
    pushMatch("design_refs", "confirmed", designQuote, "Existing visual assets specified.");
  }

  // 6. Deadline (explicit date)
  const deadlineQuote = sliceMatch(
    /\b(?:before|by)\s+\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|september|oct|october|nov|november|dec|december)\b|\b\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|september|oct|october|nov|november|dec|december)\b/i,
  );
  if (deadlineQuote) {
    pushMatch("deadline", "confirmed", deadlineQuote, "Target date provided.");
  }

  // 7. Budget
  const budgetQuote = sliceMatch(
    /(?:budget(?:\s+is|\s+around)?\s+)?(?:rs\.?|inr|\$|usd)?\s*\d[\d,]*(?:\s*(?:to|-)\s*\d[\d,]*)?\s*(?:rupees|inr|usd|k|l|lakh|lakhs)?(?=\b|\s|$)/i,
  );
  if (
    budgetQuote &&
    /(?:rs\.?|inr|\$|usd|rupees|budget|k|lakh)/i.test(budgetQuote)
  ) {
    pushMatch("budget", "confirmed", budgetQuote.trim(), "Budget figure provided.");
  }

  // 8. Hosting and domain
  const hostingQuote = sliceMatch(
    /\b(?:already\s+)?(?:own|have)\s+(?:the\s+)?domain(?:\s+and\s+(?:have\s+)?hosting(?:\s+with\s+[^.!,\n]+)?)?\b/i,
  );
  if (hostingQuote) {
    pushMatch("hosting", "confirmed", hostingQuote, "Domain and hosting status stated.");
  }

  // 9. Done criteria
  const doneQuote = sliceMatch(
    /\bdone\s+means\s+[^.!\n]+/i,
  );
  if (doneQuote) {
    pushMatch("done_criteria", "confirmed", doneQuote, "Definition of done stated.");
  }

  // 10. Revisions
  const revisionsQuote = sliceMatch(
    /\b(?:\d+|one|two|three|four|five)\s+rounds?\s+of\s+(?:changes|revisions)\b/i,
  );
  if (revisionsQuote) {
    pushMatch("revisions", "confirmed", revisionsQuote, "Revision count specified.");
  }

  // 11. Vague-term scan for unmatched fields using whole-word matching
  for (const entry of LEXICON_ENTRIES) {
    if (matchedFields.has(entry.field)) continue;
    const exactSlice = findWholeWordSlice(text, entry.term);
    if (exactSlice) {
      pushMatch(
        entry.field as Exclude<Field, "other">,
        "unclear",
        exactSlice,
        entry.reason,
      );
    }
  }

  const verifiedItems = runVerifyGates(rawItems, text, LEXICON_ENTRIES);
  const derived = derive(verifiedItems);

  return ReviewResponse.parse({
    items: verifiedItems,
    ...derived,
    modeUsed: "rules",
  });
}
