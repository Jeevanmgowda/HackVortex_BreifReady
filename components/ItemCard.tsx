"use client";

import { memo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  HelpCircle,
  Pencil,
  Trash2,
} from "lucide-react";
import { COPY } from "@/lib/copy";
import type { Item } from "@/lib/schema";
import { cn } from "@/lib/utils";
import { CHECKLIST_SPEC_BY_FIELD } from "@/lib/verify";
import { ItemEditor } from "./ItemEditor";

interface ItemCardProps {
  item: Item;
  originalText: string;
  isActive: boolean;
  onFocusOrHover: (id: string | null) => void;
  onUpdate: (id: string, patch: Partial<Item>) => void;
  onAccept: (id: string) => void;
  onDelete: (id: string) => void;
}

const BADGE_STYLES = {
  confirmed: {
    className: "bg-status-confirmed-bg text-status-confirmed",
    text: COPY.result.badges.confirmed,
    Icon: Check,
  },
  unclear: {
    className: "bg-status-unclear-bg text-status-unclear",
    text: COPY.result.badges.unclear,
    Icon: HelpCircle,
  },
  missing: {
    className: "bg-status-missing-bg text-status-missing",
    text: COPY.result.badges.missing,
    Icon: AlertCircle,
  },
} as const;

export const ItemCard = memo(function ItemCard({
  item,
  originalText,
  isActive,
  onFocusOrHover,
  onUpdate,
  onAccept,
  onDelete,
}: ItemCardProps) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <ItemEditor
        item={item}
        originalText={originalText}
        onSave={(patch) => {
          onUpdate(item.id, patch);
          setEditing(false);
        }}
        onCancel={() => setEditing(false)}
      />
    );
  }

  const badge = BADGE_STYLES[item.label];
  const BadgeIcon = badge.Icon;
  const fieldTitle = CHECKLIST_SPEC_BY_FIELD[item.field]?.title ?? item.field;

  return (
    <article
      data-testid={`item-card-${item.id}`}
      tabIndex={0}
      onMouseEnter={() => {
        if (item.quote) onFocusOrHover(item.id);
      }}
      onMouseLeave={() => onFocusOrHover(null)}
      onFocus={() => {
        if (item.quote) onFocusOrHover(item.id);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          onFocusOrHover(null);
        }
      }}
      className={cn(
        "rounded-lg border bg-surface p-4 shadow-card transition-shadow",
        isActive
          ? "border-primary ring-2 ring-primary/30"
          : "border-border hover:border-primary/60",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            data-testid={`item-badge-${item.id}`}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold",
              badge.className,
            )}
          >
            <BadgeIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{badge.text}</span>
          </span>

          <h3 className="text-sm font-semibold text-text-main">
            {fieldTitle}
          </h3>

          {item.needsReview && (
            <span
              data-testid={`needs-review-badge-${item.id}`}
              className="inline-flex items-center gap-1 rounded-full bg-status-unclear-bg px-2.5 py-0.5 text-xs font-semibold text-status-unclear"
            >
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{COPY.needsReview.badge}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            data-testid={`edit-item-${item.id}`}
            aria-label={`Edit ${fieldTitle}`}
            onClick={() => setEditing(true)}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-lg px-2.5 text-xs font-medium text-text-muted transition-colors hover:bg-surface-secondary hover:text-text-main"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{COPY.needsReview.editButton}</span>
          </button>
          <button
            type="button"
            data-testid={`delete-item-${item.id}`}
            aria-label={`Delete ${fieldTitle}`}
            onClick={() => onDelete(item.id)}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-status-missing-bg hover:text-status-missing"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="mt-2 space-y-1.5 text-sm">
        <p className="font-medium text-text-main break-words">
          {item.quote ? (
            <span>&ldquo;{item.quote}&rdquo;</span>
          ) : (
            <span className="text-text-muted">{COPY.result.missingValue}</span>
          )}
        </p>
        <p className="text-xs leading-5 text-text-muted">{item.reason}</p>
      </div>

      {item.needsReview && (
        <div
          data-testid={`needs-review-panel-${item.id}`}
          className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-status-unclear-border bg-status-unclear-tint px-3 py-2 text-xs text-status-unclear"
        >
          <span>{COPY.needsReview.explanation}</span>
          <button
            type="button"
            data-testid={`accept-item-${item.id}`}
            onClick={() => onAccept(item.id)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#92400E] px-3 text-xs font-semibold text-white hover:bg-[#78350F] dark:bg-[#F59E0B] dark:text-[#0B1220] dark:hover:bg-[#FBBF24]"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{COPY.needsReview.acceptButton}</span>
          </button>
        </div>
      )}
    </article>
  );
});
