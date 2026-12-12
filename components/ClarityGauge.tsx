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
          badge: "bg-status-confirmed-bg text-status-confirmed",
          bar: "bg-[#15803D] dark:bg-[#34D399]",
          Icon: Check,
        }
      : clamped >= 40
        ? {
            badge: "bg-status-unclear-bg text-status-unclear",
            bar: "bg-[#92400E] dark:bg-[#FBBF24]",
            Icon: HelpCircle,
          }
        : {
            badge: "bg-status-missing-bg text-status-missing",
            bar: "bg-[#B91C1C] dark:bg-[#F87171]",
            Icon: AlertCircle,
          };

  const BandIcon = bandStyle.Icon;

  return (
    <section
      aria-label="Clarity score"
      data-testid="clarity-gauge"
      className="rounded-lg border border-border bg-surface p-4 shadow-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          data-testid="clarity-score-text"
          className="text-base font-bold text-text-main"
        >
          {COPY.result.clarityLabel(clamped)}
        </span>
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
        className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-surface-secondary ring-1 ring-inset ring-border"
      >
        <div
          className={cn(
            "h-full rounded-full transition-all duration-300",
            bandStyle.bar,
          )}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </section>
  );
}
