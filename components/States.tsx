"use client";

import {
  AlertCircle,
  AlertTriangle,
  FileText,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { COPY } from "@/lib/copy";

export function EmptyState() {
  return (
    <div
      data-testid="empty-state"
      className="flex min-h-[280px] flex-col items-center justify-center rounded-lg border border-dashed border-border bg-surface p-6 text-center shadow-card"
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-surface-secondary text-primary">
        <FileText className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="text-base font-semibold text-text-main">
        {COPY.empty.emptyTitle}
      </h2>
      <p className="mt-1.5 max-w-md text-sm leading-5 text-text-muted">
        {COPY.empty.emptyBody}
      </p>
    </div>
  );
}

export function LoadingState() {
  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="loading-state"
      className="flex flex-col gap-4"
    >
      <div className="flex items-center gap-3 rounded-lg border border-border bg-surface p-4 shadow-card">
        <Loader2
          className="h-5 w-5 shrink-0 text-primary motion-safe:animate-spin"
          aria-hidden="true"
        />
        <p className="text-sm font-semibold text-text-main">
          {COPY.loading.message}
        </p>
      </div>

      {/* Skeleton placeholders matching ClarityGauge + ItemCards to avoid layout shift */}
      <div
        aria-hidden="true"
        className="space-y-3 rounded-lg border border-border bg-surface p-4 shadow-card motion-safe:animate-pulse"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="h-5 w-48 rounded bg-surface-secondary" />
          <div className="h-6 w-28 rounded-full bg-surface-secondary" />
        </div>
        <div className="h-2.5 w-full rounded-full bg-surface-secondary" />
      </div>

      {[1, 2, 3].map((slot) => (
        <div
          key={slot}
          aria-hidden="true"
          className="space-y-2.5 rounded-lg border border-border bg-surface p-4 shadow-card motion-safe:animate-pulse"
        >
          <div className="flex items-center gap-2">
            <div className="h-5 w-20 rounded-full bg-surface-secondary" />
            <div className="h-4 w-32 rounded bg-surface-secondary" />
          </div>
          <div className="h-4 w-3/4 rounded bg-surface-secondary" />
          <div className="h-3 w-1/2 rounded bg-surface-secondary" />
        </div>
      ))}
    </div>
  );
}

export function FallbackState() {
  return (
    <div
      role="status"
      data-testid="fallback-state"
      className="flex items-start gap-2.5 rounded-lg border border-status-unclear-border bg-status-unclear-bg px-3.5 py-2.5 text-sm text-status-unclear"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{COPY.fallback.message}</span>
    </div>
  );
}

interface ErrorStateProps {
  message: string;
  onRetry: () => void;
  onSwitchToRules: () => void;
}

export function ErrorState({
  message,
  onRetry,
  onSwitchToRules,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      data-testid="error-state"
      className="flex flex-col gap-4 rounded-lg border border-status-missing-border bg-status-missing-bg p-5 text-status-missing"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <p className="text-sm font-medium leading-5">{message}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          data-testid="retry-review-button"
          onClick={onRetry}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#B91C1C] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#991B1B] dark:bg-[#DC2626] dark:hover:bg-[#B91C1C]"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>Try again</span>
        </button>
        <button
          type="button"
          data-testid="switch-rules-button"
          onClick={onSwitchToRules}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-status-missing-border bg-surface px-4 text-sm font-semibold text-text-main transition-colors hover:bg-surface-secondary"
        >
          <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>Switch to Rules only</span>
        </button>
      </div>
    </div>
  );
}
