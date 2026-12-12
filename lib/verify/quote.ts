import type { Item } from "../schema";

/**
 * Exact-substring verification gate.
 * - Missing items always have `quote: null`.
 * - Non-missing items whose quote is empty or not an exact substring of `text`
 *   are downgraded to `unclear` with `needsReview: true`.
 */
export function verifyQuotes(items: Item[], text: string): Item[] {
  return items.map((it) => {
    if (it.label === "missing") {
      return { ...it, quote: null };
    }
    const ok = !!it.quote && text.includes(it.quote);
    if (ok) {
      return it;
    }
    return {
      ...it,
      label: "unclear",
      needsReview: true,
      reason: "Quote not found in the request; please check.",
    };
  });
}
