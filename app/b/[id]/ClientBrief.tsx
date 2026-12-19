"use client";

import Link from "next/link";
import { use, useEffect, useRef, useState } from "react";
import { MAX_ANSWER, type PublicBrief } from "@/lib/briefLink";
import { formatRateLimitError } from "@/lib/rateLimit";
import type { Field } from "@/lib/schema";
import { checklistFor } from "@/lib/verify";

type State = { kind: "loading" } | { kind: "gone"; message: string } | { kind: "ready"; brief: PublicBrief };

const btn =
  "inline-flex min-h-11 items-center justify-center rounded-full px-5 text-sm font-semibold transition-colors active:translate-y-px disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed";
const primary = `${btn} bg-gradient-to-b from-primary to-primary-hover text-white shadow-soft hover:bg-primary-hover`;
const card = "rounded-2xl border border-line/70 bg-surface p-4 sm:p-5";

const date = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

async function call(url: string, init?: RequestInit): Promise<{ ok: true; brief: PublicBrief } | { ok: false; status: number; message: string }> {
  try {
    const res = await fetch(url, { ...init, headers: { "content-type": "application/json" }, cache: "no-store" });
    const json = await res.json().catch(() => ({}));
    if (res.ok) return { ok: true, brief: json as PublicBrief };
    if (res.status === 429) {
      return { ok: false, status: 429, message: formatRateLimitError(res.headers.get("Retry-After")).message };
    }
    return { ok: false, status: res.status, message: json.message ?? "Something went wrong. Try again." };
  } catch {
    return { ok: false, status: 0, message: "Couldn't reach BriefReady. Check your connection and try again." };
  }
}

export default function ClientBrief({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const api = `/api/briefs/${id}`;
  const [state, setState] = useState<State>({ kind: "loading" });
  const [drafts, setDrafts] = useState<Partial<Record<Field, string>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const inFlightRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    void call(api).then((r) => {
      if (cancelled) return;
      setState(r.ok ? { kind: "ready", brief: r.brief } : { kind: "gone", message: r.status === 404 ? "" : r.message });
    });
    return () => {
      cancelled = true;
    };
  }, [api]);

  function apply(r: Awaited<ReturnType<typeof call>>, success: string) {
    if (r.ok) {
      setState({ kind: "ready", brief: r.brief });
      setNotice(success);
      setError("");
    } else if (r.status === 404) {
      setState({ kind: "gone", message: "" });
    } else {
      setError(r.message);
    }
  }

  async function sendAnswers(e: React.FormEvent) {
    e.preventDefault();
    if (inFlightRef.current) return;
    const answers = Object.entries(drafts)
      .map(([field, answer]) => ({ field, answer: (answer ?? "").trim() }))
      .filter((a) => a.answer);
    if (!answers.length) return setError("Write at least one answer first.");
    inFlightRef.current = true;
    setBusy(true);
    try {
      const r = await call(`${api}/answers`, { method: "POST", body: JSON.stringify({ answers }) });
      if (r.ok) setDrafts({});
      apply(r, `Thanks, ${answers.length === 1 ? "your answer was" : `${answers.length} answers were`} added to the brief.`);
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  }

  async function approve() {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(true);
    try {
      apply(await call(`${api}/approve`, { method: "POST" }), "Brief approved. Your freelancer can see it now.");
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  }

  async function remove() {
    if (inFlightRef.current) return;
    if (!window.confirm("Delete this brief and all your answers? This can't be undone.")) return;
    inFlightRef.current = true;
    setBusy(true);
    try {
      const r = await fetch(api, { method: "DELETE" }).catch(() => null);
      if (r && (r.status === 204 || r.status === 404)) setState({ kind: "gone", message: "The brief and your answers were deleted." });
      else if (r?.status === 429) setError(formatRateLimitError(r.headers.get("Retry-After")).message);
      else setError("Couldn't delete the brief. Try again.");
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 py-8 sm:px-6">
      <header className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- tiny static SVG */}
        <img src="/logo.svg" alt="" width={32} height={32} />
        <span className="font-extrabold text-ink">BriefReady</span>
      </header>

      {state.kind === "loading" && <p className="text-muted" role="status">Loading the brief…</p>}

      {state.kind === "gone" && (
        <section data-testid="link-gone" className={`${card} space-y-3 text-center`}>
          <h1 className="text-xl font-extrabold text-ink">{state.message || "This link has expired or was deleted"}</h1>
          {!state.message && (
            <p className="text-muted">Links last 14 days. Ask your freelancer to send a new one if you still need it.</p>
          )}
          {state.message && <p className="text-muted">Nothing from this brief is stored any more.</p>}
          <Link href="/" className="inline-flex min-h-11 items-center text-sm font-semibold text-link underline">What is BriefReady?</Link>
        </section>
      )}

      {state.kind === "ready" && <BriefView brief={state.brief} />}

      {state.kind === "ready" && (
        <>
          {notice && <p role="status" data-testid="client-notice" className="print:hidden rounded-2xl bg-ok-bg px-4 py-2.5 text-sm text-ok">{notice}</p>}
          {error && <p role="alert" data-testid="client-error" className="rounded-2xl bg-bad-bg px-4 py-2.5 text-sm text-bad">{error}</p>}

          {!state.brief.approvedAt && (
            <Questions brief={state.brief} drafts={drafts} setDrafts={setDrafts} busy={busy} onSubmit={sendAnswers} />
          )}

          {!state.brief.approvedAt && (
            <section className={`${card} space-y-3`}>
              <h2 className="font-bold text-ink">Approve the brief</h2>
              <p className="text-sm text-muted">
                {state.brief.canApprove
                  ? "Everything has an answer. Approving fixes the brief as it is now, with today's date, so you both work from the same version."
                  : "You can approve once every question above has an answer."}
              </p>
              <button type="button" data-testid="approve-button" className={primary} disabled={busy || !state.brief.canApprove} onClick={() => void approve()}>
                {busy && state.brief.canApprove ? "Approving..." : "Approve brief"}
              </button>
            </section>
          )}

          {state.brief.approvedAt && (
            <button type="button" data-testid="save-pdf" className={`${primary} self-start print:hidden`} onClick={() => window.print()}>
              Save as PDF
            </button>
          )}

          <Record brief={state.brief} />

          <p className="text-center text-xs text-muted print:hidden">
            Link valid until {date(state.brief.expiresAt)}. Emails and phone numbers are removed before anything is saved.{" "}
            <button type="button" data-testid="delete-brief" onClick={() => void remove()} disabled={busy} className="inline-flex min-h-11 cursor-pointer items-center px-2 font-semibold text-bad underline">
              Delete this brief
            </button>
          </p>
        </>
      )}
    </main>
  );
}

function BriefView({ brief }: { brief: PublicBrief }) {
  return (
    <section className={`${card} space-y-3`}>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">From your freelancer, via BriefReady</p>
        <h1 className="text-2xl font-extrabold text-ink">Your project brief</h1>
      </div>
      {brief.approvedAt ? (
        <p data-testid="approved-banner" className="rounded-2xl bg-ok-bg px-4 py-2.5 text-sm font-semibold text-ok">
          Approved on {date(brief.approvedAt)}
        </p>
      ) : (
        <p className="text-sm text-muted">
          Your freelancer has a few questions before they can quote. Answer in your own words: there are no wrong answers, and
          &ldquo;not sure yet&rdquo; is fine.
        </p>
      )}
      {brief.confirmed.length > 0 && (
        <div>
          <h2 className="text-sm font-bold text-ink">{brief.approvedAt ? "Agreed brief" : "Agreed so far"}</h2>
          <ul className="mt-2 space-y-1.5">
            {brief.confirmed.map((c) => (
              <li key={c.field} className="text-sm">
                <span className="font-semibold text-ink">{c.title}:</span> <q className="text-muted">{c.quote}</q>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function Questions({
  brief,
  drafts,
  setDrafts,
  busy,
  onSubmit,
}: {
  brief: PublicBrief;
  drafts: Partial<Record<Field, string>>;
  setDrafts: (d: Partial<Record<Field, string>>) => void;
  busy: boolean;
  onSubmit: (e: React.FormEvent) => void;
}) {
  if (!brief.questions.length) return null;
  const last = new Map(brief.answers.map((a) => [a.field, a.answer]));
  const left = brief.questions.filter((q) => !q.answered).length;
  const total = brief.questions.length;
  return (
    <form onSubmit={onSubmit} className="space-y-3" data-testid="client-questions">
      <h2 className="font-bold text-ink" data-testid="questions-left">
        {left ? `${left} of ${total} ${total === 1 ? "question" : "questions"} left` : "All answered. Add detail below or approve."}
      </h2>
      <div className="h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <div className="h-full rounded-full bg-ok transition-[width]" style={{ width: `${((total - left) / (total || 1)) * 100}%` }} />
      </div>
      {brief.questions.map((q, n) => {
        const value = drafts[q.field] ?? "";
        const inputId = `answer-${q.field}`;
        return (
          <div key={q.field} className={`${card} space-y-2`} data-testid={`question-${q.field}`}>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">
              {n + 1}. {q.title}
            </p>
            <label htmlFor={inputId} className="block font-semibold text-ink">
              {q.question}
            </label>
            {q.answered && last.has(q.field) && (
              <p className="rounded-xl bg-warn-bg px-3 py-2 text-sm text-warn">
                You said <q>{last.get(q.field)}</q>. Could you be a bit more specific?
              </p>
            )}
            <textarea
              id={inputId}
              value={value}
              maxLength={MAX_ANSWER}
              rows={2}
              onChange={(e) => setDrafts({ ...drafts, [q.field]: e.target.value })}
              className="w-full resize-y rounded-2xl border border-line bg-surface p-3 text-base leading-relaxed text-ink focus:border-primary focus:outline-none"
            />
            <p className="text-right text-xs text-muted">
              {value.length} / {MAX_ANSWER}
            </p>
          </div>
        );
      })}
      <button type="submit" data-testid="send-answers" className={`${primary} w-full sm:w-auto`} disabled={busy}>
        {busy ? "Sending..." : "Send answers"}
      </button>
    </form>
  );
}

function Record({ brief }: { brief: PublicBrief }) {
  if (!brief.answers.length) return null;
  const { byField } = checklistFor(brief.projectType);
  return (
    // Open once approved, so the printed PDF includes every answer and its date.
    <details className={card} data-testid="answer-record" open={Boolean(brief.approvedAt)}>
      <summary className="cursor-pointer font-bold text-ink">Your answers ({brief.answers.length})</summary>
      <ol className="mt-3 space-y-3">
        {brief.answers.map((a, i) => (
          <li key={i} className="text-sm">
            <p className="text-muted">
              <span className="font-semibold text-ink">{byField[a.field]?.title ?? a.field}:</span> {a.question}
            </p>
            <p className="text-ink">
              <q>{a.answer}</q> <span className="text-xs text-muted">· {date(a.at)}</span>
            </p>
          </li>
        ))}
      </ol>
    </details>
  );
}
