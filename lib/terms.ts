// "Your terms": lines the freelancer sends often ("2 revision rounds included"), saved in this browser only.
// They go into the message and the exported brief under "From my side", never into the client's items.
export const TERMS_KEY = "briefready-terms";
export const MAX_TERMS = 20;
export const MAX_TERM = 200;

/** Any stored value -> a clean list: strings only, trimmed, no repeats, capped. */
export function parseTerms(raw: string | null): string[] {
  let list: unknown;
  try {
    list = JSON.parse(raw ?? "[]");
  } catch {
    return [];
  }
  if (!Array.isArray(list)) return [];
  const clean = list.filter((t): t is string => typeof t === "string").map((t) => t.trim().slice(0, MAX_TERM)).filter(Boolean);
  return [...new Set(clean)].slice(0, MAX_TERMS);
}

export function readTerms(): string[] {
  try {
    return parseTerms(localStorage.getItem(TERMS_KEY));
  } catch {
    return [];
  }
}

export function saveTerms(terms: string[]): string[] {
  const clean = parseTerms(JSON.stringify(terms));
  try {
    localStorage.setItem(TERMS_KEY, JSON.stringify(clean));
  } catch {}
  return clean;
}

export const termsBlock = (terms: string[]) => (terms.length ? `From my side:\n${terms.map((t) => `- ${t}`).join("\n")}` : "");
