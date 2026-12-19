// Rules-only extractor: regex per field, runs anywhere (server or browser), no API key.
// Returns the locked Item[] shape from lib/schema.ts; fields it finds nothing for are left to the checklist gate (lib/verify/checklist.ts).
import type { Field, Item, Label } from "../schema";
import { CHECKLIST_SPEC_BY_FIELD } from "../verify/checklist";

// question: the AI's own wording, when it wrote one; the rules extractor leaves it out.
export type RawItem = { field: Field; label: Label; quote: string | null; reason: string; question?: string | null };

type Rule = { field: Field; re: RegExp; label: Label; scope: "match" | "sentence"; reason: string; when?: (clause: string) => boolean };

const M = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const DATE = `(?:\\d{1,2}(?:st|nd|rd|th)?\\s+${M}\\b|${M}\\s+\\d{1,2}(?:st|nd|rd|th)?\\b)`;
const NUM = "\\b\\d[\\d,]{0,14}(?:\\.\\d{1,2})?(?:\\s?k\\b)?";
const AMOUNT = `${NUM}(?:\\s?(?:-|to)\\s?(?:rs\\.?|₹|\\$)?\\s?${NUM})?`;
const r = (s: string) => new RegExp(s, "i");
// Hinglish counts and time words: "2 hafte mein", "do mahine tak", "10 din ke andar".
const HN = "(?:\\d+|ek|do|teen|char|chaar|paanch|one|two|three|four|five)";
const HN_UNIT = "(?:din|dino|days?|hafte|hafton|weeks?|mahine|mahino|months?)";
const isContentDeliveryClause = (clause: string) =>
  /\b(?:photos?|images?|pictures?|text|copy|content|menu|logo|assets?|materials?|files?)\b/i.test(clause) &&
  !/\b(?:website|site|landing page|web ?app|launch|live|go live)\b/i.test(clause);
export const FEATURE = "(?:book(?:ing)?|appointment|registration|payments?|upi|donations?|log ?in|sign ?up|forms?|upload|e-?commerce|cart|checkout|map)";
const HEDGE = "(?:maybe|might|possibly|optional(?:ly)?|if possible)";
const CONTENT_OBJ = "\\b(?:copy|content|text|photos?|images?|pictures?|menu|details|info(?:rmation)?|assets?|materials?|write-?ups?|articles?|blogs?|posters?|event list)\\b";

// Order matters: the first rule that hits a field wins.
const RULES: Rule[] = [
  { field: "scope", re: r("\\b(?:build|make|redesign|need|want)\\b[^.!?\\n]{0,60}?\\b(?:website|landing page|web ?app|site|app|platform|dashboard|portal|software)\\b"), label: "confirmed", scope: "match", reason: "The client names what to build." },
  { field: "scope", re: r("\\b(?:website|landing page)\\b"), label: "confirmed", scope: "match", reason: "The client names what to build." },

  { field: "pages", re: r("\\b(?:around |about )?\\d+\\s*(?:-|to)\\s*\\d+\\s+pages\\b"), label: "confirmed", scope: "match", reason: "The client gives a page count as a range, which is enough to quote." },
  { field: "pages", re: r("\\bsame pages as\\b[^.!?\\n]*"), label: "unclear", scope: "match", reason: "Points to the old site instead of listing the pages." },
  { field: "pages", re: r("\\b(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten)[- ]pages?\\b"), label: "confirmed", scope: "sentence", reason: "The client gives the number of pages." },
  { field: "pages", re: r("\\bhome\\b[^.!?\\n]*\\bpages\\b"), label: "confirmed", scope: "sentence", reason: "The client lists the pages." },

  { field: "features", re: r(`\\b${HEDGE}\\b[^.!?\\n]{0,30}?\\b(?:pay|${FEATURE})\\b`), label: "unclear", scope: "sentence", reason: "A feature is mentioned only as a maybe." },
  { field: "features", re: r(`\\b${FEATURE}\\b`), label: "confirmed", scope: "sentence", reason: "The client names a feature." },

  { field: "content_owner", re: r("\\b(?:i|we|they)(?:'ll| will)\\s+(?:give|send|share|provide)\\s+(?:the\\s+|more\\s+)?(?:details|info(?:rmation)?)\\s+later\\b"), label: "unclear", scope: "sentence", reason: "Promises details later but not who writes the text or supplies the photos." },
  { field: "content_owner", re: r(`\\b(?:i|we|they)(?:'ll| will)\\s+(?:give|send|supply|provide|share|write)\\b[^.!?\\n]{0,40}?${CONTENT_OBJ}|${CONTENT_OBJ}[^.!?\\n]{0,40}?\\b(?:i|we|they)(?:'ll| will)\\s+(?:give|send|supply|provide|share|write)\\b|\\b(?:copy|content|text)\\b[^.!?\\n]*\\b(?:is ready|will be given|provided by)\\b|\\bmain dunga\\b`), label: "confirmed", scope: "sentence", reason: "The client says who supplies the content." },
  { field: "content_owner", re: r("\\byou (?:arrange|write|source|provide)\\b"), label: "unclear", scope: "sentence", reason: "Covers only part of the content; who supplies the rest is unknown." },

  { field: "design_refs", re: r("\\b(?:style references?|style of|look of|pinterest|dribbble|existing logo|our (?:logo|colou?rs)|reference sites?)\\b"), label: "confirmed", scope: "sentence", reason: "The client points to concrete design references." },

  { field: "deadline", re: r(`\\b(?:live by|ready by|deadline:?|launch date:?|must be live by)\\s+${DATE}`), label: "confirmed", scope: "match", reason: "The client gives a date." },
  { field: "deadline", re: r("\\b(?:within|in|timeline:?)\\s+\\d+\\s+(?:days?|weeks?|months?)\\b"), label: "confirmed", scope: "match", reason: "The client gives a time limit." },
  { field: "deadline", re: r(`\\b(?:by|before|on)\\s+${DATE}`), label: "confirmed", scope: "match", reason: "The client gives a date.", when: (clause) => !isContentDeliveryClause(clause) },
  // Hinglish: "15 August tak", "15 tareekh tak", "next week tak", "kal tak", "2 hafte mein".
  { field: "deadline", re: r(`\\b(?:${DATE}|\\d{1,2}\\s+(?:tareekh|tarikh|tarik))\\s+tak\\b`), label: "confirmed", scope: "match", reason: "The client gives a date.", when: (clause) => !isContentDeliveryClause(clause) },
  { field: "deadline", re: r("\\b(?:(?:next|agle|is|iss)\\s+(?:week|hafte|month|mahine)(?:\\s+ke\\s+end)?|month\\s+end|kal|parso)\\s+tak\\b"), label: "confirmed", scope: "match", reason: "The client gives a time limit." },
  { field: "deadline", re: r(`\\b${HN}\\s+${HN_UNIT}\\s+(?:mein|me|main|ke\\s+andar|tak)\\b`), label: "confirmed", scope: "match", reason: "The client gives a time limit." },

  { field: "budget", re: r(`\\bbudget\\b[^.!?\\n\\d]{0,20}(?:rs\\.?\\s?|₹|\\$)?${AMOUNT}(?:\\s?(?:rupees|inr|usd))?`), label: "confirmed", scope: "match", reason: "The client gives an amount." },
  { field: "budget", re: r(`(?:rs\\.?|₹|inr|\\$|usd)\\s?${AMOUNT}`), label: "confirmed", scope: "match", reason: "The client gives an amount." },
  { field: "budget", re: r(`${AMOUNT}\\s?(?:rupees|rupaye|rupay|rupaiye|inr|usd|dollars)\\b`), label: "confirmed", scope: "match", reason: "The client gives an amount." },
  // Hinglish amounts: "20 hazar", "1.5 lakh".
  { field: "budget", re: r("\\b\\d+(?:\\.\\d+)?\\s?(?:hazaar|hazar|hajar|lakh|lakhs|lac)\\b(?:\\s?(?:rupees|rupaye|rupay|rs))?"), label: "confirmed", scope: "match", reason: "The client gives an amount." },

  { field: "budget", re: r("\\bbudget\\b[^.!?\\n\\d]{0,20}\\b(?:flexible|open|negotiable|not fixed|tbd)\\b|\\b(?:flexible|open|negotiable)\\s+budget\\b"), label: "unclear", scope: "match", reason: "Budget is mentioned but no amount is given." },
  // Hinglish budget uncertainty: "Budget thoda kam hai", "Kitna lagega?", "Sasta wala chahiye".
  { field: "budget", re: r("\\b(?:budget\\b[^.!?\\n]{0,30}\\b(?:thoda\\s+(?:kam|kam\\s+hai)|kam\\s+hai)|kitna\\s+lagega|sasta\\s+w(?:ala|la)\\s+chahiye)\\b"), label: "unclear", scope: "match", reason: "Budget is mentioned but no amount is given." },

  { field: "hosting", re: r("\\b(?:domain|hosting)\\b[^.!?\\n]{0,30}\\b(?:not decided|undecided|tbd|unsure|don'?t know|haven'?t decided|not sure|pending|later|yet)\\b|\\b(?:not decided|undecided|don'?t know|haven'?t decided|not sure)\\b[^.!?\\n]{0,30}\\b(?:domain|hosting)\\b"), label: "unclear", scope: "sentence", reason: "Hosting is mentioned but not yet decided." },
  { field: "hosting", re: r("\\b(?:hostinger|godaddy|namecheap|cloudflare|vercel|netlify|aws|digitalocean|bluehost|siteground)\\b|\\b(?:have|own|bought|purchased|got|already have|using|with|on)\\b[^.!?\\n]{0,25}\\b(?:domain|hosting|hosted)\\b|\\b(?:domain|hosting)\\b[^.!?\\n]{0,25}\\b(?:is ready|already bought|purchased|owned|sorted|set up|setup|on|with)\\b"), label: "confirmed", scope: "sentence", reason: "The client says how domain or hosting is handled." },
  { field: "done_criteria", re: r("\\b(?:done (?:means|when)|finished when|complete when)\\b"), label: "confirmed", scope: "sentence", reason: "The client states when the work counts as finished." },
  { field: "revisions", re: r("\\b(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten)\\s+(?:rounds?\\s+of\\s+)?(?:revisions?|changes?)\\b|\\b(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten)\\s+(?:revision\\s+)?rounds?\\b"), label: "confirmed", scope: "sentence", reason: "The client states how many rounds of changes." },
  { field: "revisions", re: r("\\brevisions?\\b"), label: "unclear", scope: "sentence", reason: "Mentions revisions without specifying how many rounds." },
];

/** The trimmed clause around position i; always an exact substring of text. */
function clauseAt(text: string, i: number): string {
  const seps = [".", "!", "?", "\n", ",", ";"];
  const start = Math.max(...seps.map((c) => text.lastIndexOf(c, i - 1))) + 1;
  const ends = seps.map((c) => text.indexOf(c, i)).filter((e) => e >= 0);
  const end = ends.length ? Math.min(...ends) : text.length;
  return text.slice(start, end).trim();
}

/** The trimmed sentence around position i; always an exact substring of text. */
function sentenceAt(text: string, i: number): string {
  const start = Math.max(...[".", "!", "?", "\n"].map((c) => text.lastIndexOf(c, i - 1))) + 1;
  const ends = [".", "!", "?", "\n"].map((c) => text.indexOf(c, i)).filter((e) => e >= 0);
  const end = ends.length ? Math.min(...ends) : text.length;
  return text.slice(start, end).trim();
}

export function extractRules(text: string): Item[] {
  const found = new Map<Field, Item>();
  for (const rule of RULES) {
    if (found.has(rule.field)) continue;
    const re = rule.when ? new RegExp(rule.re.source, rule.re.flags.includes("g") ? rule.re.flags : rule.re.flags + "g") : rule.re;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      if (rule.when && !rule.when(clauseAt(text, m.index))) continue;
      const quote = rule.scope === "sentence" ? sentenceAt(text, m.index) : m[0].replace(/[\s,:]+$/, "");
      const spec = rule.label === "confirmed" ? undefined : CHECKLIST_SPEC_BY_FIELD[rule.field];
      found.set(rule.field, {
        id: `item_${rule.field}`,
        field: rule.field,
        label: rule.label,
        quote,
        reason: rule.reason,
        question: spec?.defaultQuestion ?? null,
        impact: spec?.defaultImpact ?? null,
        needsReview: false,
      });
      break;
    }
  }
  return [...found.values()];
}
