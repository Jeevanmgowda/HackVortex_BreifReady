"use client";

import { Sparkles, ShieldCheck } from "lucide-react";
import { COPY } from "@/lib/copy";
import type { ReviewMode } from "@/lib/store";
import { cn } from "@/lib/utils";

interface ModeToggleProps {
  mode: ReviewMode;
  onChange: (mode: ReviewMode) => void;
}

export function ModeToggle({ mode, onChange }: ModeToggleProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Analysis mode"
      data-testid="mode-toggle"
      className="inline-flex rounded-lg border border-[#D3E4E1] bg-[#F0FDFA] p-1"
    >
      <button
        type="button"
        role="radio"
        aria-checked={mode === "hybrid"}
        data-testid="mode-hybrid"
        onClick={() => onChange("hybrid")}
        className={cn(
          "inline-flex min-h-[44px] items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors",
          mode === "hybrid"
            ? "bg-[#0F766E] text-white shadow-sm"
            : "text-[#134E4A] hover:bg-white/80",
        )}
      >
        <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{COPY.header.modeHybrid}</span>
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={mode === "rules"}
        data-testid="mode-rules"
        onClick={() => onChange("rules")}
        className={cn(
          "inline-flex min-h-[44px] items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors",
          mode === "rules"
            ? "bg-[#0F766E] text-white shadow-sm"
            : "text-[#134E4A] hover:bg-white/80",
        )}
      >
        <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{COPY.header.modeRules}</span>
      </button>
    </div>
  );
}
