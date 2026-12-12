import type { Item } from "./schema";

export interface HighlightSegment {
  text: string;
  itemId: string | null;
  itemIds: string[];
  label: "confirmed" | "unclear" | null;
}

interface QuoteSpan {
  start: number;
  end: number;
  itemId: string;
  label: "confirmed" | "unclear";
}

/**
 * Computes non-overlapping text segments with safe React rendering metadata
 * from exact substring matches (`text.indexOf(quote)`).
 * Handles overlapping spans cleanly without ever injecting HTML.
 */
export function buildHighlightSegments(
  text: string,
  items: Item[],
): HighlightSegment[] {
  if (!text) return [];

  const spans: QuoteSpan[] = [];
  for (const item of items) {
    if (item.label === "missing" || !item.quote) continue;
    const trimmed = item.quote;
    if (!trimmed) continue;
    const start = text.indexOf(trimmed);
    if (start === -1) continue;
    spans.push({
      start,
      end: start + trimmed.length,
      itemId: item.id,
      label: item.label,
    });
  }

  if (spans.length === 0) {
    return [{ text, itemId: null, itemIds: [], label: null }];
  }

  // Collect all unique boundary points across spans and text bounds
  const boundaries = new Set<number>([0, text.length]);
  for (const span of spans) {
    boundaries.add(span.start);
    boundaries.add(span.end);
  }
  const sortedPoints = Array.from(boundaries).sort((a, b) => a - b);

  const segments: HighlightSegment[] = [];
  for (let i = 0; i < sortedPoints.length - 1; i++) {
    const segStart = sortedPoints[i];
    const segEnd = sortedPoints[i + 1];
    if (segStart >= segEnd) continue;

    const covering = spans.filter(
      (s) => s.start <= segStart && s.end >= segEnd,
    );

    if (covering.length === 0) {
      segments.push({
        text: text.slice(segStart, segEnd),
        itemId: null,
        itemIds: [],
        label: null,
      });
    } else {
      // Prefer "unclear" if any covering span is unclear so warnings stay visible
      const primary =
        covering.find((s) => s.label === "unclear") ?? covering[0];
      segments.push({
        text: text.slice(segStart, segEnd),
        itemId: primary.itemId,
        itemIds: covering.map((s) => s.itemId),
        label: primary.label,
      });
    }
  }

  return segments;
}
