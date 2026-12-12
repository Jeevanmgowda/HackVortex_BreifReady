"use client";

import { AlertCircle } from "lucide-react";
import { COPY, MAX_REQUEST_CHARS } from "@/lib/copy";
import { cn } from "@/lib/utils";

interface CharacterCounterProps {
  count: number;
}

export function CharacterCounter({ count }: CharacterCounterProps) {
  const isOverLimit = count > MAX_REQUEST_CHARS;

  return (
    <span
      data-testid="character-counter"
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-medium tabular-nums",
        isOverLimit ? "text-[#B91C1C]" : "text-[#475569]",
      )}
    >
      {isOverLimit && <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />}
      <span>{COPY.empty.counter(count)}</span>
    </span>
  );
}
