"use client";

import { AlertCircle, Check, HelpCircle } from "lucide-react";
import { COPY } from "@/lib/copy";
import { cn } from "@/lib/utils";

interface ClarityGaugeProps {
  score: number;
}

export function ClarityGauge({ score }: ClarityGaugeProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));

  const bandStyle =
    clamped >= 80
      ? {
          badge: "bg-[#DCFCE7] text-[#15803D]",
          bar: "bg-[#15803D]",
          Icon: Check,
        }
      : clamped >= 40
        ? {
            badge: "bg-[#FEF3C7] text-[#92400E]",
            bar: "bg-[#92400E]",
            Icon: HelpCircle,
          }
        : {
            badge: "bg-[#FEE2E2] text-[#B91C1C]",
            bar: "bg-[#B91C1C]",
            Icon: AlertCircle,
          };

  const BandIcon = bandStyle.Icon;

  return (
    <section
      aria-label="Clarity score"
      data-testid="clarity-gauge"
      className="rounded-lg border border-[#D3E4E1] bg-white p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            data-testid="clarity-score-text"
            className="text-base font-bold text-[#134E4A]"
          >
            {COPY.result.clarityLabel(clamped)}
          </span>
        </div>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold",
            bandStyle.badge,
          )}
        >
          <BandIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{COPY.result.clarityBandShort(clamped)}</span>
        </span>
      </div>

      <div
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Clarity score ${clamped} out of 100`}
        className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#F0FDFA] ring-1 ring-inset ring-[#D3E4E1]"
      >
        <div
          className={cn("h-full rounded-full transition-all duration-300", bandStyle.bar)}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </section>
  );
}
