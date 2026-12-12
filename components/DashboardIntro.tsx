"use client";

import { FilePlus2, FileText, Sparkles } from "lucide-react";
import type { Item } from "@/lib/schema";

interface DashboardIntroProps {
  hasResult: boolean;
  hasDraftText: boolean;
  textLength: number;
  items: Item[];
  clarityScore: number;
  onNewBrief: () => void;
  onLoadFirstSample: () => void;
}

export function DashboardIntro({
  hasResult,
  hasDraftText,
  textLength,
  items,
  clarityScore,
  onNewBrief,
  onLoadFirstSample,
}: DashboardIntroProps) {
  const confirmedCount = items.filter((i) => i.label === "confirmed").length;
  const unclearCount = items.filter((i) => i.label === "unclear").length;
  const missingCount = items.filter((i) => i.label === "missing").length;

  return (
    <section
      aria-label="Workspace overview"
      data-testid="dashboard-intro"
      className="mb-5 rounded-lg border border-border bg-surface p-4 shadow-card sm:p-5"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            {hasResult ? (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-secondary px-2.5 py-0.5 text-xs font-semibold text-primary ring-1 ring-inset ring-border">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clarity {clarityScore}/100</span>
                </span>
                <span className="inline-flex items-center rounded-full bg-status-confirmed-bg px-2.5 py-0.5 text-xs font-semibold text-status-confirmed">
                  {confirmedCount} confirmed
                </span>
                <span className="inline-flex items-center rounded-full bg-status-unclear-bg px-2.5 py-0.5 text-xs font-semibold text-status-unclear">
                  {unclearCount} unclear
                </span>
                <span className="inline-flex items-center rounded-full bg-status-missing-bg px-2.5 py-0.5 text-xs font-semibold text-status-missing">
                  {missingCount} missing
                </span>
              </>
            ) : hasDraftText ? (
              <span
                data-testid="resume-draft-badge"
                className="inline-flex items-center gap-1.5 rounded-full bg-surface-secondary px-2.5 py-0.5 text-xs font-semibold text-primary ring-1 ring-inset ring-border"
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Saved draft ready ({textLength} chars)</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-secondary px-2.5 py-0.5 text-xs font-semibold text-primary ring-1 ring-inset ring-border">
                <span>Website Intake Workspace</span>
              </span>
            )}
          </div>

          <h2 className="text-base font-bold tracking-tight text-text-main sm:text-lg">
            Turn client requests into agreed project briefs
          </h2>
          <p className="max-w-2xl text-xs leading-5 text-text-muted sm:text-sm">
            Paste a client message to verify stated facts against exact quotes,
            flag vague wording, uncover missing decisions, and export ranked
            questions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            data-testid="new-brief-button"
            onClick={onNewBrief}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover sm:flex-initial"
          >
            <FilePlus2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Create a new brief</span>
          </button>
          <button
            type="button"
            data-testid="intro-sample-button"
            onClick={onLoadFirstSample}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-4 text-sm font-semibold text-text-main transition-colors hover:bg-surface-secondary sm:flex-initial"
          >
            <FileText className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>Try a sample</span>
          </button>
        </div>
      </div>
    </section>
  );
}
