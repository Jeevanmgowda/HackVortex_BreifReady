"use client";

import { AlertCircle, Check, HelpCircle } from "lucide-react";
import { COPY } from "@/lib/copy";
import type { ChecklistRow } from "@/lib/schema";
import { cn } from "@/lib/utils";

interface ChecklistProps {
  rows: ChecklistRow[];
  checkedFields: Record<string, boolean>;
  onToggle: (field: string) => void;
}

export function Checklist({ rows, checkedFields, onToggle }: ChecklistProps) {
  const confirmedRows = rows.filter((r) => r.status === "confirmed");
  const tbcRows = rows.filter((r) => r.status !== "confirmed");

  return (
    <div data-testid="checklist-view" className="flex flex-col gap-5">
      <div className="rounded-lg border border-[#D3E4E1] bg-white p-4">
        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#15803D]">
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Confirmed deliverables ({confirmedRows.length})</span>
        </h3>

        {confirmedRows.length === 0 ? (
          <p className="mt-2 text-sm text-[#475569]">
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
                      "flex min-h-[44px] cursor-pointer items-start gap-3 rounded-lg border border-[#D3E4E1] px-3 py-2.5 transition-colors",
                      checked ? "bg-[#DCFCE7]/50" : "bg-white hover:bg-[#F0FDFA]",
                    )}
                  >
                    <input
                      type="checkbox"
                      data-testid={`checklist-checkbox-${row.field}`}
                      checked={checked}
                      onChange={() => onToggle(row.field)}
                      className="mt-1 h-4 w-4 shrink-0 rounded border-[#D3E4E1] text-[#0F766E] accent-[#0F766E]"
                    />
                    <div className="min-w-0 flex-1 text-sm">
                      <div
                        className={cn(
                          "font-semibold text-[#134E4A]",
                          checked && "line-through opacity-75",
                        )}
                      >
                        {row.title}
                      </div>
                      <div className="text-xs text-[#475569]">
                        &ldquo;{row.value}&rdquo;
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#F0FDFA] px-2 py-0.5 text-xs font-medium text-[#475569]">
                      {row.weight} pts
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="rounded-lg border border-[#D3E4E1] bg-white p-4">
        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#92400E]">
          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>To be confirmed ({tbcRows.length})</span>
        </h3>

        {tbcRows.length === 0 ? (
          <p className="mt-2 text-sm text-[#475569]">
            All 10 deliverables are confirmed.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {tbcRows.map((row) => (
              <li
                key={row.field}
                data-testid={`checklist-tbc-${row.field}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#D3E4E1] bg-[#F0FDFA]/50 px-3 py-2.5 text-sm"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-[#134E4A]">
                    {row.title}
                  </div>
                  <div className="text-xs text-[#475569]">
                    {row.status === "unclear" &&
                    row.value !== COPY.result.missingValue
                      ? `"${row.value}"`
                      : COPY.result.missingValue}
                  </div>
                </div>
                <span
                  className={
                    row.status === "unclear"
                      ? "inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-semibold text-[#92400E]"
                      : "inline-flex items-center gap-1 rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-xs font-semibold text-[#B91C1C]"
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
}
