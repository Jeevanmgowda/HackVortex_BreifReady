"use client";

import { useEffect, useMemo, useRef } from "react";
import { Pencil, RefreshCw } from "lucide-react";
import { COPY } from "@/lib/copy";
import { buildHighlightSegments } from "@/lib/highlight";
import type { Item } from "@/lib/schema";
import { cn } from "@/lib/utils";
import { CharacterCounter } from "./CharacterCounter";

interface EvidenceTextProps {
  text: string;
  items: Item[];
  activeItemId: string | null;
  isLoading: boolean;
  onActiveItemChange: (id: string | null) => void;
  onEditRequest: () => void;
  onReReview: () => void;
}

export function EvidenceText({
  text,
  items,
  activeItemId,
  isLoading,
  onActiveItemChange,
  onEditRequest,
  onReReview,
}: EvidenceTextProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const segments = useMemo(
    () => buildHighlightSegments(text, items),
    [text, items],
  );

  useEffect(() => {
    if (!activeItemId || !containerRef.current) return;
    const mark = containerRef.current.querySelector<HTMLElement>(
      `mark[data-item-ids~="${CSS.escape(activeItemId)}"]`,
    );
    if (mark && typeof mark.scrollIntoView === "function") {
      mark.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [activeItemId]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-[#475569]">
          Original request
        </h2>
        <CharacterCounter count={text.length} />
      </div>

      <div
        ref={containerRef}
        data-testid="evidence-text"
        className="min-h-[220px] whitespace-pre-wrap break-words rounded-lg border border-[#D3E4E1] bg-white p-4 text-sm leading-7 text-[#134E4A]"
      >
        {segments.map((seg, idx) => {
          if (!seg.label || !seg.itemId) {
            return <span key={idx}>{seg.text}</span>;
          }

          const isActive =
            activeItemId !== null && seg.itemIds.includes(activeItemId);

          return (
            <mark
              key={`${seg.itemId}-${idx}`}
              data-id={seg.itemId}
              data-item-ids={seg.itemIds.join(" ")}
              data-testid={`evidence-mark-${seg.itemId}`}
              onMouseEnter={() => onActiveItemChange(seg.itemId)}
              onMouseLeave={() => onActiveItemChange(null)}
              className={cn(
                "rounded-sm px-0.5 py-0.5 transition-shadow",
                seg.label === "confirmed"
                  ? "bg-[#DCFCE7] text-[#15803D] underline decoration-[#15803D] decoration-2 underline-offset-2"
                  : "bg-[#FEF3C7] text-[#92400E] underline decoration-[#92400E] decoration-dashed decoration-2 underline-offset-2",
                isActive && "ring-2 ring-[#0F766E] ring-offset-1",
              )}
            >
              <span className="sr-only">
                {seg.label === "confirmed" ? "Confirmed: " : "Unclear: "}
              </span>
              {seg.text}
            </mark>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <button
          type="button"
          data-testid="edit-request-button"
          onClick={onEditRequest}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#D3E4E1] bg-white px-3.5 text-sm font-medium text-[#134E4A] transition-colors hover:bg-[#F0FDFA]"
        >
          <Pencil className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
          <span>{COPY.empty.editRequestButton}</span>
        </button>

        <button
          type="button"
          data-testid="re-review-button"
          onClick={onReReview}
          disabled={isLoading}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#115E59] disabled:opacity-50"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>{COPY.empty.reReviewButton}</span>
        </button>
      </div>
    </div>
  );
}
