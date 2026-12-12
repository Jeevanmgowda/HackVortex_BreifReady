"use client";

import { useEffect, useRef, useState } from "react";
import samples from "@/data/samples.json";
import { reviewRules } from "@/lib/review";
import type { ChecklistRow, Item, Label, ReviewResponse } from "@/lib/schema";

type Mode = "hybrid" | "rules";
type Tab = "items" | "brief" | "checklist" | "questions";
const MAX = 5000;
const TABS: Tab[] = ["items", "brief", "checklist", "questions"];
const DRAFT_KEY = "briefready-draft";

// The removed component UI stored a JSON state blob under the same key; keep just its draft text.
function draftFromStorage(saved: string): string {
  if (!saved.startsWith('{"state":')) return saved;
  try {
    const text = JSON.parse(saved)?.state?.text;
    return typeof text === "string" ? text : "";
  } catch {
    return saved;
  }
}
const INTRO = "Thanks for reaching out. A few quick questions so I can give you an accurate quote:";

// Lucide icon paths (no icon dependency needed for five icons)
const ICONS = {
  check: <path d="M20 6 9 17l-5-5" />,
  help: <><circle cx="12" cy="12" r="10" /><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" /><path d="M12 17h.01" /></>,
  alert: <><circle cx="12" cy="12" r="10" /><path d="M12 8v4" /><path d="M12 16h.01" /></>,
  info: <><circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" /></>,
  chevron: <path d="m6 9 6 6 6-6" />,
  loader: <path d="M21 12a9 9 0 1 1-6.219-8.56" />,
  copy: <><rect width="14" height="14" x="8" y="8" rx="2" /><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" /></>,
};
function Icon({ name, className = "size-3.5" }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

const LABEL: Record<Label, { word: string; icon: keyof typeof ICONS; text: string; bg: string; bar: string; mark: string }> = {
  missing: { word: "Missing", icon: "alert", text: "text-bad", bg: "bg-bad-bg", bar: "bg-bad", mark: "" },
  unclear: { word: "Unclear", icon: "help", text: "text-warn", bg: "bg-warn-bg", bar: "bg-warn", mark: "bg-warn-bg border-b-2 border-dashed border-warn" },
  confirmed: { word: "Confirmed", icon: "check", text: "text-ok", bg: "bg-ok-bg", bar: "bg-ok", mark: "bg-ok-bg border-b-2 border-ok" },
};
const ORDER: Label[] = ["missing", "unclear", "confirmed"];
const VAGUE_SAMPLE = samples.samples.find((x) => x.id === "sample_vague")!.text;
const STEPS = [
  ["Paste the client's message", "Exactly as they sent it. Remove names and phone numbers first."],
  ["Review the request", "Ten brief items are checked and marked Confirmed, Unclear or Missing."],
  ["Send back the questions", "Up to 8, most costly gaps first, ready to copy as one message."],
];
const PLAN = [
  "Review with the built-in rules, no AI needed",
  "Clarity Score, draft brief and ranked questions",
  "Copy or download as Markdown",
  "Nothing you paste is stored on a server",
];
const tone = (n: number) => (n < 40 ? { text: "text-bad", bg: "bg-bad-bg", bar: "bg-bad" } : n < 75 ? { text: "text-warn", bg: "bg-warn-bg", bar: "bg-warn" } : { text: "text-ok", bg: "bg-ok-bg", bar: "bg-ok" });

function Badge({ label }: { label: Label }) {
  const l = LABEL[label];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold uppercase ${l.text} ${l.bg}`}>
      <Icon name={l.icon} />
      {l.word}
    </span>
  );
}

// Unclear rows show what the client said, so the gap is visible in the brief.
const note = (c: ChecklistRow) => (c.status === "unclear" ? `Client said "${c.value}"` : null);
const shown = (c: ChecklistRow) => (c.status === "confirmed" ? c.value : "To be confirmed");

/** Splits the request into plain and highlighted runs, one per quoted item. */
function highlight(text: string, items: Item[]) {
  const spans = items
    .filter((i) => i.quote && i.label !== "missing")
    .map((i) => ({ start: text.indexOf(i.quote!), end: text.indexOf(i.quote!) + i.quote!.length, label: i.label, field: i.field }))
    .filter((s) => s.start >= 0)
    .sort((a, b) => a.start - b.start);
  const out: { text: string; label?: Label; key: string }[] = [];
  let at = 0;
  for (const s of spans) {
    if (s.start < at) continue; // overlapping quote: the earlier one keeps the highlight
    if (s.start > at) out.push({ text: text.slice(at, s.start), key: `t${at}` });
    out.push({ text: text.slice(s.start, s.end), label: s.label, key: s.field });
    at = s.end;
  }
  if (at < text.length) out.push({ text: text.slice(at), key: `t${at}` });
  return out;
}

const briefMd = (r: ReviewResponse) =>
  "# Project brief (draft)\n\n" + r.checklist.map((c) => `- **${c.title}:** ${shown(c)}${note(c) ? ` (${note(c)})` : ""}`).join("\n");
const questionsText = (r: ReviewResponse) => INTRO + "\n\n" + r.questions.map((q, i) => `${i + 1}. ${q.question}`).join("\n");
const checklistMd = (r: ReviewResponse) =>
  "# Checklist\n\n" + r.checklist.map((c) => `- [${c.status === "confirmed" ? "x" : " "}] ${c.title}${c.status !== "missing" ? `: ${c.value}` : ""}`).join("\n");

export default function Home() {
  const [text, setText] = useState("");
  const [mode, setMode] = useState<Mode>("rules");
  const [result, setResult] = useState<ReviewResponse | null>(null);
  const [reviewed, setReviewed] = useState("");
  const [editing, setEditing] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fellBack, setFellBack] = useState(false);
  const [tab, setTab] = useState<Tab>("items");
  const [toast, setToast] = useState("");
  const [draftSaved, setDraftSaved] = useState(false);
  const samplesRef = useRef<HTMLDetailsElement>(null);
  const requestIdRef = useRef(0);
  const textRef = useRef(text);
  useEffect(() => {
    textRef.current = text;
  }, [text]);

  // Draft lives only in this browser.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(DRAFT_KEY);
      if (saved) setText(draftFromStorage(saved));
    } catch {
      // Storage unavailable; continue with in-memory editing.
    }
  }, []);
  useEffect(() => {
    try {
      if (text) {
        localStorage.setItem(DRAFT_KEY, text);
        setDraftSaved(true);
      } else {
        localStorage.removeItem(DRAFT_KEY);
        setDraftSaved(false);
      }
    } catch {
      setDraftSaved(false);
    }
  }, [text]);

  async function review(input = text) {
    const text = input;
    setError(null);
    if (text.trim().length < 10) return setError("Paste at least a sentence so there is something to review.");
    if (text.length > MAX) return setError("This request is over 5,000 characters. Shorten it and try again.");
    const reqId = ++requestIdRef.current;
    const reqText = text;
    setLoading(true);
    let r: ReviewResponse;
    let fb = false;
    if (mode === "rules") {
      r = reviewRules(reqText);
    } else {
      try {
        const res = await fetch("/api/review", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: reqText, mode }) });
        if (res.status === 400) {
          if (reqId !== requestIdRef.current) return;
          setLoading(false);
          if (textRef.current !== reqText) return;
          const body = await res.json();
          return setError(typeof body.message === "string" ? body.message : "Enter a request between 10 and 5,000 characters.");
        }
        if (!res.ok) throw new Error(String(res.status));
        r = await res.json();
        fb = r.modeUsed === "rules";
      } catch {
        r = reviewRules(reqText); // server or AI down: same checks, run locally
        fb = true;
      }
    }
    if (reqId !== requestIdRef.current) return;
    if (textRef.current !== reqText) {
      setLoading(false);
      return;
    }
    setResult(r);
    setReviewed(reqText);
    setEditing(false);
    setFellBack(fb);
    setTab("items");
    setLoading(false);
  }

  async function copy(content: string, msg: string) {
    try {
      await navigator.clipboard.writeText(content);
      setToast(msg);
    } catch {
      setToast("Copy failed. Select the text and copy it by hand.");
    }
    setTimeout(() => setToast(""), 2500);
  }

  function download() {
    if (!result) return;
    const md = [briefMd(result), "## Questions for the client\n\n" + questionsText(result), checklistMd(result)].join("\n\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
    a.download = "brief.md";
    a.click();
    URL.revokeObjectURL(a.href);
    setToast("Downloaded brief.md");
    setTimeout(() => setToast(""), 2500);
  }

  function tryVague() {
    textRef.current = VAGUE_SAMPLE; // review() compares against this before showing a result
    setText(VAGUE_SAMPLE);
    review(VAGUE_SAMPLE);
  }

  const stale = result && text !== reviewed;
  const counts = result ? Object.fromEntries(ORDER.map((l) => [l, result.items.filter((i) => i.label === l).length])) as Record<Label, number> : null;
  const t = result ? tone(result.clarityScore) : null;
  const items = result ? [...result.items].sort((a, b) => ORDER.indexOf(a.label) - ORDER.indexOf(b.label)) : [];
  const btn = "inline-flex min-h-11 items-center justify-center rounded-full px-5 text-sm font-semibold transition-colors active:translate-y-px disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed";
  const primary = `${btn} bg-primary text-white shadow-soft hover:bg-[#115e59]`;
  const secondary = `${btn} border border-line bg-surface text-ink hover:bg-canvas`;

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-3 focus:font-semibold">Skip to content</a>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line/70 bg-surface/80 px-4 py-3 backdrop-blur sm:px-8">
        <div className="flex items-center gap-4">
        <h1 className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight">
          {/* eslint-disable-next-line @next/next/no-img-element -- tiny static SVG, no optimisation needed */}
          <img src="/logo.svg" alt="" width={34} height={34} />
          <span>
            <span className="text-ink">Brief</span>
            <span className="text-primary">Ready</span>
          </span>
        </h1>
        <p className="hidden border-l border-line pl-4 text-sm text-muted md:block">Check a client request before you quote</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div role="group" aria-label="Mode" className="flex rounded-full bg-canvas p-1 ring-1 ring-line">
            {(["hybrid", "rules"] as Mode[]).map((m) => (
              <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)} className={`min-h-11 rounded-full px-4 text-sm font-semibold cursor-pointer transition-colors ${mode === m ? "bg-primary text-white shadow-soft" : "text-muted hover:text-ink"}`}>
                {m === "hybrid" ? "Hybrid" : "Rules only"}
              </button>
            ))}
          </div>
          <details ref={samplesRef} className="relative" onKeyDown={(e) => e.key === "Escape" && samplesRef.current?.removeAttribute("open")}>
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 text-sm font-semibold text-ink">
              Try a sample <Icon name="chevron" className="size-4" />
            </summary>
            <ul className="absolute right-0 z-10 mt-2 w-56 rounded-2xl border border-line/70 bg-surface p-1.5 shadow-lift">
              {samples.samples.map((s) => (
                <li key={s.id}>
                  <button
                    className="min-h-11 w-full rounded-xl px-3 text-left text-sm hover:bg-canvas cursor-pointer"
                    onClick={() => {
                      setText(s.text);
                      setEditing(true);
                      setError(null);
                      samplesRef.current?.removeAttribute("open");
                    }}
                  >
                    {s.title}
                  </button>
                </li>
              ))}
            </ul>
          </details>
        </div>
      </header>

      <p className="mx-4 mt-4 rounded-2xl bg-banner/80 px-4 py-2.5 text-sm text-ink ring-1 ring-line/60 sm:mx-8">
        {mode === "hybrid"
          ? "Draft for review: check every item before sending. In Hybrid mode the text is sent to an AI provider."
          : "Draft for review: check every item before sending. Rules-only mode runs entirely in your browser."}
      </p>
      {fellBack && result && (
        <p role="status" className="mx-4 mt-2 flex items-center gap-2 rounded-2xl bg-warn-bg px-4 py-2.5 text-sm text-warn sm:mx-8">
          <Icon name="info" className="size-4" /> AI is unavailable, so BriefReady is running in rules-only mode.
        </p>
      )}

      <main id="main" className="grid flex-1 gap-5 p-4 sm:gap-6 sm:p-8 lg:grid-cols-2">
        {/* Request */}
        <section aria-labelledby="req-h" className="flex flex-col rounded-[28px] border border-line/70 bg-surface p-5 shadow-soft sm:p-6">
          <h2 id="req-h" className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">Original request</h2>
          {editing || !result ? (
            <>
              <label htmlFor="req" className="sr-only">Client request</label>
              <textarea
                id="req"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Paste the client's message here, exactly as they sent it."
                className="min-h-64 flex-1 resize-none rounded-2xl border border-line bg-canvas/40 p-4 text-base leading-relaxed focus:border-primary focus:bg-surface focus:outline-none"
                aria-describedby="req-tip req-count"
              />
              <p id="req-tip" className="mt-2 text-xs text-muted">Tip: remove names, phone numbers and emails before pasting.</p>
            </>
          ) : (
            <div className="flex-1">
              <p className="text-lg leading-loose">
                {highlight(reviewed, result.items).map((s) =>
                  s.label ? (
                    <mark key={s.key} className={`rounded px-0.5 text-ink ${LABEL[s.label].mark}`} title={LABEL[s.label].word}>
                      {s.text}
                      <span className="sr-only"> ({LABEL[s.label].word})</span>
                    </mark>
                  ) : (
                    <span key={s.key}>{s.text}</span>
                  ),
                )}
              </p>
              <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted" aria-hidden="true">
                <span className="flex items-center gap-1.5"><span className="h-3 w-5 rounded-sm border-b-2 border-ok bg-ok-bg" />Confirmed</span>
                <span className="flex items-center gap-1.5"><span className="h-3 w-5 rounded-sm border-b-2 border-dashed border-warn bg-warn-bg" />Unclear</span>
                <span>Missing items have no words to highlight</span>
              </p>
              <button onClick={() => setEditing(true)} className="mt-2 min-h-11 text-sm font-semibold text-primary underline cursor-pointer">
                Edit request
              </button>
            </div>
          )}
          {error && <p role="alert" className="mt-3 rounded-2xl bg-bad-bg px-4 py-2.5 text-sm text-bad">{error}</p>}
          <div className="mt-4 flex items-center justify-between">
            <span id="req-count" className={`text-xs ${text.length > MAX ? "font-semibold text-bad" : "text-muted"}`}>{text.length} / {MAX}</span>
            <button onClick={() => review()} disabled={loading} className={`${primary} gap-2`}>
              {loading && <Icon name="loader" className="size-4 animate-spin" />}
              {loading ? "Reading the request..." : stale ? "Review again" : "Review request"}
            </button>
          </div>
        </section>

        {/* Result */}
        <section aria-labelledby="res-h" aria-busy={loading} className="flex flex-col rounded-[28px] border border-line/70 bg-surface p-5 shadow-soft sm:p-6">
          {!result ? (
            <div className="flex flex-1 flex-col justify-center gap-6 py-4">
              <div>
                <h2 id="res-h" className="text-balance text-xl font-bold">Turn a vague client message into a brief you can quote from</h2>
                <p className="mt-1.5 text-sm text-muted">Every item comes with the client&apos;s own words as evidence. Nothing is guessed or filled in for them.</p>
              </div>
              <ol className="space-y-4">
                {STEPS.map(([title, body], n) => (
                  <li key={title} className="flex gap-3">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-canvas text-sm font-bold text-primary ring-1 ring-line">{n + 1}</span>
                    <div>
                      <p className="text-sm font-semibold">{title}</p>
                      <p className="text-sm text-muted">{body}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <button onClick={tryVague} disabled={loading} className={`${secondary} self-start`}>See an example: the &quot;Very vague&quot; sample</button>
              <aside aria-labelledby="plan-h" className="rounded-3xl bg-canvas/70 p-5 ring-1 ring-line/70">
                <div className="flex items-center justify-between gap-3">
                  <h3 id="plan-h" className="font-bold">Free plan</h3>
                  <span className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-white">Free · no sign-up</span>
                </div>
                <ul className="mt-3 space-y-1.5 text-sm">
                  {PLAN.map((f) => (
                    <li key={f} className="flex items-start gap-2"><Icon name="check" className="mt-0.5 size-4 shrink-0 text-primary" />{f}</li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-muted">AI mode: coming later.</p>
              </aside>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">Clarity score</p>
                  <h2 id="res-h" className="mt-1 flex items-baseline gap-1">
                    <span className={`text-4xl font-extrabold tabular-nums ${t!.text}`}>{result.clarityScore}</span>
                    <span className="text-sm font-semibold text-muted">/ 100</span>
                    <span className="sr-only">: {result.brief.clarityBand}</span>
                  </h2>
                </div>
                <span className={`mt-1 rounded-full px-3 py-1 text-xs font-semibold ${t!.text} ${t!.bg}`} aria-hidden="true">{result.brief.clarityBand}</span>
              </div>
              <div className="mt-3 h-2 rounded-full bg-line" role="meter" aria-label="Clarity score" aria-valuenow={result.clarityScore} aria-valuemin={0} aria-valuemax={100}>
                <div className={`h-2 rounded-full ${t!.bar}`} style={{ width: `${Math.max(result.clarityScore, 2)}%` }} />
              </div>
              <ul className="mt-3 grid grid-cols-3 gap-2" aria-label="Items by status">
                {(["confirmed", "unclear", "missing"] as Label[]).map((l) => (
                  <li key={l} className="rounded-2xl bg-canvas/60 px-3 py-2.5 ring-1 ring-line/70">
                    <span className={`flex items-center gap-1 text-xs font-semibold ${LABEL[l].text}`}><Icon name={LABEL[l].icon} />{LABEL[l].word}</span>
                    <span className="text-xl font-bold tabular-nums">{counts![l]}</span>
                  </li>
                ))}
              </ul>
              {stale && <p className="mt-2 text-xs text-muted">The request has changed since this review. Select Review again to update it.</p>}

              <div
                role="tablist"
                aria-label="Result views"
                className="mt-4 flex gap-1 overflow-x-auto overflow-y-hidden rounded-full bg-canvas p-1 ring-1 ring-line"
                onKeyDown={(e) => {
                  // WAI-ARIA tabs: arrow keys move between tabs
                  const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
                  if (!d) return;
                  const next = TABS[(TABS.indexOf(tab) + d + TABS.length) % TABS.length];
                  setTab(next);
                  document.getElementById(`tab-${next}`)?.focus();
                }}
              >
                {TABS.map((t) => (
                  <button key={t} id={`tab-${t}`} role="tab" aria-selected={tab === t} aria-controls="tab-panel" tabIndex={tab === t ? 0 : -1} onClick={() => setTab(t)} className={`min-h-11 shrink-0 rounded-full px-4 text-sm cursor-pointer transition-colors ${tab === t ? "bg-surface font-semibold text-primary shadow-soft" : "font-medium text-muted hover:text-ink"}`}>
                    {t === "questions" ? `Questions (${result.questions.length})` : t[0].toUpperCase() + t.slice(1)}
                  </button>
                ))}
              </div>

              <div id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} tabIndex={0} className="mt-3 flex-1 space-y-2 overflow-y-auto lg:max-h-[calc(100vh-22rem)]">
                {tab === "items" &&
                  items.map((i) => {
                    const row = result.checklist.find((c) => c.field === i.field);
                    return (
                      <article key={i.id} className="flex items-start gap-3 rounded-2xl border border-line/70 bg-surface p-3.5 transition-shadow hover:shadow-soft">
                        <span className={`w-1 shrink-0 self-stretch rounded-full ${LABEL[i.label].bar}`} aria-hidden="true" />
                        <div className="flex min-w-0 flex-col items-start gap-1.5 sm:flex-row sm:gap-3">
                        <Badge label={i.label} />
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold">
                            {row?.title ?? i.field}: {i.label === "missing" ? "To be confirmed" : `"${i.quote}"`}
                          </h3>
                          <p className="text-sm text-muted">{i.reason}</p>
                          {i.needsReview && (
                            <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-warn"><Icon name="alert" /> Check this quote against the request before sending</p>
                          )}
                        </div>
                        </div>
                      </article>
                    );
                  })}

                {tab === "brief" && (
                  <>
                    <h3 className="text-sm font-bold">{result.brief.title}</h3>
                    <p className="rounded-2xl bg-banner px-4 py-2.5 text-sm font-medium">Built only from Confirmed items. Nothing is filled in on the client&apos;s behalf.</p>
                    <dl>
                      {result.checklist.map((c) => (
                        <div key={c.field} className="flex gap-4 border-b border-line py-2.5">
                          <dt className="w-36 shrink-0 text-sm font-semibold">{c.title}</dt>
                          <dd className="min-w-0">
                            <span className={`text-sm font-semibold ${c.status === "confirmed" ? "text-ok" : "text-bad"}`}>{shown(c)}</span>
                            {note(c) && <span className="block text-xs text-muted">{note(c)}</span>}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </>
                )}

                {tab === "checklist" &&
                  ([true, false] as const).map((done) => {
                    const rows = result.checklist.filter((c) => (c.status === "confirmed") === done);
                    return rows.length ? (
                      <div key={String(done)} className="space-y-2">
                        <h3 className="pt-1 text-xs font-semibold uppercase text-muted">{done ? "Confirmed" : `To be confirmed (${rows.length})`}</h3>
                        {rows.map((c) => (
                          <div key={c.field} className="flex items-center gap-3 rounded-2xl border border-line/70 p-3.5">
                            <span className={`flex size-5 shrink-0 items-center justify-center rounded border-2 ${done ? "border-primary bg-primary text-white" : "border-muted"}`} aria-label={done ? "Done" : "Open"} role="img">
                              {done && <Icon name="check" />}
                            </span>
                            <div>
                              <p className="text-sm font-medium">{c.title}</p>
                              {c.status === "confirmed" && <p className="text-xs text-muted">{c.value}</p>}
                              {c.status === "unclear" && <p className="text-xs text-muted">&quot;{c.value}&quot; needs a firm answer</p>}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null;
                  })}

                {tab === "questions" && (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm text-muted">{result.questions.length} questions, most important first. Send them as one message.</p>
                      {result.questions.length > 0 && (
                        <button onClick={() => copy(questionsText(result), "Questions copied")} className={`${secondary} gap-2`}><Icon name="copy" className="size-4" />Copy questions</button>
                      )}
                    </div>
                    <ol className="space-y-2">
                      {result.questions.map((q, n) => (
                        <li key={q.field} className="flex gap-3 rounded-2xl border border-line/70 p-3.5">
                          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">{n + 1}</span>
                          <div>
                            <p className="text-sm font-medium">{q.question}</p>
                            <span className="mt-1 inline-block rounded-full border border-line bg-canvas px-2 text-xs font-semibold capitalize">{q.impact}</span>
                          </div>
                        </li>
                      ))}
                    </ol>
                    {result.questions.length === 0 && <p className="text-sm">Nothing left to ask: every item is confirmed.</p>}
                  </>
                )}
              </div>
            </>
          )}
        </section>
      </main>

      <footer className="flex sm:sticky sm:bottom-0 flex-wrap items-center gap-2 border-t border-line/70 bg-surface/85 px-4 py-3 backdrop-blur sm:px-8">
        <button disabled={!result} onClick={() => result && copy(briefMd(result), "Brief copied")} className={primary}>Copy brief</button>
        <button disabled={!result} onClick={() => result && copy(questionsText(result), "Questions copied")} className={secondary}>Copy questions</button>
        <button disabled={!result} onClick={() => result && copy(checklistMd(result), "Checklist copied")} className={secondary}>Copy checklist</button>
        <button disabled={!result} onClick={download} className={secondary}>Download .md</button>
        <span className="ml-auto text-xs text-muted">{draftSaved ? "Draft saved in this browser" : ""}</span>
      </footer>

      <div role="status" aria-live="polite" className="pointer-events-none fixed bottom-20 left-1/2 -translate-x-1/2">
        {toast && <p className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white shadow-lift">{toast}</p>}
      </div>
    </div>
  );
}
