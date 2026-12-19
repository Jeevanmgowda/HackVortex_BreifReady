"use client";

import { useId, useRef, useState } from "react";
import { submitHybridReview } from "@/lib/rateLimit";
import type { ReviewResponse } from "@/lib/schema";

const MAX = 5000;
type Pair = [string, string];

/** Two client messages side by side, each checked like a full review (AI first, rules if the AI is down). Pick one to review in full. */
export default function CompareDialog({ onUse }: { onUse: (text: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [texts, setTexts] = useState<Pair>(["", ""]);
  const [results, setResults] = useState<[ReviewResponse, ReviewResponse] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function compare() {
    setBusy(true);
    setError("");
    const out = await Promise.all(texts.map((t) => submitHybridReview(t)));
    setBusy(false);
    const failed = out.find((o) => !o.ok);
    if (failed && !failed.ok) return setError(failed.alert.message);
    setResults(out.map((o) => (o.ok ? o.response : null)) as [ReviewResponse, ReviewResponse]);
  }
  const byAi = results?.every((r) => r.modeUsed === "hybrid");

  const count = (r: ReviewResponse, label: string) => r.items.filter((i) => i.label === label).length;
  const verdict =
    results &&
    (results[0].clarityScore === results[1].clarityScore
      ? "Both are equally ready."
      : `Message ${results[0].clarityScore > results[1].clarityScore ? "A" : "B"} is closer to ready to quote.`);

  return (
    <>
      <button
        type="button"
        data-testid="compare-button"
        onClick={() => ref.current?.showModal()}
        className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold text-ink hover:bg-canvas"
      >
        Compare
      </button>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        data-testid="compare-dialog"
        onClick={(e) => e.target === ref.current && ref.current?.close()}
        className="m-auto w-[min(48rem,calc(100vw-2rem))] rounded-[24px] border border-line bg-surface p-0 text-ink shadow-lift backdrop:bg-black/60"
      >
        <div className="space-y-4 p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id={titleId} className="text-xl font-bold">Compare two requests</h2>
              <p className="mt-1 text-sm text-muted">Each message is checked like a full review.</p>
            </div>
            <button
              type="button"
              aria-label="Close compare"
              onClick={() => ref.current?.close()}
              className="-mr-2 -mt-1 inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-canvas hover:text-ink"
            >
              ×
            </button>
          </div>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void compare();
            }}
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {(["A", "B"] as const).map((name, n) => {
                const r = results?.[n];
                return (
                  <div key={name} className="space-y-2">
                    <label htmlFor={`compare-${name}`} className="text-sm font-semibold">Message {name}</label>
                    <textarea
                      id={`compare-${name}`}
                      data-testid={`compare-text-${name}`}
                      value={texts[n]}
                      maxLength={MAX}
                      rows={6}
                      onChange={(e) => {
                        const next: Pair = [...texts];
                        next[n] = e.target.value;
                        setTexts(next);
                        setResults(null);
                      }}
                      className="w-full resize-y rounded-2xl border border-line bg-canvas p-3 text-sm"
                    />
                    {r && (
                      <div data-testid={`compare-result-${name}`} className="space-y-1 rounded-2xl border border-line/70 p-3 text-sm">
                        <p>
                          <span className="font-display text-2xl font-bold">{r.clarityScore}</span>
                          <span className="text-muted"> / 100, {r.brief.clarityBand}</span>
                        </p>
                        <p className="text-muted">
                          {count(r, "missing")} missing, {count(r, "unclear")} unclear
                        </p>
                        <button
                          type="button"
                          data-testid={`compare-use-${name}`}
                          onClick={() => {
                            onUse(texts[n]);
                            ref.current?.close();
                          }}
                          className="min-h-9 cursor-pointer text-sm font-semibold text-link hover:underline"
                        >
                          Review this one
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {verdict && (
              <div role="status">
                <p data-testid="compare-verdict" className="font-semibold">{verdict}</p>
                <p data-testid="compare-mode" className="text-xs text-muted">
                  {byAi ? "Checked by AI." : "AI unavailable: checked with the built-in rules."}
                </p>
              </div>
            )}
            {error && <p role="alert" data-testid="compare-error" className="text-sm text-bad">{error}</p>}
            <button
              type="submit"
              data-testid="compare-submit"
              disabled={busy || !texts[0].trim() || !texts[1].trim()}
              className="inline-flex min-h-11 cursor-pointer items-center rounded-full bg-gradient-to-b from-primary to-primary-hover px-5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? "Checking..." : "Compare"}
            </button>
          </form>
        </div>
      </dialog>
    </>
  );
}
