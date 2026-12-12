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
      className="flex min-h-[280px] flex-col items-center justify-center rounded-lg border border-dashed border-[#D3E4E1] bg-white p-6 text-center"
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#F0FDFA] text-[#0F766E]">
        <FileText className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="text-base font-semibold text-[#134E4A]">
        {COPY.empty.emptyTitle}
      </h2>
      <p className="mt-1.5 max-w-md text-sm leading-5 text-[#475569]">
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
      className="flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-lg border border-[#D3E4E1] bg-white p-6 text-center"
    >
      <Loader2
        className="h-7 w-7 text-[#0F766E] motion-safe:animate-spin"
        aria-hidden="true"
      />
      <p className="text-sm font-semibold text-[#134E4A]">
        {COPY.loading.message}
      </p>
    </div>
  );
}

export function FallbackState() {
  return (
    <div
      role="status"
      data-testid="fallback-state"
      className="flex items-start gap-2.5 rounded-lg border border-[#92400E]/25 bg-[#FEF3C7] px-3.5 py-2.5 text-sm text-[#92400E]"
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
      className="flex flex-col gap-4 rounded-lg border border-[#B91C1C]/25 bg-[#FEE2E2] p-5 text-[#B91C1C]"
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
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#B91C1C] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#991B1B]"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>Try again</span>
        </button>
        <button
          type="button"
          data-testid="switch-rules-button"
          onClick={onSwitchToRules}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#B91C1C]/30 bg-white px-4 text-sm font-semibold text-[#134E4A] transition-colors hover:bg-[#F0FDFA]"
        >
          <ShieldCheck className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
          <span>Switch to Rules only</span>
        </button>
      </div>
    </div>
  );
}
