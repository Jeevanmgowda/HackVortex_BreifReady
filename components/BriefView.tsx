"use client";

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

export function BriefView({ brief }: BriefViewProps) {
  const confirmed = sortByCanonicalField(brief.confirmed);
  const toBeConfirmed = sortByCanonicalField(brief.toBeConfirmed);

  return (
    <div data-testid="brief-view" className="flex flex-col gap-5">
      <div className="rounded-lg border border-[#D3E4E1] bg-white p-4">
        <h3 className="text-base font-bold text-[#134E4A]">{brief.title}</h3>
        <p className="mt-1 text-xs font-medium text-[#475569]">
          Readiness: {brief.clarityBand}
        </p>

        <div className="mt-4">
          <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#15803D]">
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Confirmed ({confirmed.length})</span>
          </h4>
          {confirmed.length === 0 ? (
            <p className="mt-2 text-sm text-[#475569]">
              No confirmed details yet.
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {confirmed.map((entry) => (
                <li
                  key={entry.field}
                  data-testid={`brief-confirmed-${entry.field}`}
                  className="rounded-lg border border-[#D3E4E1] bg-[#DCFCE7]/35 px-3 py-2 text-sm text-[#134E4A]"
                >
                  <span className="font-semibold">{entry.title}:</span>{" "}
                  <span>&ldquo;{entry.quote}&rdquo;</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-5">
          <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#92400E]">
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>To be confirmed ({toBeConfirmed.length})</span>
          </h4>
          {toBeConfirmed.length === 0 ? (
            <p className="mt-2 text-sm text-[#475569]">
              Everything in the checklist is confirmed.
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {toBeConfirmed.map((entry) => (
                <li
                  key={entry.field}
                  data-testid={`brief-tbc-${entry.field}`}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-[#D3E4E1] bg-[#F0FDFA]/50 px-3 py-2 text-sm"
                >
                  <div>
                    <span className="font-semibold text-[#134E4A]">
                      {entry.title}:
                    </span>{" "}
                    <span className="text-[#475569]">
                      {entry.quote
                        ? `"${entry.quote}" — ${entry.reason}`
                        : COPY.result.missingValue}
                    </span>
                  </div>
                  <span
                    className={
                      entry.status === "unclear"
                        ? "inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-semibold text-[#92400E]"
                        : "inline-flex items-center gap-1 rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-xs font-semibold text-[#B91C1C]"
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
}
