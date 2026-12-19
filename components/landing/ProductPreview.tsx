import { example, exampleCounts, exampleSegments } from "./example";
import { STATUS } from "./ui";

const R = 52;
const CIRC = 2 * Math.PI * R;

export const bandText = (band: string) =>
  band === "Not ready to quote" ? "text-bad" : band === "Needs answers" ? "text-warn" : "text-ok";

export function ScoreRing({ score, band, size = 132 }: { score: number; band: string; size?: number }) {
  const color = band === "Not ready to quote" ? "var(--color-bad)" : band === "Needs answers" ? "var(--color-warn)" : "var(--color-ok)";
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="60" cy="60" r={R} fill="none" stroke="var(--color-line)" strokeWidth="10" />
        <circle
          cx="60"
          cy="60"
          r={R}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={CIRC}
          strokeDashoffset={CIRC * (1 - score / 100)}
          className="animate-[ring_1.2s_ease-out_both]"
          style={{ ["--ring-from" as string]: `${CIRC}` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-4xl font-bold text-ink">{score}</span>
        <span className="text-xs text-muted">out of 100</span>
      </div>
    </div>
  );
}

/** The hero's product preview: one real review, shown as the three things a freelancer looks at first. */
export function ProductPreview() {
  const qs = example.questions.slice(0, 3);
  return (
    <figure className="relative" aria-labelledby="preview-caption">
      <div className="pointer-events-none absolute -inset-6 -z-10 rounded-[48px] bg-[radial-gradient(closest-side,rgb(139_92_246/0.22),transparent)]" />
      <div className="space-y-3">
        <div className="animate-[rise_.6s_ease-out_both] rounded-3xl border border-line bg-surface p-5 shadow-lift">
          <p className="text-xs font-semibold text-muted">Client message</p>
          <p className="mt-2 text-[15px] leading-relaxed text-ink">
            {exampleSegments.map((s) =>
              s.label ? (
                <mark key={s.key} className={`rounded-sm px-0.5 text-ink ${STATUS[s.label].mark}`}>
                  {s.text}
                </mark>
              ) : (
                <span key={s.key}>{s.text}</span>
              ),
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3">
          <div className="flex animate-[rise_.6s_.15s_ease-out_both] items-center gap-4 rounded-3xl border border-line bg-surface p-5 shadow-lift">
            <ScoreRing score={example.clarityScore} band={example.brief.clarityBand} size={104} />
            <div>
              <p className="text-xs font-semibold text-muted">Clarity Score</p>
              <p className={`mt-1 font-display text-lg font-bold ${bandText(example.brief.clarityBand)}`}>{example.brief.clarityBand}</p>
              <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {exampleCounts.map(({ label, count }) => (
                  <li key={label} className="flex items-center gap-2 text-muted">
                    <span className={`size-2 rounded-full ${STATUS[label].dot}`} />
                    <span className="text-ink">{count}</span> {STATUS[label].word.toLowerCase()}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="animate-[rise_.6s_.3s_ease-out_both] rounded-3xl border border-line bg-surface p-5 shadow-lift">
            <p className="text-xs font-semibold text-muted">Questions to send</p>
            <ol className="mt-2 space-y-2 text-sm text-ink">
              {qs.map((q, i) => (
                <li key={q.id} className="flex gap-2.5">
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-white">{i + 1}</span>
                  <span>{q.question}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
      <figcaption id="preview-caption" className="mt-3 text-xs text-muted">
        Example output on a sample message.
      </figcaption>
    </figure>
  );
}
