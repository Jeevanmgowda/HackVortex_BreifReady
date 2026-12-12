"use client";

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

export function ExportBar({
  disabled,
  hasDraft,
  onCopyBrief,
  onCopyQuestions,
  onCopyChecklist,
  onDownloadMarkdown,
}: ExportBarProps) {
  return (
    <footer
      data-testid="export-bar"
      className="border-t border-[#D3E4E1] bg-white"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="copy-brief-button"
            disabled={disabled}
            onClick={onCopyBrief}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#D3E4E1] bg-white px-3.5 text-sm font-medium text-[#134E4A] transition-colors hover:bg-[#F0FDFA] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Copy className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
            <span>{COPY.export.copyBrief}</span>
          </button>

          <button
            type="button"
            data-testid="copy-questions-button"
            disabled={disabled}
            onClick={onCopyQuestions}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#D3E4E1] bg-white px-3.5 text-sm font-medium text-[#134E4A] transition-colors hover:bg-[#F0FDFA] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Copy className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
            <span>{COPY.export.copyQuestions}</span>
          </button>

          <button
            type="button"
            data-testid="copy-checklist-button"
            disabled={disabled}
            onClick={onCopyChecklist}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#D3E4E1] bg-white px-3.5 text-sm font-medium text-[#134E4A] transition-colors hover:bg-[#F0FDFA] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Copy className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
            <span>{COPY.export.copyChecklist}</span>
          </button>

          <button
            type="button"
            data-testid="download-md-button"
            disabled={disabled}
            onClick={onDownloadMarkdown}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#115E59] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{COPY.export.downloadMd}</span>
          </button>
        </div>

        <div
          data-testid="draft-status"
          className="flex items-center gap-1.5 text-xs font-medium text-[#475569]"
        >
          <CheckCircle2
            className="h-4 w-4 text-[#15803D]"
            aria-hidden="true"
          />
          <span>{hasDraft ? COPY.export.draftStatus : "Ready"}</span>
        </div>
      </div>
    </footer>
  );
}
