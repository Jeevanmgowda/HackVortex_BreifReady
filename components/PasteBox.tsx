"use client";

import { AlertCircle, ArrowRight, RotateCcw, Shield } from "lucide-react";
import { COPY, MAX_REQUEST_CHARS, MIN_REQUEST_CHARS } from "@/lib/copy";
import { CharacterCounter } from "./CharacterCounter";

interface PasteBoxProps {
  text: string;
  isLoading: boolean;
  validationError: string | null;
  inputRef?: React.RefObject<HTMLTextAreaElement | null>;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onClear: () => void;
}

export function PasteBox({
  text,
  isLoading,
  validationError,
  inputRef,
  onChange,
  onSubmit,
  onClear,
}: PasteBoxProps) {
  const isOverLimit = text.length > MAX_REQUEST_CHARS;
  const trimmedLen = text.trim().length;
  const displayError = isOverLimit ? COPY.errors.tooLong : validationError;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      if (!isOverLimit && !isLoading) {
        onSubmit();
      }
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor="client-request-input"
          className="text-xs font-bold uppercase tracking-wider text-text-muted"
        >
          Original request
        </label>
        <CharacterCounter count={text.length} />
      </div>

      <textarea
        ref={inputRef}
        id="client-request-input"
        data-testid="paste-textarea"
        value={text}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={COPY.empty.placeholder}
        rows={9}
        aria-invalid={Boolean(displayError)}
        aria-describedby="privacy-tip request-validation-error"
        className="min-h-[200px] w-full resize-y rounded-lg border border-border bg-input-bg p-3.5 text-sm leading-6 text-text-main placeholder:text-text-muted/75 focus:border-primary focus:outline-none sm:min-h-[240px]"
      />

      <p
        id="privacy-tip"
        className="flex items-start gap-1.5 text-xs leading-5 text-text-muted sm:items-center"
      >
        <Shield className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary sm:mt-0" aria-hidden="true" />
        <span>{COPY.empty.privacyTip}</span>
      </p>

      {displayError && (
        <div
          id="request-validation-error"
          role="alert"
          data-testid="input-error"
          className="flex items-start gap-2 rounded-lg border border-status-missing-border bg-status-missing-bg px-3 py-2.5 text-sm text-status-missing"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{displayError}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-2">
          {text.length > 0 && (
            <button
              type="button"
              data-testid="clear-request-button"
              onClick={onClear}
              disabled={isLoading}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-border bg-surface px-3.5 text-sm font-medium text-text-muted transition-colors hover:bg-surface-secondary hover:text-text-main disabled:opacity-50"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>{COPY.empty.clearButton}</span>
            </button>
          )}
        </div>

        <button
          type="button"
          data-testid="review-request-button"
          onClick={onSubmit}
          disabled={isLoading || isOverLimit}
          aria-disabled={isLoading || isOverLimit || trimmedLen < MIN_REQUEST_CHARS ? undefined : false}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
        >
          <span>{COPY.empty.submitButton}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
