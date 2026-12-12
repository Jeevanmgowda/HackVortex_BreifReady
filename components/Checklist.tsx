"use client";

import { memo } from "react";
import { AlertCircle, Check, HelpCircle } from "lucide-react";
import { COPY } from "@/lib/copy";
import type { ChecklistRow } from "@/lib/schema";
import { cn } from "@/lib/utils";

interface ChecklistProps {
  rows: ChecklistRow[];
  checkedFields: Record<string, boolean>;
  onToggle: (field: string) => void;
}

export const Checklist = memo(function Checklist({
  rows,
  checkedFields,
  onToggle,
}: ChecklistProps) {
  const confirmedRows = rows.filter((r) => r.status === "confirmed");
  const tbcRows = rows.filter((r) => r.status !== "confirmed");

  return (
    <div data-testid="checklist-view" className="flex flex-col gap-5">
      <div className="rounded-lg border border-border bg-surface p-4 shadow-card">
        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-status-confirmed">
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Confirmed deliverables ({confirmedRows.length})</span>
        </h3>

        {confirmedRows.length === 0 ? (
          <p className="mt-2 text-sm text-text-muted">
            No confirmed deliverables yet. Confirm items in the Items tab to
            check them off here.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {confirmedRows.map((row) => {
              const checked = Boolean(checkedFields[row.field]);
              return (
                <li key={row.field}>
                  <label
                    data-testid={`checklist-confirmed-${row.field}`}
                    className={cn(
                      "flex min-h-[44px] cursor-pointer items-start gap-3 rounded-lg border border-border px-3 py-2.5 transition-colors",
                      checked
                        ? "border-status-confirmed-border/60 bg-status-confirmed-tint"
                        : "bg-surface hover:bg-surface-secondary",
                    )}
                  >
                    <input
                      type="checkbox"
                      data-testid={`checklist-checkbox-${row.field}`}
                      checked={checked}
                      onChange={() => onToggle(row.field)}
                      className="mt-1 h-4 w-4 shrink-0 rounded border-border accent-[#0F766E] dark:accent-[#5EEAD4]"
                    />
                    <div className="min-w-0 flex-1 text-sm">
                      <div
                        className={cn(
                          "font-semibold text-text-main",
                          checked && "line-through opacity-75",
                        )}
                      >
                        {row.title}
                      </div>
                      <div className="break-words text-xs text-text-muted">
                        &ldquo;{row.value}&rdquo;
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-surface-secondary px-2 py-0.5 text-xs font-medium text-text-muted ring-1 ring-inset ring-border">
                      {row.weight} pts
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="rounded-lg border border-border bg-surface p-4 shadow-card">
        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-status-unclear">
          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>To be confirmed ({tbcRows.length})</span>
        </h3>

        {tbcRows.length === 0 ? (
          <p className="mt-2 text-sm text-text-muted">
            All 10 deliverables are confirmed.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {tbcRows.map((row) => (
              <li
                key={row.field}
                data-testid={`checklist-tbc-${row.field}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-secondary/70 px-3 py-2.5 text-sm"
              >
                <div className="min-w-0 flex-1 break-words">
                  <div className="font-semibold text-text-main">
                    {row.title}
                  </div>
                  <div className="text-xs text-text-muted">
                    {row.status === "unclear" &&
                    row.value !== COPY.result.missingValue
                      ? `"${row.value}"`
                      : COPY.result.missingValue}
                  </div>
                </div>
                <span
                  className={
                    row.status === "unclear"
                      ? "inline-flex shrink-0 items-center gap-1 rounded-full bg-status-unclear-bg px-2.5 py-0.5 text-xs font-semibold text-status-unclear"
                      : "inline-flex shrink-0 items-center gap-1 rounded-full bg-status-missing-bg px-2.5 py-0.5 text-xs font-semibold text-status-missing"
                  }
                >
                  {row.status === "unclear" ? (
                    <HelpCircle className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <AlertCircle className="h-3 w-3" aria-hidden="true" />
                  )}
                  <span>
                    {row.status === "unclear"
                      ? COPY.result.badges.unclear
                      : COPY.result.badges.missing}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
});
