export interface RedactResult {
  redactedText: string;
  redactionsCount: number;
}

const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;

// Matches:
// 1. International numbers starting with '+' (e.g. +91 94800 73269, +1 (555) 123-4567)
// 2. Indian 10-digit mobile numbers starting with 6-9 (optional leading 0, optional space/dash after 5 digits)
// 3. Formatted 10-digit numbers like (555) 123-4567 or 555-123-4567
const PHONE_RE = new RegExp(
  [
    String.raw`(?<!\w)\+\d{1,3}[\s.-]?(?:\(?\d{2,5}\)?[\s.-]?){1,4}\d{3,5}(?!\w)`,
    String.raw`(?<![\w₹$€£.,-])(?:0[\s.-]?)?[6-9]\d{4}[\s.-]?\d{5}(?!\w)`,
    String.raw`(?<![\w₹$€£.,-])(?:\(\d{3}\)\s*|\d{3}[-.\s])\d{3}[-.\s]\d{4}(?!\w)`,
  ].join("|"),
  "g",
);

/**
 * Masks email addresses and phone numbers before text is sent to an external LLM.
 * Preserves budgets (e.g., ₹50,000, $5,000), dates (e.g., 2026-12-12), and URLs.
 */
export function redactPII(text: string): RedactResult {
  let redactionsCount = 0;

  const afterEmails = text.replace(EMAIL_RE, () => {
    redactionsCount += 1;
    return "[REDACTED_EMAIL]";
  });

  const redactedText = afterEmails.replace(PHONE_RE, () => {
    redactionsCount += 1;
    return "[REDACTED_PHONE]";
  });

  return { redactedText, redactionsCount };
}
