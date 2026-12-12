"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import type { Field, Item, Label } from "@/lib/schema";
import { CHECKLIST_SPEC_BY_FIELD, WEBSITE_CHECKLIST } from "@/lib/verify";

interface ItemEditorProps {
  item?: Item;
  originalText: string;
  onSave: (patch: {
    field: Field;
    label: Label;
    quote: string | null;
    reason: string;
    question: string | null;
  }) => void;
  onCancel: () => void;
}

export function ItemEditor({
  item,
  originalText,
  onSave,
  onCancel,
}: ItemEditorProps) {
  const [field, setField] = useState<Field>(item?.field ?? "scope");
  const [label, setLabel] = useState<Label>(item?.label ?? "confirmed");
  const [quote, setQuote] = useState<string>(item?.quote ?? "");
  const [reason, setReason] = useState<string>(item?.reason ?? "");
  const [question, setQuestion] = useState<string>(item?.question ?? "");

  const isQuoteMatched =
    label === "missing" ||
    (quote.trim().length > 0 && originalText.includes(quote.trim()));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanQuote = label === "missing" ? null : quote.trim() || null;
    const spec = CHECKLIST_SPEC_BY_FIELD[field];
    onSave({
      field,
      label,
      quote: cleanQuote,
      reason: (reason.trim() || "Updated during review.").slice(0, 160),
      question:
        label === "confirmed"
          ? null
          : (question.trim() || spec?.defaultQuestion || null)?.slice(0, 200) ??
            null,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      data-testid={item ? `item-editor-${item.id}` : "item-editor-new"}
      className="flex flex-col gap-3 rounded-lg border border-primary/40 bg-surface-secondary p-4 shadow-card"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {!item ? (
          <label className="flex flex-col gap-1 text-xs font-semibold text-text-main">
            <span>Checklist field</span>
            <select
              data-testid="editor-field-select"
              value={field}
              onChange={(e) => setField(e.target.value as Field)}
              className="min-h-[44px] rounded-lg border border-border bg-input-bg px-3 text-sm font-normal text-text-main"
            >
              {WEBSITE_CHECKLIST.map((spec) => (
                <option key={spec.field} value={spec.field}>
                  {spec.title}
                </option>
              ))}
              <option value="other">Other</option>
            </select>
          </label>
        ) : (
          <div className="flex flex-col justify-center">
            <span className="text-xs font-semibold uppercase tracking-wide text-text-muted">
              Field
            </span>
            <span className="text-sm font-semibold text-text-main">
              {CHECKLIST_SPEC_BY_FIELD[item.field]?.title ?? item.field}
            </span>
          </div>
        )}

        <label className="flex flex-col gap-1 text-xs font-semibold text-text-main">
          <span>Status label</span>
          <select
            data-testid="editor-label-select"
            value={label}
            onChange={(e) => setLabel(e.target.value as Label)}
            className="min-h-[44px] rounded-lg border border-border bg-input-bg px-3 text-sm font-normal text-text-main"
          >
            <option value="confirmed">Confirmed</option>
            <option value="unclear">Unclear</option>
            <option value="missing">Missing</option>
          </select>
        </label>
      </div>

      {label !== "missing" && (
        <label className="flex flex-col gap-1 text-xs font-semibold text-text-main">
          <span>Exact quote from request</span>
          <input
            type="text"
            data-testid="editor-quote-input"
            value={quote}
            onChange={(e) => setQuote(e.target.value)}
            placeholder="Paste exact wording from the request"
            className="min-h-[44px] rounded-lg border border-border bg-input-bg px-3 text-sm font-normal text-text-main placeholder:text-text-muted/70"
          />
          {!isQuoteMatched && (
            <span className="text-xs font-normal text-status-unclear">
              This wording does not match the request verbatim — saving will mark
              it as Needs review.
            </span>
          )}
        </label>
      )}

      <label className="flex flex-col gap-1 text-xs font-semibold text-text-main">
        <span>Reason / note</span>
        <input
          type="text"
          maxLength={160}
          data-testid="editor-reason-input"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Why is this confirmed, unclear, or missing?"
          className="min-h-[44px] rounded-lg border border-border bg-input-bg px-3 text-sm font-normal text-text-main placeholder:text-text-muted/70"
        />
      </label>

      {label !== "confirmed" && (
        <label className="flex flex-col gap-1 text-xs font-semibold text-text-main">
          <span>Follow-up question</span>
          <input
            type="text"
            maxLength={200}
            data-testid="editor-question-input"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Question for the client"
            className="min-h-[44px] rounded-lg border border-border bg-input-bg px-3 text-sm font-normal text-text-main placeholder:text-text-muted/70"
          />
        </label>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        <button
          type="button"
          data-testid="editor-cancel-button"
          onClick={onCancel}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-border bg-surface px-3.5 text-sm font-medium text-text-muted hover:bg-surface-elevated hover:text-text-main"
        >
          <X className="h-4 w-4" aria-hidden="true" />
          <span>Cancel</span>
        </button>
        <button
          type="submit"
          data-testid="editor-save-button"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-fg hover:bg-primary-hover"
        >
          <Check className="h-4 w-4" aria-hidden="true" />
          <span>Save</span>
        </button>
      </div>
    </form>
  );
}
