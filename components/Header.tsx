"use client";

import { useState } from "react";
import { Menu, X } from "lucide-react";
import { COPY } from "@/lib/copy";
import type { ReviewMode } from "@/lib/store";
import { ModeToggle } from "./ModeToggle";
import { SampleSelector } from "./SampleSelector";
import { ThemeToggle } from "./ThemeToggle";

interface HeaderProps {
  mode: ReviewMode;
  hasResult: boolean;
  onModeChange: (mode: ReviewMode) => void;
  onSelectSample: (sampleText: string) => void;
}

export function Header({
  mode,
  hasResult,
  onModeChange,
  onSelectSample,
}: HeaderProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <header className="border-b border-border bg-surface shadow-card">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-2.5 px-3 py-3 sm:px-6 lg:flex-nowrap lg:px-8">
        {/* Brand */}
        <div className="flex min-w-0 items-center gap-2.5">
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
          <h1 className="truncate text-lg font-bold tracking-tight text-text-main sm:text-xl">
            {COPY.header.appName}
          </h1>
        </div>

        {/* Desktop quick section links */}
        <nav
          aria-label="Workspace navigation"
          className="hidden items-center gap-1 lg:flex"
        >
          <a
            href="#request-panel"
            className="inline-flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-text-muted transition-colors hover:bg-surface-secondary hover:text-text-main"
          >
            Request
          </a>
          <a
            href="#review-panel"
            className="inline-flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-text-muted transition-colors hover:bg-surface-secondary hover:text-text-main"
          >
            {hasResult ? "Review" : "Results"}
          </a>
          <a
            href="#export-bar"
            className="inline-flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-text-muted transition-colors hover:bg-surface-secondary hover:text-text-main"
          >
            Export
          </a>
        </nav>

        {/* ThemeToggle + Mobile menu button (Row 1 right on mobile, far right on lg) */}
        <div className="flex items-center gap-2 lg:order-4">
          <ThemeToggle />

          <button
            type="button"
            data-testid="mobile-menu-button"
            aria-label={
              mobileNavOpen ? "Close navigation menu" : "Open navigation menu"
            }
            aria-expanded={mobileNavOpen}
            aria-controls="mobile-nav-drawer"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border bg-surface text-text-main transition-colors hover:bg-surface-secondary lg:hidden"
          >
            {mobileNavOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Single-instance ModeToggle + SampleSelector (Row 2 on < lg, inline on lg) */}
        <div className="order-3 flex w-full flex-wrap items-center justify-between gap-2 lg:order-3 lg:w-auto lg:justify-end">
          <ModeToggle mode={mode} onChange={onModeChange} />
          <SampleSelector onSelect={onSelectSample} />
        </div>

        {/* Collapsible mobile section navigation */}
        {mobileNavOpen && (
          <nav
            id="mobile-nav-drawer"
            aria-label="Mobile workspace navigation"
            data-testid="mobile-nav-drawer"
            className="order-4 flex w-full flex-col gap-1 border-t border-border pt-2 lg:hidden"
          >
            <a
              href="#request-panel"
              onClick={() => setMobileNavOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-text-main hover:bg-surface-secondary"
            >
              Request input
            </a>
            <a
              href="#review-panel"
              onClick={() => setMobileNavOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-text-main hover:bg-surface-secondary"
            >
              {hasResult ? "Review & clarity" : "Review output"}
            </a>
            <a
              href="#export-bar"
              onClick={() => setMobileNavOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-text-main hover:bg-surface-secondary"
            >
              Export brief & questions
            </a>
          </nav>
        )}
      </div>
    </header>
  );
}
