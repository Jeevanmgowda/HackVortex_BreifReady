// Round 3, improvement 2: after the client approves, check a new message for requests outside the approved brief.
// Rules only, no AI: every flag quotes the client's exact words from the message.
import { FEATURE } from "./rules/extractor";
import { reviewRules } from "./review";
import type { Field, ProjectType } from "./schema";
import { checklistFor } from "./verify";

export type ScopeKind = "new" | "changed";

export interface ScopeFlag {
  field: Field;
  title: string;
  kind: ScopeKind;
  /** The client's words in the new message. */
  quote: string;
  /** What the approved brief says for this field, if anything. */
  agreed: string | null;
}

const VALUE_FIELDS = new Set<Field>(["pages", "budget", "deadline", "revisions"]);
const WORDS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH_RE = /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/g;
const FEATURE_RE = new RegExp(`\\b${FEATURE}\\b`, "gi");

// A sentence that asks for more, or for something different. Checked only where no checklist field was found.
const ADD_RE = /\b(?:add|also|include|extra|another|bhi|chahiye|(?:\d+|one|two|three) more|one more)\b/i;
// "I'll also send the logo" and "photos bhi bhej diye" add nothing: an Other request must also ask for something.
const ASK_RE = /\b(?:add|include|need|want|can you|could you|please|make|chahiye|karna hai|lagana|banana)\b/i;
const CHANGE_RE =/\b(?:instead|change|push|move|shift|extend|postpone|prepone|reduce|increase|kam|zyada|badha\w*|aage)\b/i;
const NO_CHANGE_RE = /\b(?:no|not|koi|without)\s+(?:\w+\s+)?changes?\b/i;
// A time span, so "push it 2 weeks" and "2 hafte aage" are deadline changes. Dates are found by values().
const SPAN_RE = /\b\d+\s*(?:days?|weeks?|months?|din|hafte|mahine)\b/i;

/** "Move it to 30 January": a change that names a date or a time span is about the deadline. */
const isDateChange = (s: string) => CHANGE_RE.test(s) && (SPAN_RE.test(s) || [...values(s)].some((v) => v.startsWith("m")));

/** Numbers and months in a quote, so "Rs 25,000" equals "25k" and "two rounds" equals "2 rounds". */
export function values(quote: string): Set<string> {
  const s = quote.toLowerCase().replace(/(\d),(?=\d)/g, "$1");
  const out = new Set<string>();
  for (const m of s.matchAll(/(\d+(?:\.\d+)?)(?:\s?(k)\b|(?:st|nd|rd|th)?\b)/g)) out.add(String(Number(m[1]) * (m[2] ? 1000 : 1)));
  for (const m of s.matchAll(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/g)) out.add(String(WORDS.indexOf(m[1]) + 1));
  for (const m of s.matchAll(MONTH_RE)) out.add(`m${MONTHS.indexOf(m[1].slice(0, 3)) + 1}`);
  return out;
}

/** Feature words in a quote, with "booking" = "book" and "forms" = "form". */
export function features(quote: string): Set<string> {
  return new Set([...quote.matchAll(FEATURE_RE)].map((m) => m[0].toLowerCase().replace(/[\s-]/g, "").replace(/(?:ing|s)$/, "")));
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** New, Changed, or null when the message only repeats what was agreed. */
function judge(field: Field, quote: string, agreed: string | undefined): ScopeKind | null {
  if (!agreed) return "new";
  if (field === "features") {
    const had = features(agreed);
    const asked = [...features(quote)].some((f) => !had.has(f));
    return asked || ADD_RE.test(quote) ? "new" : null;
  }
  if (VALUE_FIELDS.has(field)) {
    const now = values(quote);
    const before = values(agreed);
    if (now.size > 0 && [...now].every((v) => before.has(v))) return null;
    return NO_CHANGE_RE.test(quote) ? null : "changed";
  }
  const [a, b] = [norm(quote), norm(agreed)];
  return a.includes(b) || b.includes(a) || NO_CHANGE_RE.test(quote) ? null : "changed";
}

export type ScopeTone = "friendly" | "formal" | "whatsapp";

const DRAFT: Record<ScopeTone, { intro: string; ask: string; close: string }> = {
  friendly: {
    intro: "Thanks for your message! Happy to help with these. A few of them go beyond the brief we agreed, so I'd like to check with you before I start:",
    ask: "These will add to the cost and the time. Shall I send you an updated quote and timeline for them? Everything else stays as agreed.",
    close: "Thanks!",
  },
  formal: {
    intro: "Thank you for your message. The following requests are outside the scope of the approved brief:",
    ask: "These will affect the project's cost and timeline. Please confirm whether you would like a revised quotation and schedule before we proceed. The rest of the brief is unchanged.",
    close: "Kind regards",
  },
  whatsapp: {
    intro: "Hi! Got your message. These are outside what we agreed:",
    ask: "They'll add some cost and time. Shall I send a revised quote?",
    close: "Thanks!",
  },
};

/** A short change-request message to send back, built from the flags in code (no AI), quoting the client. */
export function changeRequest(flags: ScopeFlag[], tone: ScopeTone): string {
  const t = DRAFT[tone];
  const lines = flags.map((f, i) => {
    const what = f.kind === "new" ? "New" : "Change";
    const was = f.kind === "changed" && f.agreed ? ` (we agreed: "${f.agreed}")` : "";
    return `${i + 1}. ${what}: "${f.quote.replace(/[.!?,;:\s]+$/, "")}"${was}`;
  });
  return `${t.intro}\n\n${lines.join("\n")}\n\n${t.ask}\n\n${t.close}`;
}

/** Sentences of the message, each an exact substring of it. */
function sentences(text: string): string[] {
  return text.split(/(?<=[.!?\n])/).map((s) => s.trim()).filter(Boolean);
}

/**
 * Compares a follow-up message with the approved brief's Confirmed fields.
 * Fields the rules find in the message are compared value by value; any other sentence that asks to add or
 * change something is flagged as "Other request". Scope ("the website", "the app") is not compared: a follow-up
 * names the project all the time.
 */
export function checkScope(confirmed: { field: Field; quote: string }[], message: string, type: ProjectType): ScopeFlag[] {
  const { byField } = checklistFor(type);
  const agreed = new Map(confirmed.map((c) => [c.field, c.quote]));
  const title = (f: Field) => byField[f]?.title ?? "Other request";
  const found = reviewRules(message, type).items.filter((it) => it.label !== "missing" && it.quote && it.field !== "scope");

  const flags: ScopeFlag[] = [];
  for (const it of found) {
    const kind = judge(it.field, it.quote!, agreed.get(it.field));
    if (kind) flags.push({ field: it.field, title: title(it.field), kind, quote: it.quote!, agreed: agreed.get(it.field) ?? null });
  }
  for (const s of sentences(message)) {
    if (found.some((it) => s.includes(it.quote!) || it.quote!.includes(s)) || NO_CHANGE_RE.test(s)) continue;
    if (isDateChange(s)) {
      // The rules miss "deadline to 30 January", so compare the sentence with the agreed deadline here.
      const kind = judge("deadline", s, agreed.get("deadline"));
      if (kind) flags.push({ field: "deadline", title: title("deadline"), kind, quote: s, agreed: agreed.get("deadline") ?? null });
      continue;
    }
    const kind: ScopeKind | null = CHANGE_RE.test(s) ? "changed" : (ADD_RE.test(s) || /\btoo\b/i.test(s)) && ASK_RE.test(s) ? "new" : null;
    if (kind) flags.push({ field: "other", title: title("other"), kind, quote: s, agreed: null });
  }
  return flags;
}
