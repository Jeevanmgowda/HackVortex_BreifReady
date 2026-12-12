"use client";

import { memo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Clock,
  Copy,
  DollarSign,
  Layers,
  Pencil,
  X,
} from "lucide-react";
import { COPY } from "@/lib/copy";
import type { Impact, Question } from "@/lib/schema";

interface QuestionListProps {
  questions: Question[];
  onMove: (id: string, direction: "up" | "down") => void;
  onEdit: (id: string, nextText: string) => void;
  onCopyQuestions: () => void;
}

const IMPACT_BADGE: Record<
  Impact,
  { label: string; className: string; Icon: typeof Layers }
> = {
  scope: {
    label: "Scope",
    className: "bg-surface-secondary text-primary border border-border",
    Icon: Layers,
  },
  cost: {
    label: "Cost",
    className: "bg-status-unclear-bg text-status-unclear",
    Icon: DollarSign,
  },
  timeline: {
    label: "Timeline",
    className: "bg-status-confirmed-bg text-status-confirmed",
    Icon: Clock,
  },
};

export const QuestionList = memo(function QuestionList({
  questions,
  onMove,
  onEdit,
  onCopyQuestions,
}: QuestionListProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState("");

  const visible = questions.slice(0, COPY.questions.maxCount);

  return (
    <div data-testid="questions-view" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface px-4 py-3 shadow-card">
        <p className="text-xs leading-5 text-text-muted">
          Ranked by impact (max {COPY.questions.maxCount}). Reorder or edit
          before copying.
        </p>
        <button
          type="button"
          data-testid="questions-inline-copy-button"
          onClick={onCopyQuestions}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-border bg-surface-secondary px-3 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-fg"
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{COPY.export.copyQuestions}</span>
        </button>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface p-5 text-sm text-text-muted shadow-card">
          No follow-up questions needed — every checklist field is confirmed.
        </div>
      ) : (
        <ol className="space-y-2.5">
          {visible.map((q, index) => {
            const impact = IMPACT_BADGE[q.impact];
            const ImpactIcon = impact.Icon;
            const isEditing = editingId === q.id;

            return (
              <li
                key={q.id}
                data-testid={`question-row-${q.id}`}
                className="rounded-lg border border-border bg-surface p-3.5 shadow-card"
              >
                {isEditing ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const clean = draftText.trim().slice(0, 200);
                      if (clean) onEdit(q.id, clean);
                      setEditingId(null);
                    }}
                    className="flex flex-col gap-2.5"
                  >
                    <input
                      type="text"
                      maxLength={200}
                      data-testid={`question-edit-input-${q.id}`}
                      value={draftText}
                      onChange={(e) => setDraftText(e.target.value)}
                      aria-label={`Edit question ${index + 1}`}
                      className="min-h-[44px] w-full rounded-lg border border-primary bg-input-bg px-3 text-sm text-text-main"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-text-muted hover:text-text-main"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cancel</span>
                      </button>
                      <button
                        type="submit"
                        data-testid={`question-save-${q.id}`}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-fg hover:bg-primary-hover"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Save</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold tabular-nums text-primary">
                          #{index + 1}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${impact.className}`}
                        >
                          <ImpactIcon className="h-3 w-3" aria-hidden="true" />
                          <span>{impact.label}</span>
                        </span>
                      </div>
                      <p className="mt-1.5 break-words text-sm leading-5 text-text-main">
                        {q.question}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        data-testid={`question-move-up-${q.id}`}
                        aria-label={`Move question ${index + 1} up`}
                        disabled={index === 0}
                        onClick={() => onMove(q.id, "up")}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border bg-surface text-text-muted hover:bg-surface-secondary hover:text-text-main disabled:opacity-40"
                      >
                        <ArrowUp className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        data-testid={`question-move-down-${q.id}`}
                        aria-label={`Move question ${index + 1} down`}
                        disabled={index === visible.length - 1}
                        onClick={() => onMove(q.id, "down")}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border bg-surface text-text-muted hover:bg-surface-secondary hover:text-text-main disabled:opacity-40"
                      >
                        <ArrowDown className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        data-testid={`question-edit-${q.id}`}
                        aria-label={`Edit question ${index + 1}`}
                        onClick={() => {
                          setEditingId(q.id);
                          setDraftText(q.question);
                        }}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border bg-surface text-text-muted hover:bg-surface-secondary hover:text-text-main"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
});
