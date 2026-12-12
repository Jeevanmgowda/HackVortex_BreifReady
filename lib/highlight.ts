import type { Item, Label } from "./schema";

export interface HighlightSegment {
  text: string;
  key: string;
  label: Label | null;
  itemId: string | null;
  itemIds: string[];
}

interface QuoteSpan {
  start: number;
  end: number;
  itemId: string;
  label: Label;
}

/**
 * Splits `text` into non-overlapping segments from exact substring matches (`text.indexOf(quote)`).
 * Preserves all overlapping item IDs on shared segments so hovering or focusing any item highlights its span.
 */
export function buildHighlightSegments(
  text: string,
  items: Item[],
): HighlightSegment[] {
  if (!text) return [];

  const spans: QuoteSpan[] = [];
  for (const item of items) {
    if (item.label === "missing" || !item.quote) continue;
    const start = text.indexOf(item.quote);
    if (start === -1) continue;
    spans.push({
      start,
      end: start + item.quote.length,
      itemId: item.id,
      label: item.label,
    });
  }

  if (spans.length === 0) {
    return [
      { text, key: "plain-0", label: null, itemId: null, itemIds: [] },
    ];
  }

  const points = new Set<number>([0, text.length]);
  for (const s of spans) {
    points.add(s.start);
    points.add(s.end);
  }
  const sortedPoints = Array.from(points).sort((a, b) => a - b);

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
        key: `t-${segStart}`,
        label: null,
        itemId: null,
        itemIds: [],
      });
    } else {
      const primary =
        covering.find((s) => s.label === "unclear") ?? covering[0];
      segments.push({
        text: text.slice(segStart, segEnd),
        key: `m-${segStart}-${primary.itemId}`,
        label: primary.label,
        itemId: primary.itemId,
        itemIds: covering.map((s) => s.itemId),
      });
    }
  }

  return segments;
}
