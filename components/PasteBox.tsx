"use client";

import { AlertCircle, ArrowRight, RotateCcw, Shield } from "lucide-react";
import { COPY, MAX_REQUEST_CHARS, MIN_REQUEST_CHARS } from "@/lib/copy";
import { CharacterCounter } from "./CharacterCounter";

interface PasteBoxProps {
  text: string;
  isLoading: boolean;
  validationError: string | null;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onClear: () => void;
}

export function PasteBox({
  text,
  isLoading,
  validationError,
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
          className="text-xs font-bold uppercase tracking-wider text-[#475569]"
        >
          Original request
        </label>
        <CharacterCounter count={text.length} />
      </div>

      <textarea
        id="client-request-input"
        data-testid="paste-textarea"
        value={text}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={COPY.empty.placeholder}
        rows={10}
        aria-invalid={Boolean(displayError)}
        aria-describedby="privacy-tip request-validation-error"
        className="min-h-[220px] w-full resize-y rounded-lg border border-[#D3E4E1] bg-white p-3.5 text-sm leading-6 text-[#134E4A] placeholder:text-[#475569]/70 focus:border-[#0F766E] focus:outline-none"
      />

      <p
        id="privacy-tip"
        className="flex items-center gap-1.5 text-xs text-[#475569]"
      >
        <Shield className="h-3.5 w-3.5 shrink-0 text-[#0F766E]" aria-hidden="true" />
        <span>{COPY.empty.privacyTip}</span>
      </p>

      {displayError && (
        <div
          id="request-validation-error"
          role="alert"
          data-testid="input-error"
          className="flex items-start gap-2 rounded-lg border border-[#B91C1C]/20 bg-[#FEE2E2] px-3 py-2.5 text-sm text-[#B91C1C]"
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
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#D3E4E1] bg-white px-3.5 text-sm font-medium text-[#475569] transition-colors hover:bg-[#F0FDFA] hover:text-[#134E4A] disabled:opacity-50"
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
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0F766E] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#115E59] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span>{COPY.empty.submitButton}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
