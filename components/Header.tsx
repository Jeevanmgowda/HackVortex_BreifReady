"use client";

import { COPY } from "@/lib/copy";
import type { ReviewMode } from "@/lib/store";
import { ModeToggle } from "./ModeToggle";
import { SampleSelector } from "./SampleSelector";

interface HeaderProps {
  mode: ReviewMode;
  onModeChange: (mode: ReviewMode) => void;
  onSelectSample: (sampleText: string) => void;
}

export function Header({ mode, onModeChange, onSelectSample }: HeaderProps) {
  return (
    <header className="border-b border-[#D3E4E1] bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <svg
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="28" height="28" rx="8" fill="#0F766E" />
            <rect x="6" y="7" width="16" height="3" rx="1.5" fill="#DCFCE7" />
            <rect x="6" y="12.5" width="12" height="3" rx="1.5" fill="#FEF3C7" />
            <rect x="6" y="18" width="9" height="3" rx="1.5" fill="#FEE2E2" />
          </svg>
          <h1 className="text-xl font-bold tracking-tight text-[#134E4A]">
            {COPY.header.appName}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <ModeToggle mode={mode} onChange={onModeChange} />
          <SampleSelector onSelect={onSelectSample} />
        </div>
      </div>
    </header>
  );
}
