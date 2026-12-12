"use client";

import { memo } from "react";
import { CheckCircle2, Copy, Download } from "lucide-react";
import { COPY } from "@/lib/copy";

interface ExportBarProps {
  disabled: boolean;
  hasDraft: boolean;
  onCopyBrief: () => void;
  onCopyQuestions: () => void;
  onCopyChecklist: () => void;
  onDownloadMarkdown: () => void;
}

export const ExportBar = memo(function ExportBar({
  disabled,
  hasDraft,
  onCopyBrief,
  onCopyQuestions,
  onCopyChecklist,
  onDownloadMarkdown,
}: ExportBarProps) {
  return (
    <footer
      id="export-bar"
      data-testid="export-bar"
      className="border-t border-border bg-surface pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <div className="mx-auto flex max-w-[1400px] flex-col gap-3 px-3 pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <button
            type="button"
            data-testid="copy-brief-button"
            disabled={disabled}
            onClick={onCopyBrief}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-text-main transition-colors hover:bg-surface-secondary disabled:cursor-not-allowed disabled:opacity-50 sm:px-3.5 sm:text-sm"
          >
            <Copy className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate">{COPY.export.copyBrief}</span>
          </button>

          <button
            type="button"
            data-testid="copy-questions-button"
            disabled={disabled}
            onClick={onCopyQuestions}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-text-main transition-colors hover:bg-surface-secondary disabled:cursor-not-allowed disabled:opacity-50 sm:px-3.5 sm:text-sm"
          >
            <Copy className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate">{COPY.export.copyQuestions}</span>
          </button>

          <button
            type="button"
            data-testid="copy-checklist-button"
            disabled={disabled}
            onClick={onCopyChecklist}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-text-main transition-colors hover:bg-surface-secondary disabled:cursor-not-allowed disabled:opacity-50 sm:px-3.5 sm:text-sm"
          >
            <Copy className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate">{COPY.export.copyChecklist}</span>
          </button>

          <button
            type="button"
            data-testid="download-md-button"
            disabled={disabled}
            onClick={onDownloadMarkdown}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-fg transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50 sm:px-4 sm:text-sm"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{COPY.export.downloadMd}</span>
          </button>
        </div>

        <div
          data-testid="draft-status"
          className="flex items-center gap-1.5 text-xs font-medium text-text-muted"
        >
          <CheckCircle2
            className="h-4 w-4 shrink-0 text-status-confirmed"
            aria-hidden="true"
          />
          <span>{hasDraft ? COPY.export.draftStatus : "Ready"}</span>
        </div>
      </div>
    </footer>
  );
});
