"use client";

import { Info } from "lucide-react";
import { COPY } from "@/lib/copy";
import type { ReviewMode } from "@/lib/store";

interface PrivacyBannerProps {
  mode: ReviewMode;
}

export function PrivacyBanner({ mode }: PrivacyBannerProps) {
  const message =
    mode === "hybrid" ? COPY.banner.hybrid : COPY.banner.rules;

  return (
    <div
      role="note"
      data-testid="privacy-banner"
      className="border-b border-border bg-status-unclear-tint px-3 py-2.5 text-xs text-status-unclear sm:px-6 sm:text-sm lg:px-8"
    >
      <div className="mx-auto flex max-w-[1400px] items-start gap-2 sm:items-center">
        <Info className="mt-0.5 h-4 w-4 shrink-0 sm:mt-0" aria-hidden="true" />
        <p className="leading-5">{message}</p>
      </div>
    </div>
  );
}
