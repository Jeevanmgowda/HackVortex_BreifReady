"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, FileText } from "lucide-react";
import samplesData from "@/data/samples.json";
import { COPY } from "@/lib/copy";
import { cn } from "@/lib/utils";

interface SampleItem {
  id: string;
  title: string;
  source: string;
  text: string;
}

interface SampleSelectorProps {
  onSelect: (sampleText: string) => void;
}

const SAMPLES: readonly SampleItem[] = samplesData.samples;

export function SampleSelector({ onSelect }: SampleSelectorProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        data-testid="sample-selector-button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-text-main transition-colors hover:bg-surface-secondary sm:gap-2 sm:px-3.5 sm:text-sm"
      >
        <span className="whitespace-nowrap">{COPY.header.samplesMenu}</span>
        <ChevronDown
          className={cn(
            "h-4 w-4 text-text-muted transition-transform",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Sample client requests"
          data-testid="sample-selector-menu"
          className="absolute right-0 z-30 mt-2 w-[min(18rem,calc(100vw-1.5rem))] rounded-lg border border-border bg-surface-elevated p-1.5 shadow-lg sm:w-80"
        >
          {SAMPLES.map((sample) => (
            <button
              key={sample.id}
              type="button"
              role="option"
              aria-selected={false}
              data-testid={`sample-option-${sample.id}`}
              onClick={() => {
                onSelect(sample.text);
                setOpen(false);
              }}
              className="flex min-h-[44px] w-full items-start gap-2.5 rounded-md px-3 py-2 text-left transition-colors hover:bg-surface-secondary"
            >
              <FileText
                className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-text-main">
                  {sample.title}
                </div>
                <div className="truncate text-xs text-text-muted">
                  {sample.text}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
