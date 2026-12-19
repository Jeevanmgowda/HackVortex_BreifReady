"use client";

import { useState } from "react";
import type { PublicBrief } from "@/lib/briefLink";
import type { ReviewResponse } from "@/lib/schema";
import type { ScopeFlag } from "@/lib/scopeCheck";

const btn =
  "inline-flex min-h-11 items-center justify-center rounded-full px-5 text-sm font-semibold transition-colors active:translate-y-px disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed";
const primary = `${btn} bg-primary text-white shadow-soft hover:bg-[#115e59]`;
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

const date = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** After approval: paste the client's next message to see what is outside the approved brief. */
function ScopeCheck({ briefId }: { briefId: string }) {
  const [text, setText] = useState("");
  const [flags, setFlags] = useState<ScopeFlag[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function check() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/scope-check", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ briefId, message: text }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) setFlags(json.flags as ScopeFlag[]);
      else {
        setFlags(null);
        setError(json.message ?? "Couldn't check the message. Try again.");
      }
    } catch {
      setError("Couldn't reach BriefReady. Check your connection and try again.");
    }
    setBusy(false);
  }

  return (
    <div data-testid="scope-check" className="space-y-2 border-t border-line/70 pt-3">
      <h4 className="text-sm font-semibold text-ink">After approval: check a new message</h4>
      <label htmlFor="scope-message" className="block text-sm text-muted">
        Paste the client&apos;s next message. BriefReady flags anything new or changed from the approved brief, in their words.
      </label>
      <textarea
        id="scope-message"
        data-testid="scope-message"
        value={text}
        maxLength={5000}
        rows={3}
        onChange={(e) => setText(e.target.value)}
        className="w-full rounded-xl border border-line bg-surface p-3 text-sm text-ink"
      />
      <button type="button" data-testid="scope-submit" className={secondary} disabled={busy || !text.trim()} onClick={() => void check()}>
        Check message
      </button>
      <div role="status" data-testid="scope-result" className="text-sm">
        {flags?.length === 0 && <p className="text-ok">No new requests found. This message stays inside the approved brief.</p>}
        {flags && flags.length > 0 && (
          <ul className="space-y-1.5">
            {flags.map((f, i) => (
              <li key={i} className="rounded-xl border border-line bg-surface p-2.5">
                <span className={`mr-2 rounded-full px-2 py-0.5 text-xs font-semibold ${f.kind === "new" ? "bg-warn-bg text-warn" : "bg-bad-bg text-bad"}`}>
                  {f.kind === "new" ? "New" : "Changed"}
                </span>
                <span className="font-semibold text-ink">{f.title}</span>: <q className="text-ink">{f.quote}</q>
                {f.agreed && <span className="block text-xs text-muted">Agreed: &ldquo;{f.agreed}&rdquo;</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}
    </div>
  );
}

/** The builder sends the client one link; the client answers there and approves. */
export function ClientLinkPanel({ text, review }: { text: string; review: ReviewResponse }) {
  const [consent, setConsent] = useState(false);
  const [link, setLinkState] = useState(() => savedLink(text));
  const setLink = (l: Omit<SavedLink, "text"> | null) => {
    setLinkState(l);
    storeLink(l && { text, ...l });
  };
  const [status, setStatus] = useState<PublicBrief | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function create() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/briefs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, review, consent }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) setError(json.message ?? "Couldn't create the link. Try again.");
      else setLink({ id: json.id, url: `${window.location.origin}${json.path}`, expiresAt: json.expiresAt });
    } catch {
      setError("Couldn't reach BriefReady. Check your connection and try again.");
    }
    setBusy(false);
  }

  async function refresh() {
    if (!link) return;
    setBusy(true);
    const res = await fetch(`/api/briefs/${link.id}`, { cache: "no-store" }).catch(() => null);
    setBusy(false);
    if (res?.ok) {
      setStatus((await res.json()) as PublicBrief);
      setError("");
    } else if (res?.status === 404) {
      setLink(null);
      setStatus(null);
      setError("The link expired or was deleted. Create a new one if you need it.");
    } else setError("Couldn't check the link. Try again.");
  }

  async function copyLink() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.url);
      setMessage("Link copied");
    } catch {
      setMessage("Select the link and copy it");
    }
  }

  async function remove() {
    if (!link || !window.confirm("Delete the link, the stored brief and the client's answers?")) return;
    setBusy(true);
    const res = await fetch(`/api/briefs/${link.id}`, { method: "DELETE" }).catch(() => null);
    setBusy(false);
    if (res && (res.status === 204 || res.status === 404)) {
      setLink(null);
      setStatus(null);
      setMessage("Link and stored brief deleted");
    } else setError("Couldn't delete the link. Try again.");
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
              className="mt-1 size-4 accent-primary"
            />
            <span>
              Store this brief and the client&apos;s answers on BriefReady&apos;s server for 14 days, so the link works. Emails and phone
              numbers are removed first. You or the client can delete it at any time.
            </span>
          </label>
          <button type="button" data-testid="create-link" className={primary} disabled={busy || !consent} onClick={() => void create()}>
            Create client link
          </button>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <input
              readOnly
              aria-label="Client link"
              data-testid="client-link-url"
              value={link.url}
              onFocus={(e) => e.target.select()}
              className="min-h-11 min-w-0 flex-1 rounded-full border border-line bg-surface px-4 text-sm text-ink"
            />
            <button type="button" data-testid="copy-link" className={secondary} onClick={() => void copyLink()}>
              Copy link
            </button>
          </div>
          <p className="text-xs text-muted">Works until {date(link.expiresAt)}.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" data-testid="check-link" className={secondary} disabled={busy} onClick={() => void refresh()}>
              Check for answers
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
                  : `${status.answers.length} answers so far, not approved yet`}
              </p>
              {status.answers.length > 0 && (
                <ol className="space-y-1.5">
                  {status.answers.map((a, i) => (
                    <li key={i}>
                      <span className="text-muted">{a.question}</span> <q className="text-ink">{a.answer}</q>{" "}
                      <span className="text-xs text-muted">· {date(a.at)}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
          {status?.approvedAt && <ScopeCheck briefId={link.id} />}
        </>
      )}
      {message && <p role="status" className="text-sm text-ok">{message}</p>}
      {error && <p role="alert" data-testid="link-error" className="text-sm text-bad">{error}</p>}
    </section>
  );
}
