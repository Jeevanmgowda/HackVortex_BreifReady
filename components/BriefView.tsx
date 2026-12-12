"use client";

import { memo } from "react";
import { AlertCircle, Check, HelpCircle } from "lucide-react";
import { COPY } from "@/lib/copy";
import type { Brief } from "@/lib/schema";
import { WEBSITE_CHECKLIST } from "@/lib/verify";

interface BriefViewProps {
  brief: Brief;
}

const FIELD_ORDER = new Map<string, number>(
  WEBSITE_CHECKLIST.map((spec, index) => [spec.field, index]),
);

function sortByCanonicalField<T extends { field: string }>(entries: T[]): T[] {
  return [...entries].sort((a, b) => {
    const idxA = FIELD_ORDER.get(a.field) ?? 999;
    const idxB = FIELD_ORDER.get(b.field) ?? 999;
    return idxA - idxB;
  });
}

export const BriefView = memo(function BriefView({ brief }: BriefViewProps) {
  const confirmed = sortByCanonicalField(brief.confirmed);
  const toBeConfirmed = sortByCanonicalField(brief.toBeConfirmed);

  return (
    <div data-testid="brief-view" className="flex flex-col gap-5">
      <div className="rounded-lg border border-border bg-surface p-4 shadow-card">
        <h3 className="text-base font-bold text-text-main">{brief.title}</h3>
        <p className="mt-1 text-xs font-medium text-text-muted">
          Readiness: {brief.clarityBand}
        </p>

        <div className="mt-4">
          <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-status-confirmed">
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Confirmed ({confirmed.length})</span>
          </h4>
          {confirmed.length === 0 ? (
            <p className="mt-2 text-sm text-text-muted">
              No confirmed details yet.
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {confirmed.map((entry) => (
                <li
                  key={entry.field}
                  data-testid={`brief-confirmed-${entry.field}`}
                  className="break-words rounded-lg border border-status-confirmed-border/50 bg-status-confirmed-tint px-3 py-2 text-sm text-text-main"
                >
                  <span className="font-semibold">{entry.title}:</span>{" "}
                  <span>&ldquo;{entry.quote}&rdquo;</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-5">
          <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-status-unclear">
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>To be confirmed ({toBeConfirmed.length})</span>
          </h4>
          {toBeConfirmed.length === 0 ? (
            <p className="mt-2 text-sm text-text-muted">
              Everything in the checklist is confirmed.
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {toBeConfirmed.map((entry) => (
                <li
                  key={entry.field}
                  data-testid={`brief-tbc-${entry.field}`}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-border bg-surface-secondary/70 px-3 py-2 text-sm"
                >
                  <div className="min-w-0 flex-1 break-words">
                    <span className="font-semibold text-text-main">
                      {entry.title}:
                    </span>{" "}
                    <span className="text-text-muted">
                      {entry.quote
                        ? `"${entry.quote}" — ${entry.reason}`
                        : COPY.result.missingValue}
                    </span>
                  </div>
                  <span
                    className={
                      entry.status === "unclear"
                        ? "inline-flex shrink-0 items-center gap-1 rounded-full bg-status-unclear-bg px-2.5 py-0.5 text-xs font-semibold text-status-unclear"
                        : "inline-flex shrink-0 items-center gap-1 rounded-full bg-status-missing-bg px-2.5 py-0.5 text-xs font-semibold text-status-missing"
                    }
                  >
                    {entry.status === "unclear" ? (
                      <HelpCircle className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <AlertCircle className="h-3 w-3" aria-hidden="true" />
                    )}
                    <span>
                      {entry.status === "unclear"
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
    </div>
  );
});
