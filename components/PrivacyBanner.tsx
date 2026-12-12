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
      className="border-b border-[#D3E4E1] bg-[#FEF3C7]/60 px-4 py-2.5 text-sm text-[#92400E] sm:px-6"
    >
      <div className="mx-auto flex max-w-7xl items-center gap-2">
        <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
        <p className="leading-5">{message}</p>
      </div>
    </div>
  );
}
