"use client";

import { readSettings } from "@/lib/settings";

import { useEffect, useId, useRef, useState } from "react";
import { reviewWithAnswers, type PublicBrief } from "@/lib/briefLink";
import { formatRateLimitError } from "@/lib/rateLimit";
import type { Field, ReviewResponse } from "@/lib/schema";
import { changeRequest, type ScopeFlag, type ScopeTone } from "@/lib/scopeCheck";
import { checklistFor } from "@/lib/verify";

const MAX_SCOPE_MESSAGE = 5000;
const POLL_INTERVAL_MS = 15_000;

const btn =
  "inline-flex min-h-11 items-center justify-center rounded-full px-5 text-sm font-semibold transition-colors active:translate-y-px disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed";
const primary = `${btn} bg-gradient-to-b from-primary to-primary-hover text-white shadow-soft hover:bg-primary-hover`;
const secondary = `${btn} border border-line bg-surface text-ink hover:bg-canvas`;

type SavedLink = { text: string; id: string; url: string; expiresAt: string };
const LINK_KEY = "briefready-client-link";

// The client may answer hours later, after a refresh: keep the link for the request it was made from.
function savedLink(text: string): Omit<SavedLink, "text"> | null {
  try {
    const s = JSON.parse(localStorage.getItem(LINK_KEY) ?? "null") as SavedLink | null;
    return s && s.text === text && Date.parse(s.expiresAt) > Date.now() ? { id: s.id, url: s.url, expiresAt: s.expiresAt } : null;
  } catch {
    return null;
  }
}

function storeLink(link: SavedLink | null) {
  try {
    if (link) localStorage.setItem(LINK_KEY, JSON.stringify(link));
    else localStorage.removeItem(LINK_KEY);
  } catch {}
}

// wa.me with no number lets the builder pick the client's chat; the text is prefilled, nothing is sent until they press send.
export const whatsappHref = (url: string) =>
  `https://wa.me/?text=${encodeURIComponent(`Hi! I've put your project brief together. Please answer the few open questions and approve it here, so we both work from the same plan: ${url}`)}`;

// A nudge when the client goes quiet: how many questions are still open, and the same link.
export const reminderHref = (url: string, left: number) =>
  `https://wa.me/?text=${encodeURIComponent(
    left > 0
      ? `Hi! A quick reminder: ${left} ${left === 1 ? "question is" : "questions are"} still open on your project brief. It takes a couple of minutes: ${url}`
      : `Hi! All your answers are in, thank you. Please take a last look and approve the brief here: ${url}`,
  )}`;

const date = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

type ScopeSource = { briefId: string } | { brief: { projectType: ReviewResponse["projectType"]; confirmed: { field: Field; quote: string }[] } };

export const briefSource = (review: ReviewResponse): ScopeSource => ({
  brief: { projectType: review.projectType, confirmed: review.brief.confirmed.map(({ field, quote }) => ({ field, quote })) },
});

/** After approval: paste the client's next message to see what is outside the approved brief, and a reply asking about cost and time. */
export function ScopeCheck({ source, heading }: { source: ScopeSource; heading: string }) {
  const id = useId();
  const [text, setText] = useState("");
  const [flags, setFlags] = useState<ScopeFlag[] | null>(null);
  // Shown only after a review on the client, so reading the saved default here cannot mismatch the server render.
  const [tone, setTone] = useState<ScopeTone>(() => readSettings().tone);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState("");
  const [error, setError] = useState("");
  const inFlightRef = useRef(false);
  const draft = flags?.length ? changeRequest(flags, tone) : "";
  const newFlags = flags ? flags.filter((f) => f.kind === "new") : [];
  const changedFlags = flags ? flags.filter((f) => f.kind === "changed") : [];

  async function check() {
    if (inFlightRef.current) return;
    setError("");
    setCopied("");
    if (!text.trim()) {
      setError("Paste the client's new message before checking.");
      return;
    }
    if (text.length > MAX_SCOPE_MESSAGE) {
      setError("This message is over 5,000 characters. Shorten it and try again.");
      return;
    }

    inFlightRef.current = true;
    setBusy(true);
    try {
      const res = await fetch("/api/scope-check", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...source, message: text }),
      });
      if (res.status === 429) {
        setError(formatRateLimitError(res.headers.get("Retry-After")).message);
        return;
      }
      const json = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(json.flags)) {
        setFlags(json.flags as ScopeFlag[]);
      } else {
        // Keep existing results and user input intact on API error.
        setError(typeof json.message === "string" ? json.message : "Couldn't check the message. Try again.");
      }
    } catch {
      setError("Couldn't reach BriefReady. Check your connection and try again.");
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  }

  async function copy() {
    if (!draft) return;
    try {
      await navigator.clipboard.writeText(draft);
      setCopied("Change request copied");
    } catch {
      setCopied("Select the message and copy it");
    }
  }

  return (
    <div data-testid="scope-check" className="space-y-3">
      <h4 className="text-sm font-semibold text-ink">{heading}</h4>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={`${id}-msg`} className="block text-sm text-muted">
          Paste the client&apos;s next message after approval. BriefReady flags anything new or changed from the approved brief, in their words.
        </label>
        <span
          data-testid="scope-counter"
          className={`shrink-0 text-xs ${text.length > MAX_SCOPE_MESSAGE ? "font-semibold text-bad" : "text-muted"}`}
        >
          {text.length} / {MAX_SCOPE_MESSAGE}
        </span>
      </div>
      <textarea
        id={`${id}-msg`}
        data-testid="scope-message"
        value={text}
        rows={3}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-err` : undefined}
        onChange={(e) => {
          setText(e.target.value);
          if (error) setError("");
        }}
        className="w-full rounded-xl border border-line bg-surface p-3 text-base leading-relaxed text-ink sm:text-sm"
      />
      <button
        type="button"
        data-testid="scope-submit"
        className={primary}
        disabled={busy || text.length > MAX_SCOPE_MESSAGE}
        onClick={() => void check()}
      >
        {busy ? "Checking..." : "Check for scope changes"}
      </button>
      {error && (
        <p id={`${id}-err`} role="alert" data-testid="scope-error" className="rounded-2xl bg-bad-bg px-3.5 py-2 text-sm text-bad">
          {error}
        </p>
      )}
      <div role="status" data-testid="scope-result" className="space-y-3 text-sm">
        {flags?.length === 0 && (
          <p className="rounded-xl bg-ok-bg px-3.5 py-2.5 text-ok">
            No new requests found. This message stays inside the approved brief.
          </p>
        )}
        {flags && flags.length > 0 && (
          <>
            {newFlags.length > 0 && (
              <section aria-labelledby={`${id}-new`} data-testid="scope-new-section" className="space-y-1.5">
                <h5 id={`${id}-new`} className="text-xs font-semibold uppercase tracking-wide text-warn">
                  New ({newFlags.length})
                </h5>
                <ul className="space-y-1.5">
                  {newFlags.map((f, i) => (
                    <li key={`${f.field}-${i}`} className="rounded-xl border border-line bg-surface p-2.5">
                      <span className="mr-2 rounded-full bg-warn-bg px-2 py-0.5 text-xs font-semibold text-warn">New</span>
                      <span className="font-semibold text-ink">{f.title}</span>: <q className="text-ink">{f.quote}</q>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {changedFlags.length > 0 && (
              <section aria-labelledby={`${id}-changed`} data-testid="scope-changed-section" className="space-y-1.5">
                <h5 id={`${id}-changed`} className="text-xs font-semibold uppercase tracking-wide text-bad">
                  Changed ({changedFlags.length})
                </h5>
                <ul className="space-y-1.5">
                  {changedFlags.map((f, i) => (
                    <li key={`${f.field}-${i}`} className="rounded-xl border border-line bg-surface p-2.5">
                      <span className="mr-2 rounded-full bg-bad-bg px-2 py-0.5 text-xs font-semibold text-bad">Changed</span>
                      <span className="font-semibold text-ink">{f.title}</span>: <q className="text-ink">{f.quote}</q>
                      {f.agreed && <span className="mt-1 block text-xs text-muted">Agreed: &ldquo;{f.agreed}&rdquo;</span>}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {draft && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="font-semibold text-ink">Change request to send</span>
                  <div role="group" aria-label="Change request tone" className="flex rounded-full bg-canvas p-1 ring-1 ring-line">
                    {(["friendly", "formal", "whatsapp"] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        data-testid={`scope-tone-${t}`}
                        aria-pressed={tone === t}
                        onClick={() => setTone(t)}
                        className={`min-h-11 cursor-pointer rounded-full px-3 text-xs font-semibold ${tone === t ? "bg-primary text-white" : "text-ink"}`}
                      >
                        {{ friendly: "Friendly", formal: "Formal", whatsapp: "WhatsApp" }[t]}
                      </button>
                    ))}
                  </div>
                </div>
                <pre data-testid="scope-draft" className="whitespace-pre-wrap rounded-xl border border-line bg-surface p-3 font-sans text-sm text-ink">{draft}</pre>
                <button type="button" data-testid="scope-copy" className={secondary} onClick={() => void copy()}>
                  Copy change request
                </button>
                {copied && <p className="text-ok">{copied}</p>}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** The builder sends the client one link; the client answers there and approves. */
export function ClientLinkPanel({
  text,
  review,
  onAnswers,
  onApproved,
}: {
  text: string;
  review: ReviewResponse;
  /** Called with the review updated by the client's answers, each time new ones arrive. */
  onAnswers?: (updated: ReviewResponse, answersText: string, silentToast?: boolean) => void;
  /** Called when a pending link transitions to approved during live polling or manual refresh. */
  onApproved?: () => void;
}) {
  // The review as it was when this link was made: answers are always merged onto it, never onto an already-updated one.
  const [base] = useState(review);
  const applied = useRef(0);
  const createInFlightRef = useRef(false);
  const refreshInFlightRef = useRef(false);
  const deleteInFlightRef = useRef(false);
  const suppressNextAnswersToastRef = useRef(false);
  const statusRef = useRef<PublicBrief | null>(null);
  const onApprovedRef = useRef(onApproved);
  useEffect(() => {
    onApprovedRef.current = onApproved;
  }, [onApproved]);
  const [consent, setConsent] = useState(false);
  const [link, setLinkState] = useState(() => savedLink(text));
  const setLink = (l: Omit<SavedLink, "text"> | null) => {
    setLinkState(l);
    storeLink(l && { text, ...l });
  };
  const [status, setStatusState] = useState<PublicBrief | null>(null);
  const setStatus = (next: PublicBrief | null) => {
    statusRef.current = next;
    setStatusState(next);
  };
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const { byField } = checklistFor(review.projectType);

  const applyFetchedStatusRef = useRef((next: PublicBrief) => {
    const prev = statusRef.current;
    const transitionedToApproved = prev !== null && !prev.approvedAt && Boolean(next.approvedAt);
    statusRef.current = next;
    setStatusState(next);
    setError("");
    if (transitionedToApproved) {
      suppressNextAnswersToastRef.current = true;
      setMessage("Client approved the brief");
      onApprovedRef.current?.();
    }
  });

  const applyFetchedStatus = (next: PublicBrief) => applyFetchedStatusRef.current(next);

  async function create() {
    if (createInFlightRef.current) return;
    createInFlightRef.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/briefs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, review, consent }),
      });
      if (res.status === 429) {
        setError(formatRateLimitError(res.headers.get("Retry-After")).message);
        return;
      }
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.message ?? "Couldn't create the link. Try again.");
      } else {
        setLink({ id: json.id, url: `${window.location.origin}${json.path}`, expiresAt: json.expiresAt });
        setMessage("Client link created. Share it or copy the link below.");
      }
    } catch {
      setError("Couldn't reach BriefReady. Check your connection and try again.");
    } finally {
      createInFlightRef.current = false;
      setBusy(false);
    }
  }

  async function copyLink() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.url);
      setMessage("Link copied");
    } catch {
      setMessage("Select the link and copy it by hand.");
    }
  }

  async function refresh() {
    if (!link || refreshInFlightRef.current) return;
    refreshInFlightRef.current = true;
    setBusy(true);
    try {
      const res = await fetch(`/api/briefs/${link.id}`, { cache: "no-store" }).catch(() => null);
      if (res?.ok) {
        applyFetchedStatus((await res.json()) as PublicBrief);
      } else if (res?.status === 404) {
        setLink(null);
        setStatus(null);
        setError("The link expired or was deleted. Create a new one if you need it.");
      } else if (res?.status === 429) {
        setError(formatRateLimitError(res.headers.get("Retry-After")).message);
      } else {
        setError("Couldn't check the link. Try again.");
      }
    } finally {
      refreshInFlightRef.current = false;
      setBusy(false);
    }
  }

  // Poll every 15 seconds while the panel is open and the link is awaiting a response.
  // Stop automatically once approved, expired/deleted (404), closed, or unmounted.
  const linkId = link?.id;
  const approved = Boolean(status?.approvedAt);
  useEffect(() => {
    if (!linkId || approved) return;
    let stopped = false;
    let tickInFlight = false;
    let controller: AbortController | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    const stopPolling = () => {
      stopped = true;
      controller?.abort();
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    };
    const tick = async () => {
      if (stopped || tickInFlight || refreshInFlightRef.current) return;
      tickInFlight = true;
      controller = new AbortController();
      try {
        const res = await fetch(`/api/briefs/${linkId}`, { cache: "no-store", signal: controller.signal }).catch(() => null);
        if (stopped || !res) return;
        if (res.ok) {
          const next = (await res.json()) as PublicBrief;
          if (!stopped) {
            applyFetchedStatusRef.current(next);
            if (next.approvedAt) stopPolling();
          }
        } else if (res.status === 404) {
          stopPolling();
          setLinkState(null);
          storeLink(null);
          statusRef.current = null;
          setStatusState(null);
          setError("The link expired or was deleted. Create a new one if you need it.");
        }
      } finally {
        tickInFlight = false;
      }
    };
    void tick();
    timer = setInterval(() => void tick(), POLL_INTERVAL_MS);
    return stopPolling;
  }, [linkId, approved]);

  const answers = status?.answers;
  useEffect(() => {
    if (!answers || !onAnswers || answers.length <= applied.current) return;
    applied.current = answers.length;
    const silent = suppressNextAnswersToastRef.current;
    suppressNextAnswersToastRef.current = false;
    onAnswers(reviewWithAnswers(text, base, answers), answers.map((a) => a.answer).join("\n"), silent);
  }, [answers, onAnswers, text, base]);

  async function remove() {
    if (!link || deleteInFlightRef.current || !window.confirm("Delete the link, the stored brief and the client's answers?")) return;
    deleteInFlightRef.current = true;
    setBusy(true);
    try {
      const res = await fetch(`/api/briefs/${link.id}`, { method: "DELETE" }).catch(() => null);
      if (res && (res.status === 204 || res.status === 404)) {
        setLink(null);
        setStatus(null);
        setMessage("Link and stored brief deleted");
      } else if (res?.status === 429) {
        setError(formatRateLimitError(res.headers.get("Retry-After")).message);
      } else {
        setError("Couldn't delete the link. Try again.");
      }
    } finally {
      deleteInFlightRef.current = false;
      setBusy(false);
    }
  }

  return (
    <section data-testid="client-link-panel" className="space-y-3 rounded-2xl border border-line/70 bg-canvas/50 p-4">
      <h3 className="text-sm font-semibold text-ink">Send to the client</h3>
      {!link ? (
        <>
          <p className="text-sm text-muted">
            The client gets one link where they answer these questions and approve the brief. You see each answer and when it was given.
          </p>
          <label className="flex items-start gap-2 text-sm text-ink">
            <input
              type="checkbox"
              data-testid="link-consent"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5 size-5 shrink-0 accent-primary"
            />
            <span>
              Store this brief and the client&apos;s answers on BriefReady&apos;s server for 14 days, so the link works. Emails and phone
              numbers are removed first. You or the client can delete it at any time.
            </span>
          </label>
          <button type="button" data-testid="create-link" className={primary} disabled={busy || !consent} onClick={() => void create()}>
            Create client link
          </button>
          <details className="rounded-xl border border-line/70 bg-surface/60 p-3">
            <summary className="cursor-pointer text-sm font-semibold text-ink">Client approved this brief another way? Check their next message</summary>
            <div className="pt-2">
              <ScopeCheck source={briefSource(review)} heading="Check a new message against this brief" />
            </div>
          </details>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <a
              data-testid="client-link-url"
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              title="Open the client's page in a new tab"
              className="flex min-h-11 min-w-0 flex-1 items-center truncate rounded-full border border-line bg-surface px-4 text-sm font-semibold text-link underline hover:border-primary"
            >
              <span className="truncate">{link.url}</span>
            </a>
            <button type="button" data-testid="copy-link" className={secondary} onClick={() => void copyLink()}>
              Copy link
            </button>
            <a
              data-testid="whatsapp-link"
              href={whatsappHref(link.url)}
              target="_blank"
              rel="noopener noreferrer"
              className={`${btn} bg-[#107c41] text-white hover:bg-[#0e6b38]`}
            >
              Share on WhatsApp
            </a>
          </div>
          <p className="text-xs text-muted">Works until {date(link.expiresAt)}.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" data-testid="check-link" className={secondary} disabled={busy} onClick={() => void refresh()}>
              {busy ? "Checking..." : "Check for answers"}
            </button>
            <button type="button" data-testid="delete-link" className={`${secondary} text-bad`} disabled={busy} onClick={() => void remove()}>
              Delete link
            </button>
          </div>
          {status && (
            <div data-testid="link-status" className="space-y-2 text-sm">
              <p className={`font-semibold ${status.approvedAt ? "text-ok" : "text-ink"}`}>
                {status.approvedAt
                  ? `Approved by the client on ${date(status.approvedAt)}`
                  : `${status.answers.length} answers so far, not approved yet · checking every 15s`}
              </p>
              {status.answers.length > 0 && (
                <ol className="space-y-1.5">
                  {status.answers.map((a, i) => (
                    <li key={i}>
                      <span className="font-semibold text-ink">{byField[a.field]?.title ?? a.field}:</span>{" "}
                      <q className="text-ink">{a.answer}</q>{" "}
                      <span className="text-xs text-muted">· {date(a.at)}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
          {status && !status.approvedAt && (
            <a
              data-testid="reminder-link"
              href={reminderHref(link.url, status.questions.filter((q) => !q.answered).length)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block text-sm font-semibold text-link underline"
            >
              Send a reminder on WhatsApp ({status.questions.filter((q) => !q.answered).length} left)
            </a>
          )}
          {status?.approvedAt && (
            <a data-testid="approved-brief-link" href={link.url} target="_blank" rel="noopener noreferrer" className="inline-block text-sm font-semibold text-link underline">
              Open the approved brief (save it as a PDF from there)
            </a>
          )}
          {status?.approvedAt && (
            <div className="border-t border-line/70 pt-3">
              <ScopeCheck source={{ briefId: link.id }} heading="After approval: check a new message" />
            </div>
          )}
        </>
      )}
      {message && <p role="status" data-testid="link-message" className="text-sm text-ok">{message}</p>}
      {error && <p role="alert" data-testid="link-error" className="rounded-2xl bg-bad-bg px-3.5 py-2 text-sm text-bad">{error}</p>}
    </section>
  );
}
