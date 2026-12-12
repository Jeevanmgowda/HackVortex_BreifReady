// Rules-only extractor: regex per field, runs anywhere (server or browser), no API key.
import type { Field, Label } from "./schema";

export type RawItem = { field: Field; label: Label; quote: string | null; reason: string };

type Rule = { field: Field; re: RegExp; label: Label; scope: "match" | "sentence"; reason: string };

const M = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const DATE = `(?:\\d{1,2}(?:st|nd|rd|th)?\\s+${M}\\b|${M}\\s+\\d{1,2}(?:st|nd|rd|th)?\\b)`;
const NUM = "\\d[\\d,]*(?:\\.\\d+)?\\s*k?";
const AMOUNT = `${NUM}(?:\\s*(?:-|to)\\s*(?:rs\\.?|₹|\\$)?\\s?${NUM})?`;
const r = (s: string) => new RegExp(s, "i");

// Order matters: the first rule that hits a field wins.
const RULES: Rule[] = [
  { field: "scope", re: r("\\b(?:build|make|redesign|need|want)\\b[^.!?\\n]{0,40}?\\b(?:website|landing page|web ?app|site)\\b"), label: "confirmed", scope: "match", reason: "The client names what to build." },
  { field: "scope", re: r("\\b(?:website|landing page)\\b"), label: "confirmed", scope: "match", reason: "The client names what to build." },

  { field: "pages", re: r("\\b(?:around |about )?\\d+\\s*(?:-|to)\\s*\\d+\\s+pages\\b"), label: "unclear", scope: "match", reason: "A range of pages with no page names." },
  { field: "pages", re: r("\\bsame pages as\\b[^.!?\\n]*"), label: "unclear", scope: "match", reason: "Points to the old site instead of listing the pages." },
  { field: "pages", re: r("\\b(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten)[- ]pages?\\b"), label: "confirmed", scope: "sentence", reason: "The client gives the number of pages." },
  { field: "pages", re: r("\\bhome\\b[^.!?\\n]*\\bpages\\b"), label: "confirmed", scope: "sentence", reason: "The client lists the pages." },

  { field: "features", re: r("\\b(?:book(?:ing)?|appointment|registration|payments?|upi|donations?|log ?in|sign ?up|forms?|upload|e-?commerce|cart|checkout|map)\\b"), label: "confirmed", scope: "sentence", reason: "The client names a feature." },

  { field: "content_owner", re: r("\\b(?:i|we|they)(?:'ll| will)\\s+(?:give|send|supply|provide|share|write)\\b|\\b(?:copy|content|text)\\b[^.!?\\n]*\\b(?:is ready|will be given|provided by)\\b|\\bmain dunga\\b"), label: "confirmed", scope: "sentence", reason: "The client says who supplies the content." },
  { field: "content_owner", re: r("\\byou (?:arrange|write|source|provide)\\b"), label: "unclear", scope: "sentence", reason: "Covers only part of the content; who supplies the rest is unknown." },

  { field: "design_refs", re: r("\\b(?:style references?|style of|look of|pinterest|dribbble|existing logo|our (?:logo|colou?rs)|reference sites?)\\b"), label: "confirmed", scope: "sentence", reason: "The client points to concrete design references." },

  { field: "deadline", re: r(`\\b(?:live by|ready by|deadline:?|launch date:?|must be live by)\\s+${DATE}`), label: "confirmed", scope: "match", reason: "The client gives a date." },
  { field: "deadline", re: r("\\b(?:within|in|timeline:?)\\s+\\d+\\s+(?:days?|weeks?|months?)\\b"), label: "confirmed", scope: "match", reason: "The client gives a time limit." },
  { field: "deadline", re: r(`\\b(?:by|before|on)\\s+${DATE}`), label: "confirmed", scope: "match", reason: "The client gives a date." },

  { field: "budget", re: r(`\\bbudget\\b[^.!?\\n\\d]{0,20}(?:rs\\.?\\s?|₹|\\$)?${AMOUNT}(?:\\s*(?:rupees|inr|usd))?`), label: "confirmed", scope: "match", reason: "The client gives an amount." },
  { field: "budget", re: r(`(?:rs\\.?|₹|inr|\\$|usd)\\s?${AMOUNT}`), label: "confirmed", scope: "match", reason: "The client gives an amount." },
  { field: "budget", re: r(`${AMOUNT}\\s*(?:rupees|inr|usd|dollars)\\b`), label: "confirmed", scope: "match", reason: "The client gives an amount." },

  { field: "hosting", re: r("\\b(?:domain|hosting|hostinger|godaddy|hosted)\\b"), label: "confirmed", scope: "sentence", reason: "The client says how domain or hosting is handled." },
  { field: "done_criteria", re: r("\\b(?:done (?:means|when)|finished when|complete when)\\b"), label: "confirmed", scope: "sentence", reason: "The client states when the work counts as finished." },
  { field: "revisions", re: r("\\b(?:\\d+|one|two|three|four|five)\\s+(?:revision\\s+)?rounds?\\b|\\brevisions?\\b"), label: "confirmed", scope: "sentence", reason: "The client states how many rounds of changes." },
];

/** The trimmed sentence around position i; always an exact substring of text. */
function sentenceAt(text: string, i: number): string {
  const start = Math.max(...[".", "!", "?", "\n"].map((c) => text.lastIndexOf(c, i - 1))) + 1;
  const ends = [".", "!", "?", "\n"].map((c) => text.indexOf(c, i)).filter((e) => e >= 0);
  const end = ends.length ? Math.min(...ends) : text.length;
  return text.slice(start, end).trim();
}

export function extractRules(text: string): RawItem[] {
  const found = new Map<Field, RawItem>();
  for (const rule of RULES) {
    if (found.has(rule.field)) continue;
    const m = rule.re.exec(text);
    if (!m) continue;
    const quote = rule.scope === "sentence" ? sentenceAt(text, m.index) : m[0].replace(/[\s,:]+$/, "");
    found.set(rule.field, { field: rule.field, label: rule.label, quote, reason: rule.reason });
  }
  return [...found.values()];
}
