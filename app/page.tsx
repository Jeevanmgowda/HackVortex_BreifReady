"use client";

import { useEffect, useRef, useState } from "react";
import samples from "@/data/samples.json";
import { derive } from "@/lib/brief/assemble";
import { DRAFT_KEY, DRAFT_VERSION, readDraft, type SavedDraft } from "@/lib/draft";
import { DEFAULT_SETTINGS, SETTINGS_KEY, applyTheme, readSettings, saveSettings, type Settings } from "@/lib/settings";
import SettingsDialog from "./SettingsDialog";
import { SHARE_KEY } from "@/lib/share";
import { MAX_TERM, TERMS_KEY, readTerms, saveTerms, termsBlock } from "@/lib/terms";
import CompareDialog from "./CompareDialog";
import { buildHighlightSegments } from "@/lib/highlight";
import {
  computeMergeSummary,
  type MergeFieldChange,
  MergeRateLimitError,
  submitAnswerMerge,
  type MergeSummary,
} from "@/lib/mergeClient";
import {
  submitHybridReview,
  type AlertMessage,
} from "@/lib/rateLimit";
import type {
  ChecklistRow,
  Field,
  Item,
  Label,
  ProjectType,
  Question,
  ReviewResponse,
} from "@/lib/schema";
import { checklistFor } from "@/lib/verify";
import { briefSource, ClientLinkPanel, ScopeCheck } from "./ClientLinkPanel";

type Mode = "hybrid" | "rules";
type Tab = "items" | "brief" | "checklist" | "questions";
const MAX = 5000;
const TABS: Tab[] = ["items", "brief", "checklist", "questions"];
type Tone = "friendly" | "formal" | "whatsapp";
// Tone changes the wording around the questions only, never the questions themselves.
const PROJECT_TYPES: Record<ProjectType, string> = { website: "Website", software: "Software / web app" };

const TONES: Record<Tone, { label: string; intro: string; close: string }> = {
  friendly: {
    label: "Friendly",
    intro: "Hi! Thanks for reaching out. Before I send a quote, a few quick questions so I can price it right and avoid surprises later:",
    close: "Once I have these, I'll send you a clear quote and timeline. Thanks!",
  },
  formal: {
    label: "Formal",
    intro: "Thank you for your enquiry. To prepare an accurate quotation and timeline, could you please confirm the following points?",
    close: "Kind regards",
  },
  whatsapp: {
    label: "WhatsApp",
    intro: "Hi! A few quick questions before I share the quote:",
    close: "Reply when you can, I'll send the quote right after.",
  },
};

// User order first (by field), then any question not yet placed, in rank order.
const orderQuestions = (qs: Question[], order: Field[]) => {
  const pos = (f: Field) => (order.includes(f) ? order.indexOf(f) : order.length);
  return [...qs].sort((a, b) => pos(a.field) - pos(b.field));
};

// Lucide icon paths matching existing app/page.tsx
const ICONS = {
  check: <path d="M20 6 9 17l-5-5" />,
  help: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
      <path d="M12 17h.01" />
    </>
  ),
  alert: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8v4" />
      <path d="M12 16h.01" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </>
  ),
  chevron: <path d="m6 9 6 6 6-6" />,
  loader: <path d="M21 12a9 9 0 1 1-6.219-8.56" />,
  copy: (
    <>
      <rect width="14" height="14" x="8" y="8" rx="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </>
  ),
};

function Icon({
  name,
  className = "size-3.5",
}: {
  name: keyof typeof ICONS;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  );
}

const LABEL: Record<
  Label,
  {
    word: string;
    icon: keyof typeof ICONS;
    text: string;
    bg: string;
    bar: string;
    mark: string;
  }
> = {
  missing: {
    word: "Missing",
    icon: "alert",
    text: "text-bad",
    bg: "bg-bad-bg",
    bar: "bg-bad",
    mark: "bg-bad-bg border-b-2 border-bad",
  },
  unclear: {
    word: "Unclear",
    icon: "help",
    text: "text-warn",
    bg: "bg-warn-bg",
    bar: "bg-warn",
    mark: "bg-warn-bg border-b-2 border-dashed border-warn",
  },
  confirmed: {
    word: "Confirmed",
    icon: "check",
    text: "text-ok",
    bg: "bg-ok-bg",
    bar: "bg-ok",
    mark: "bg-ok-bg border-b-2 border-ok",
  },
};

const ORDER: Label[] = ["missing", "unclear", "confirmed"];
const VAGUE_SAMPLE = samples.samples.find(
  (x) => x.id === "sample_vague",
)!.text;
const tone = (band: ReviewResponse["brief"]["clarityBand"]) =>
  band === "Not ready to quote"
    ? { text: "text-bad", bg: "bg-bad-bg", bar: "bg-bad", stroke: "stroke-bad" }
    : band === "Needs answers"
      ? { text: "text-warn", bg: "bg-warn-bg", bar: "bg-warn", stroke: "stroke-warn" }
      : { text: "text-ok", bg: "bg-ok-bg", bar: "bg-ok", stroke: "stroke-ok" };

const RING_R = 52;
const RING_C = 2 * Math.PI * RING_R;

/** Clarity Score as a ring; the number is the real score, the arc animates in once (off with reduced motion). */
function ScoreRing({ score, stroke }: { score: number; stroke: string }) {
  return (
    <div className="relative size-24 shrink-0">
      <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="60" cy="60" r={RING_R} fill="none" stroke="var(--color-line)" strokeWidth="11" />
        <circle
          cx="60"
          cy="60"
          r={RING_R}
          fill="none"
          className={`${stroke} animate-[ring_1s_ease-out_both]`}
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={RING_C}
          strokeDashoffset={RING_C * (1 - score / 100)}
          style={{ ["--ring-from" as string]: `${RING_C}` }}
        />
      </svg>
    </div>
  );
}

// Priority comes from BriefReady's own ranking (rankQuestions orders by cost of a wrong guess): top 3 High, next 3 Medium, rest Low.
const PRIORITY = [
  { word: "High", cls: "bg-bad-bg text-bad" },
  { word: "Medium", cls: "bg-warn-bg text-warn" },
  { word: "Low", cls: "bg-canvas text-muted ring-1 ring-line" },
];
const priorityOf = (rank: number) => PRIORITY[rank < 3 ? 0 : rank < 6 ? 1 : 2];

function Badge({ label }: { label: Label }) {
  const l = LABEL[label];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold uppercase ${l.text} ${l.bg}`}
    >
      <Icon name={l.icon} />
      {l.word}
    </span>
  );
}

// Checklist rows only carry the quote for Confirmed fields, so the vague words come from the item.
const note = (c: ChecklistRow, items: Item[]) => {
  const quote = c.status === "unclear" ? items.find((i) => i.field === c.field)?.quote : null;
  return quote ? `Client said "${quote}"` : null;
};
const shown = (c: ChecklistRow) =>
  c.status === "confirmed" ? c.value : "To be confirmed";

const briefMd = (r: ReviewResponse, terms: string[] = []) =>
  "# Project brief (draft)\n\n" +
  r.checklist
    .map(
      (c) =>
        `- **${c.title}:** ${shown(c)}${note(c, r.items) ? ` (${note(c, r.items)})` : ""}`,
    )
    .join("\n") +
  (terms.length ? `\n\n## My terms\n\n${terms.map((t) => `- ${t}`).join("\n")}` : "");

const questionsText = (qs: Question[], tone: Tone, terms: string[] = []) =>
  `${TONES[tone].intro}\n\n${qs.map((q, i) => `${i + 1}. ${q.question}`).join("\n")}${terms.length ? `\n\n${termsBlock(terms)}` : ""}\n\n${TONES[tone].close}`;

const checklistMd = (
  r: ReviewResponse,
  checkedFields: Record<string, boolean>,
) =>
  "# Checklist\n\n" +
  r.checklist
    .map((c) => {
      const done = checkedFields[c.field] ?? c.status === "confirmed";
      return `- [${done ? "x" : " "}] ${c.title}${c.status !== "missing" ? `: ${c.value}` : ""}`;
    })
    .join("\n");

export default function Home() {
  const [text, setText] = useState("");
  const [result, setResult] = useState<ReviewResponse | null>(null);
  const [reviewed, setReviewed] = useState("");
  const [editing, setEditing] = useState(true);
  // Mobile only: the reviewed request starts collapsed so the items show first (Figma "8 · Mobile · Result").
  const [reqOpen, setReqOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingPhase, setLoadingPhase] = useState<"idle" | "rules" | "ai">("idle");
  const [error, setError] = useState<AlertMessage | null>(null);
  const [fellBack, setFellBack] = useState(false);
  const [tab, setTab] = useState<Tab>("items");
  const [toast, setToast] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [draftSaved, setDraftSaved] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [msgTone, setMsgTone] = useState<Tone>("friendly");
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [qOrder, setQOrder] = useState<Field[]>([]);
  // Questions removed from the message, and each item's question as first generated (for Restore).
  const [hiddenQs, setHiddenQs] = useState<Field[]>([]);
  const [origQuestions, setOrigQuestions] = useState<Record<string, string | null>>({});
  const [openItems, setOpenItems] = useState<Record<string, boolean>>({});
  // Each time answers change the review: when, from where, and what moved (Missing -> Confirmed, with the client's words).
  // shortcut: kept in memory only, so a refresh clears it; store it in the draft if users ask for it later.
  const [history, setHistory] = useState<{ at: string; source: string; prevScore: number; nextScore: number; changes: MergeFieldChange[] }[]>([]);
  // Saved lines the freelancer sends often, and the ones added to this brief.
  const [terms, setTerms] = useState<string[]>([]);
  const [usedTerms, setUsedTerms] = useState<string[]>([]);
  const [termDraft, setTermDraft] = useState("");
  const [editingQ, setEditingQ] = useState<Field | null>(null);
  const [qDraft, setQDraft] = useState("");

  // Feature 1: Inline edit, add, delete, accept state
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editField, setEditField] = useState<Field>("scope");
  const [editLabel, setEditLabel] = useState<Label>("confirmed");
  const [editQuote, setEditQuote] = useState("");
  const [editReason, setEditReason] = useState("");
  const [addingItem, setAddingItem] = useState(false);

  // Feature 2: Interactive checklist ticks
  const [checkedFields, setCheckedFields] = useState<Record<string, boolean>>(
    {},
  );

  // Feature 3: Hover & focus evidence highlighting
  const [activeItemId, setActiveItemId] = useState<string | null>(null);

  // Phase 2: Answer Merge state
  const [answersText, setAnswersText] = useState("");
  const [mergedAnswers, setMergedAnswers] = useState("");
  const [answersError, setAnswersError] = useState<AlertMessage | null>(null);
  const [mergeSummary, setMergeSummary] = useState<MergeSummary | null>(null);

  const samplesRef = useRef<HTMLDetailsElement>(null);
  const moreRef = useRef<HTMLDetailsElement>(null);
  const requestContainerRef = useRef<HTMLDivElement>(null);
  const answersContainerRef = useRef<HTMLDivElement>(null);
  const mergeSummaryRef = useRef<HTMLHeadingElement>(null);
  const requestIdRef = useRef(0);
  const phaseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const textRef = useRef(text);

  useEffect(() => {
    return () => {
      if (phaseTimerRef.current) clearTimeout(phaseTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    textRef.current = text;
  }, [text]);

  // A refresh opens an empty page. The last request stays saved and comes back with one click (Restore), so an accidental refresh loses nothing.
  const [savedDraft, setSavedDraft] = useState<SavedDraft | null>(null);
  useEffect(() => {
    const s = readSettings();
    setSettings(s);
    setTerms(readTerms());
    setMsgTone(s.tone);
    try {
      const saved = s.keepDraft ? localStorage.getItem(DRAFT_KEY) : null;
      if (saved) {
        const draft = readDraft(saved);
        if (draft.text || draft.answers || draft.review) setSavedDraft(draft);
      }
    } catch {
      // Storage unavailable; continue with in-memory editing.
    }
    // A message shared from WhatsApp (app/share/route.ts) wins over a saved draft.
    try {
      const shared = sessionStorage.getItem(SHARE_KEY);
      if (shared) {
        sessionStorage.removeItem(SHARE_KEY);
        setText(shared);
        setEditing(true);
        setSavedDraft(null);
        setTimeout(() => document.getElementById("req")?.focus(), 0);
      }
    } catch {
      // Storage unavailable.
    }
    setHydrated(true);
  }, []);

  const restoreDraft = () => {
    if (!savedDraft) return;
    setText(savedDraft.text);
    if (savedDraft.answers) setAnswersText(savedDraft.answers);
    if (savedDraft.checkedFields) setCheckedFields(savedDraft.checkedFields);
    if (savedDraft.review) {
      setResult(savedDraft.review.result);
      setOrigQuestions(Object.fromEntries(savedDraft.review.result.items.map((it) => [it.id, it.question])));
      setReviewed(savedDraft.review.reviewed);
      setEditing(false);
    }
    setSavedDraft(null);
  };

  const discardDraft = () => {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {}
    setSavedDraft(null);
  };

  function changeSettings(next: Settings) {
    if (next.tone !== settings.tone) setMsgTone(next.tone);
    if (!next.keepDraft) {
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {}
      setSavedDraft(null);
    }
    saveSettings(next);
    setSettings(next);
    announce("Settings saved");
  }

  function clearDevice() {
    try {
      localStorage.removeItem(DRAFT_KEY);
      localStorage.removeItem(SETTINGS_KEY);
      localStorage.removeItem(TERMS_KEY);
    } catch {}
    setTerms([]);
    setUsedTerms([]);
    setSavedDraft(null);
    setSettings(DEFAULT_SETTINGS);
    setMsgTone(DEFAULT_SETTINGS.tone);
    applyTheme(DEFAULT_SETTINGS.theme);
    announce("Everything saved in this browser was removed");
  }

  // Persist draft in localStorage
  useEffect(() => {
    if (hydrated && !settings.keepDraft) {
      setDraftSaved(false);
      return;
    }
    // Keep the saved request until the user restores it, discards it, or starts a new one.
    if (!hydrated || (savedDraft && !text && !answersText && !result)) return;
    if (savedDraft) setSavedDraft(null);
    try {
      const hasTicks = Object.keys(checkedFields).length > 0;
      if (text || answersText || hasTicks || result) {
        const payload: SavedDraft = {
          v: DRAFT_VERSION,
          text,
          ...(answersText ? { answers: answersText } : {}),
          ...(hasTicks ? { checkedFields } : {}),
          ...(result ? { review: { reviewed, result } } : {}),
        };
        localStorage.setItem(DRAFT_KEY, JSON.stringify(payload));
        setDraftSaved(true);
      } else {
        localStorage.removeItem(DRAFT_KEY);
        setDraftSaved(false);
      }
    } catch {
      setDraftSaved(false);
    }
  }, [text, answersText, checkedFields, result, reviewed, hydrated, savedDraft, settings.keepDraft]);

  // Scroll matching evidence mark into view on card hover/focus
  useEffect(() => {
    if (!activeItemId) return;
    const selector = `mark[data-item-ids~="${CSS.escape(activeItemId)}"]`;
    const mark =
      requestContainerRef.current?.querySelector<HTMLElement>(selector) ??
      answersContainerRef.current?.querySelector<HTMLElement>(selector);
    if (mark && typeof mark.scrollIntoView === "function") {
      mark.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [activeItemId]);

  function announce(message: string) {
    setAnnouncement("");
    requestAnimationFrame(() => setAnnouncement(message));
  }

  function applyItemsUpdate(
    nextItems: Item[],
    modeUsedOverride?: Mode,
    announceMsg = "Review updated",
  ) {
    const derived = derive(nextItems, result?.projectType);
    setResult((prev) =>
      prev
        ? {
          ...prev,
          items: nextItems,
          ...derived,
          modeUsed: modeUsedOverride ?? prev.modeUsed,
        }
        : null,
    );
    announce(announceMsg);
  }

  function beginEditItem(item: Item) {
    setAddingItem(false);
    setEditingItemId(item.id);
    setEditField(item.field);
    setEditLabel(item.label);
    setEditQuote(item.quote ?? "");
    setEditReason(item.reason);
  }

  function beginAddItem() {
    setEditingItemId(null);
    setAddingItem(true);
    setEditField("scope");
    setEditLabel("confirmed");
    setEditQuote("");
    setEditReason("");
  }

  function saveItemEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!result) return;
    const combinedSource = `${reviewed}\n${mergedAnswers}`;
    const trimmedQuote =
      editLabel === "missing" ? null : editQuote.trim() || null;
    const spec = checklistFor(result.projectType).byField[editField];
    const cleanReason = (editReason.trim() || "Updated during review.").slice(
      0,
      160,
    );
    const quoteMatched =
      editLabel === "missing" ||
      (!!trimmedQuote && combinedSource.includes(trimmedQuote));

    if (addingItem) {
      const newItem: Item = {
        id: `item_${editField}_${Date.now()}`,
        field: editField,
        label: editLabel,
        quote: trimmedQuote,
        reason: cleanReason,
        question:
          editLabel === "confirmed" ? null : (spec?.defaultQuestion ?? null),
        impact: spec?.defaultImpact ?? "scope",
        needsReview: editLabel !== "missing" && !quoteMatched,
      };
      applyItemsUpdate([...result.items, newItem]);
      setAddingItem(false);
      return;
    }

    if (!editingItemId) return;
    const nextItems = result.items.map((it) => {
      if (it.id !== editingItemId) return it;
      return {
        ...it,
        label: editLabel,
        quote: trimmedQuote,
        reason: cleanReason,
        question:
          editLabel === "confirmed"
            ? null
            : (it.question ?? spec?.defaultQuestion ?? null),
        needsReview: editLabel !== "missing" && !quoteMatched,
      };
    });
    applyItemsUpdate(nextItems);
    setEditingItemId(null);
  }

  function acceptItem(id: string) {
    if (!result) return;
    const nextItems = result.items.map((it) =>
      it.id === id ? { ...it, needsReview: false } : it,
    );
    applyItemsUpdate(nextItems);
  }

  function deleteItem(id: string) {
    if (!result) return;
    if (activeItemId === id) setActiveItemId(null);
    if (editingItemId === id) setEditingItemId(null);
    const nextItems = result.items.filter((it) => it.id !== id);
    applyItemsUpdate(nextItems);
  }

  function toggleChecklistItem(field: string, currentDone: boolean) {
    setCheckedFields((prev) => ({ ...prev, [field]: !currentDone }));
  }

  function showToast(msg: string, durationMs = 2500) {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(msg);
    toastTimerRef.current = setTimeout(() => setToast(""), durationMs);
  }

  async function review(input = text, projectType?: ProjectType) {
    const reqText = input;
    setError(null);
    if (reqText.trim().length < 10)
      return setError({
        message: "Paste at least a sentence so there is something to review.",
      });
    if (reqText.length > MAX)
      return setError({
        message:
          "This request is over 5,000 characters. Shorten it and try again.",
      });

    if (phaseTimerRef.current) {
      clearTimeout(phaseTimerRef.current);
      phaseTimerRef.current = null;
    }
    const reqId = ++requestIdRef.current;
    setLoading(true);
    setLoadingPhase("rules");
    // Only move to the AI status line if the server request is still pending after the quick rules check window.
    phaseTimerRef.current = setTimeout(() => {
      if (requestIdRef.current === reqId) setLoadingPhase("ai");
    }, 300);
    let r: ReviewResponse;
    let fb = false;
    try {
      const outcome = await submitHybridReview(reqText, projectType);
      if (reqId !== requestIdRef.current) return;
      if (!outcome.ok) {
        if (outcome.kind === "bad_request" && textRef.current !== reqText) {
          return;
        }
        setError(outcome.alert);
        return;
      }
      r = outcome.response;
      fb = outcome.fellBack;

      if (reqId !== requestIdRef.current) return;
      if (textRef.current !== reqText) return;

      // Seed initial checklist ticks from confirmed status when starting a fresh review
      const initialTicks: Record<string, boolean> = {};
      for (const row of r.checklist) {
        initialTicks[row.field] = row.status === "confirmed";
      }

      setResult(r);
      setReviewed(reqText);
      setCheckedFields(initialTicks);
      setMergedAnswers("");
      setMergeSummary(null);
      setEditingItemId(null);
      setAddingItem(false);
      setActiveItemId(null);
      setEditing(false);
      setFellBack(fb);
      setTab("items");
      setQOrder([]);
      setEditingQ(null);
      setHiddenQs([]);
      setOpenItems({});
      setHistory([]);
      setOrigQuestions(Object.fromEntries(r.items.map((it) => [it.id, it.question])));
      announce("Review updated");
    } finally {
      if (reqId === requestIdRef.current) {
        if (phaseTimerRef.current) {
          clearTimeout(phaseTimerRef.current);
          phaseTimerRef.current = null;
        }
        setLoading(false);
        setLoadingPhase("idle");
      }
    }
  }

  // Shared by pasted answers and answers that arrive through the client link.
  function applyMerged(prevResult: ReviewResponse, nextResult: ReviewResponse, answersText: string, source: string) {
    const summary = computeMergeSummary(prevResult, nextResult);
    if (summary.changes.length || summary.prevScore !== summary.nextScore) {
      setHistory((h) => [...h, { at: new Date().toISOString(), source, prevScore: summary.prevScore, nextScore: summary.nextScore, changes: summary.changes }]);
    }
    setResult(nextResult);
    setMergedAnswers(answersText);
    setMergeSummary(summary);
    setCheckedFields((prev) => {
      const next = { ...prev };
      for (const row of nextResult.checklist) {
        if (row.status === "confirmed" && !(row.field in next)) {
          next[row.field] = true;
        } else if (row.status === "confirmed") {
          const prevRow = prevResult.checklist.find(
            (p) => p.field === row.field,
          );
          if (prevRow && prevRow.status !== "confirmed") {
            next[row.field] = true;
          }
        }
      }
      return next;
    });
  }

  // The client answered through the link: update the score, items and questions as if the answers were pasted.
  function applyClientAnswers(nextResult: ReviewResponse, answersText: string, silentToast = false) {
    if (!result) return;
    applyMerged(result, nextResult, answersText, "Client link");
    if (!silentToast) {
      announce("Client answers added to the review");
      showToast("Client answers added to the review");
    }
  }

  function handleClientApproved() {
    announce("Client approved the brief");
    showToast("Client approved the brief", 3500);
  }

  async function handleUpdateReviewWithAnswers(e: React.FormEvent) {
    e.preventDefault();
    if (!result || loading) return;
    setAnswersError(null);

    if (answersText.trim().length < 2) {
      setAnswersError({ message: "Paste the client's answers before updating." });
      return;
    }
    if (answersText.length > MAX) {
      setAnswersError({
        message: "Answers are over 5,000 characters. Shorten them and try again.",
      });
      return;
    }

    const prevResult = result;
    setLoading(true);
    try {
      const { response: nextResult } = await submitAnswerMerge({
        text: reviewed || text,
        answers: answersText,
        prevItems: prevResult.items,
        projectType: prevResult.projectType,
      });

      applyMerged(prevResult, nextResult, answersText, "Pasted answers");
      announce("Review updated");
      requestAnimationFrame(() => {
        mergeSummaryRef.current?.focus();
      });
    } catch (err) {
      if (err instanceof MergeRateLimitError) {
        setAnswersError({
          message: err.info.message,
          tip: err.info.tip,
        });
        return;
      }
      setAnswersError({
        message: "Could not update the review. Try again shortly.",
      });
    } finally {
      setLoading(false);
    }
  }

  async function copy(content: string, msg: string) {
    try {
      await navigator.clipboard.writeText(content);
      showToast(msg);
    } catch {
      showToast("Copy failed. Select the text and copy it by hand.");
    }
  }

  function download() {
    if (!result) return;
    const md = [
      briefMd(result, usedTerms),
      "## Questions for the client\n\n" + questionsText(orderedQs, msgTone, usedTerms),
      checklistMd(result, checkedFields),
    ].join("\n\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
    a.download = "brief.md";
    a.click();
    URL.revokeObjectURL(a.href);
    showToast("Downloaded brief.md");
  }

  function tryVague() {
    textRef.current = VAGUE_SAMPLE;
    setText(VAGUE_SAMPLE);
    void review(VAGUE_SAMPLE);
  }

  const stale = result && text !== reviewed;
  const counts = result
    ? (Object.fromEntries(
      ORDER.map((l) => [l, result.items.filter((i) => i.label === l).length]),
    ) as Record<Label, number>)
    : null;
  const t = result ? tone(result.brief.clarityBand) : null;
  const items = result
    ? [...result.items].sort(
      (a, b) => ORDER.indexOf(a.label) - ORDER.indexOf(b.label),
    )
    : [];

  const orderedQs = result ? orderQuestions(result.questions, qOrder).filter((q) => !hiddenQs.includes(q.field)) : [];
  const rankOf = (field: Field) => result?.questions.findIndex((q) => q.field === field) ?? 0;
  const questionsChanged =
    hiddenQs.length > 0 ||
    qOrder.length > 0 ||
    Boolean(result?.items.some((it) => it.id in origQuestions && it.question !== origQuestions[it.id]));

  function removeQuestion(field: Field) {
    setHiddenQs((h) => [...h, field]);
    announce("Question removed from the message");
  }

  function restoreQuestions() {
    if (!result) return;
    setHiddenQs([]);
    setQOrder([]);
    setEditingQ(null);
    const next = result.items.map((it) => (it.id in origQuestions ? { ...it, question: origQuestions[it.id] } : it));
    applyItemsUpdate(next, undefined, "Original questions restored");
  }

  function moveQuestion(field: Field, dir: -1 | 1) {
    const fields = orderedQs.map((q) => q.field);
    const i = fields.indexOf(field);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= fields.length) return;
    [fields[i], fields[j]] = [fields[j], fields[i]];
    setQOrder(fields);
    announce(`Question moved to position ${j + 1}`);
  }

  function saveQuestion(field: Field) {
    if (!result) return;
    const text = qDraft.trim();
    if (!text || text.length > 200) return;
    // The question shown for a field comes from its first unconfirmed item (lib/brief rankQuestions).
    const idx = result.items.findIndex((it) => it.field === field && it.label !== "confirmed");
    if (idx < 0) return;
    const next = result.items.map((it, n) => (n === idx ? { ...it, question: text } : it));
    setEditingQ(null);
    applyItemsUpdate(next, undefined, "Question updated");
  }

  const btn =
    "inline-flex min-h-11 items-center justify-center rounded-full px-5 text-sm font-semibold transition-colors active:translate-y-px disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed";
  const primary = `${btn} bg-gradient-to-b from-primary to-primary-hover text-white shadow-soft hover:bg-primary-hover`;
  const secondary = `${btn} border border-line bg-surface text-ink hover:bg-canvas`;
  const moreActions = [
    {
      id: "copy-questions-button",
      label: "Copy questions",
      run: () => result && void copy(questionsText(orderedQs, msgTone, usedTerms), "Questions copied"),
    },
    {
      id: "copy-checklist-button",
      label: "Copy checklist",
      run: () =>
        result &&
        void copy(checklistMd(result, checkedFields), "Checklist copied"),
    },
    { id: "download-md-button", label: "Download .md", run: download },
    { id: "save-brief-pdf-button", label: "Save as PDF", run: () => window.print() },
  ];

  const renderHighlightedRun = (
    sourceText: string,
    sourceItems: Item[],
    keyPrefix: string,
  ) =>
    buildHighlightSegments(sourceText, sourceItems).map((seg) => {
      if (!seg.label || !seg.itemId) {
        return <span key={`${keyPrefix}-${seg.key}`}>{seg.text}</span>;
      }
      const isActive =
        activeItemId !== null && seg.itemIds.includes(activeItemId);
      return (
        <mark
          key={`${keyPrefix}-${seg.key}`}
          data-id={seg.itemId}
          data-item-ids={seg.itemIds.join(" ")}
          data-testid={`evidence-mark-${seg.itemId}`}
          title={LABEL[seg.label].word}
          onMouseEnter={() => setActiveItemId(seg.itemId)}
          onMouseLeave={() => setActiveItemId(null)}
          className={`rounded px-0.5 text-ink transition-shadow ${LABEL[seg.label].mark} ${isActive ? "ring-2 ring-primary ring-offset-1" : ""
            }`}
        >
          {seg.text}
          <span className="sr-only"> ({LABEL[seg.label].word})</span>
        </mark>
      );
    });

  return (
    <>
    <div className="flex min-h-screen flex-col print:hidden">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-3 focus:font-semibold"
      >
        Skip to content
      </a>

      {/* Screen-reader live announcement for review updates */}
      <div
        role="status"
        aria-live="polite"
        data-testid="sr-announcement"
        className="sr-only"
      >
        {announcement}
      </div>

      <header className="relative z-30 flex flex-wrap items-center justify-between gap-3 border-b border-line/70 bg-surface/80 px-4 py-3 backdrop-blur sm:px-8">
        <div className="flex items-center gap-4">
          <h1 className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight">
            {/* eslint-disable-next-line @next/next/no-img-element -- tiny static SVG, no optimisation needed */}
            <img src="/logo.svg" alt="" width={34} height={34} />
            <span>
              <span className="text-ink">Brief</span>
              <span className="text-link">Ready</span>
            </span>
          </h1>
          <p className="hidden border-l border-line pl-4 text-sm text-muted md:block">
            Check a client request before you quote
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {result && (
          <details
            ref={samplesRef}
            className="relative max-sm:hidden"
            onKeyDown={(e) =>
              e.key === "Escape" && samplesRef.current?.removeAttribute("open")
            }
          >
            <summary
              data-testid="sample-selector-button"
              className="flex min-h-11 cursor-pointer list-none items-center gap-1 text-sm font-semibold text-ink"
            >
              Try a sample <Icon name="chevron" className="size-4" />
            </summary>
            <ul className="absolute right-0 z-10 mt-2 w-56 rounded-2xl border border-line/70 bg-surface p-1.5 shadow-lift">
              {samples.samples.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    data-testid={`sample-option-${s.id}`}
                    className="min-h-11 w-full cursor-pointer rounded-xl px-3 text-left text-sm hover:bg-canvas"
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
          )}
          <CompareDialog
            onUse={(t) => {
              setText(t);
              setEditing(true);
              setError(null);
              setTimeout(() => document.getElementById("req")?.focus(), 0);
            }}
          />
          <SettingsDialog settings={settings} onChange={changeSettings} onClearAll={clearDevice} />
        </div>
      </header>

      <p
        data-testid="privacy-banner"
        className="mx-4 mt-4 rounded-2xl bg-banner/80 px-4 py-2.5 text-sm text-ink ring-1 ring-line/60 sm:mx-8"
      >
        Draft for review: check every item before sending. The text is sent to an AI provider; emails and phone numbers are removed first.
      </p>

      {savedDraft && (
        <div
          role="status"
          data-testid="restore-draft"
          className="mx-4 mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-surface px-4 py-2.5 text-sm text-ink ring-1 ring-line/60 sm:mx-8"
        >
          <span>Your last request is saved in this browser.</span>
          <button type="button" data-testid="restore-draft-button" onClick={restoreDraft} className="min-h-9 font-semibold text-link underline underline-offset-2">
            Restore it
          </button>
          <button type="button" data-testid="discard-draft-button" onClick={discardDraft} className="min-h-9 text-muted underline underline-offset-2">
            Discard
          </button>
        </div>
      )}

      {fellBack && result && (
        <p
          role="status"
          data-testid="fallback-state"
          className="mx-4 mt-2 flex items-center gap-2 rounded-2xl bg-warn-bg px-4 py-2.5 text-sm text-warn sm:mx-8"
        >
          <Icon name="info" className="size-4" /> AI is unavailable, so
          this review used the built-in rules.
        </p>
      )}

      {/* Mobile sticky Clarity bar */}
      {result && t && (
        <div
          data-testid="mobile-sticky-clarity"
          className="sticky top-0 z-20 mx-4 mt-3 rounded-2xl border border-line/80 bg-surface/95 px-4 py-2.5 shadow-soft backdrop-blur sm:mx-8 lg:hidden"
        >
          <div className="flex items-center justify-between gap-3">
          <div className="flex items-baseline gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted">
              Clarity
            </span>
            <span className={`text-lg font-extrabold tabular-nums ${t.text}`}>
              {result.clarityScore}
            </span>
            <span className="text-xs font-semibold text-muted">/ 100</span>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${t.text} ${t.bg}`}
          >
            {result.brief.clarityBand}
          </span>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-line" aria-hidden="true">
            <div
              className={`h-1.5 rounded-full ${t.bar}`}
              style={{ width: `${Math.max(result.clarityScore, 2)}%` }}
            />
          </div>
        </div>
      )}

      <main
        id="main"
        className="grid flex-1 gap-5 p-4 sm:gap-6 sm:p-8 lg:grid-cols-2"
      >
        {/* Request */}
        <section
          aria-labelledby="req-h"
          className="flex min-w-0 flex-col rounded-[28px] border border-line/70 bg-surface p-5 shadow-soft sm:p-6 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:self-start lg:overflow-y-auto"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2
              id="req-h"
              className="text-xs font-semibold uppercase tracking-wide text-muted"
            >
              Original request
            </h2>
            {result && !editing && (
              <button
                type="button"
                data-testid="request-expand-button"
                aria-expanded={reqOpen}
                aria-controls="req-body"
                onClick={() => setReqOpen((o) => !o)}
                className="-my-3 min-h-11 cursor-pointer text-xs font-semibold text-link sm:hidden"
              >
                {reqOpen ? "Show less" : "Tap to expand"}
              </button>
            )}
          </div>
          {editing || !result ? (
            <>
              <label htmlFor="req" className="sr-only">
                Client request
              </label>
              <textarea
                id="req"
                data-testid="paste-textarea"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !loading) {
                    e.preventDefault();
                    void review();
                  }
                }}
                placeholder="Paste the client's message here, exactly as they sent it."
                className="h-44 resize-y rounded-2xl border border-line bg-canvas/40 p-4 text-base leading-relaxed focus:border-primary focus:bg-surface focus:outline-none lg:h-52"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "req-tip req-count input-error" : "req-tip req-count"}
              />
              <p id="req-tip" className="mt-2 text-xs text-muted">
                Tip: remove names, phone numbers and emails before pasting.
              </p>
            </>
          ) : (
            <div id="req-body" className="flex-1">
              <div ref={requestContainerRef} data-testid="evidence-text">
                <p
                  className={`whitespace-pre-wrap break-words text-lg leading-loose ${reqOpen ? "" : "max-sm:line-clamp-3"}`}
                >
                  {renderHighlightedRun(reviewed, result.items, "req")}
                </p>
              </div>

              {mergedAnswers && (
                <div
                  ref={answersContainerRef}
                  data-testid="client-answers-evidence"
                  className={`mt-5 border-t border-line pt-4 ${reqOpen ? "" : "max-sm:hidden"}`}
                >
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
                    Client&apos;s answers
                  </h3>
                  <p className="whitespace-pre-wrap break-words text-lg leading-loose">
                    {renderHighlightedRun(mergedAnswers, result.items, "ans")}
                  </p>
                </div>
              )}

              <p
                className={`mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted ${reqOpen ? "" : "max-sm:hidden"}`}
                aria-hidden="true"
              >
                <span className="flex items-center gap-1.5">
                  <span className="h-3 w-5 rounded-sm border-b-2 border-ok bg-ok-bg" />
                  Confirmed
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-3 w-5 rounded-sm border-b-2 border-dashed border-warn bg-warn-bg" />
                  Unclear
                </span>
                <span>Missing items have no words to highlight</span>
              </p>
              <button
                type="button"
                data-testid="edit-request-button"
                onClick={() => setEditing(true)}
                className={`mt-2 min-h-11 cursor-pointer text-sm font-semibold text-link underline ${reqOpen ? "" : "max-sm:hidden"}`}
              >
                Edit request
              </button>
            </div>
          )}

          {error && (
            <div
              id="input-error"
              role="alert"
              data-testid="input-error"
              className="mt-3 rounded-2xl bg-bad-bg px-4 py-2.5 text-sm text-bad"
            >
              <p>{error.message}</p>
              {error.tip && <p className="mt-1">{error.tip}</p>}
            </div>
          )}

          <div
            className={`mt-4 flex items-center justify-between gap-2 ${result && !editing && !reqOpen ? "max-sm:hidden" : ""}`}
          >
            <span
              id="req-count"
              data-testid="character-counter"
              className={`text-xs ${text.length > MAX ? "font-semibold text-bad" : "text-muted"}`}
            >
              {text.length} / {MAX}
            </span>
            {text && !loading && (editing || !result) && (
              <button
                type="button"
                data-testid="clear-request-button"
                onClick={() => {
                  setText("");
                  setError(null);
                  document.getElementById("req")?.focus();
                }}
                className="ml-auto min-h-11 cursor-pointer px-3 text-sm font-semibold text-muted hover:text-ink"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              data-testid="review-request-button"
              onClick={() => void review()}
              disabled={loading || text.length > MAX}
              className={`${primary} gap-2`}
            >
              {loading && <Icon name="loader" className="size-4 animate-spin" />}
              {loading
                ? loadingPhase === "ai"
                  ? "Rules done — AI double-checking..."
                  : "Reviewing..."
                : stale
                  ? "Review again"
                  : "Review request"}
            </button>
          </div>
          {loading && result && (
            <div role="status" data-testid="review-loading-status" className="mt-3 space-y-1.5">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-line" aria-hidden="true">
                <div className="h-full w-2/3 animate-pulse rounded-full bg-primary" />
              </div>
              <p className="text-xs font-medium text-muted">
                {loadingPhase === "ai"
                  ? "Rules done — AI double-checking..."
                  : "Checking 10 items…"}
              </p>
            </div>
          )}
        </section>

        {/* Result */}
        <section
          aria-labelledby="res-h"
          aria-busy={loading}
          className="flex min-w-0 flex-col rounded-[28px] border border-line/70 bg-surface p-5 shadow-soft sm:p-6"
        >
          {!result && loading ? (
            <div data-testid="review-loading" className="flex flex-1 flex-col gap-4 py-2">
              <div className="flex items-center gap-4" aria-hidden="true">
                <div className="size-24 animate-pulse rounded-full bg-canvas ring-1 ring-line" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-1/3 animate-pulse rounded-full bg-canvas" />
                  <div className="h-6 w-1/2 animate-pulse rounded-full bg-canvas" />
                </div>
              </div>
              {[0, 1, 2, 3].map((n) => (
                <div key={n} className="h-16 animate-pulse rounded-2xl bg-canvas" aria-hidden="true" />
              ))}
              <div className="space-y-1.5">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-line" aria-hidden="true">
                  <div className="h-full w-2/3 animate-pulse rounded-full bg-primary" />
                </div>
                <p id="res-h" role="status" data-testid="review-loading-status" className="text-center text-sm text-muted">
                  {loadingPhase === "ai"
                    ? "Rules done — AI double-checking..."
                    : "Checking 10 items…"}
                </p>
              </div>
            </div>
          ) : !result ? (
            <div data-testid="empty-state" className="flex flex-1 flex-col gap-4 py-2">
              <div className="flex items-baseline justify-between gap-3">
                <h2 id="res-h" className="text-lg font-bold">Try a sample</h2>
                <button
                  type="button"
                  data-testid="try-example-button"
                  onClick={tryVague}
                  disabled={loading}
                  className="min-h-11 cursor-pointer text-sm font-semibold text-link hover:underline"
                >
                  Review the vague one
                </button>
              </div>
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {samples.samples.map((sm) => (
                  <li key={sm.id}>
                    <button
                      type="button"
                      data-testid={`sample-option-${sm.id}`}
                      onClick={() => {
                        setText(sm.text);
                        setEditing(true);
                        setError(null);
                        document.getElementById("req")?.focus();
                      }}
                      className="flex h-full w-full cursor-pointer flex-col gap-1 rounded-2xl border border-line bg-canvas/40 p-3.5 text-left transition-colors hover:border-link/60 hover:bg-canvas"
                    >
                      <span className="text-sm font-semibold text-ink">{sm.title}</span>
                      <span className="line-clamp-2 text-xs text-muted">{sm.text}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <>
              <div
                data-testid="clarity-gauge"
                className="flex items-center gap-4 max-sm:sr-only"
                role="meter"
                aria-label="Clarity score"
                aria-valuenow={result.clarityScore}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <ScoreRing score={result.clarityScore} stroke={t!.stroke} />
                <div>
                  <p className="text-xs font-semibold text-muted">Clarity score</p>
                  <h2 id="res-h" data-testid="clarity-score-text" className="mt-0.5 flex items-baseline gap-1">
                    <span className={`font-display text-4xl font-bold tabular-nums ${t!.text}`}>{result.clarityScore}</span>
                    <span className="text-sm font-semibold text-muted">/ 100</span>
                    <span className="sr-only">: {result.brief.clarityBand}</span>
                  </h2>
                  <span className={`mt-1 inline-block rounded-full px-3 py-1 text-xs font-semibold ${t!.text} ${t!.bg}`} aria-hidden="true">
                    {result.brief.clarityBand}
                  </span>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted">
                <span id="type-label">Checked as</span>
                <div role="group" aria-labelledby="type-label" className="flex rounded-full bg-canvas p-1 ring-1 ring-line">
                  {(Object.keys(PROJECT_TYPES) as ProjectType[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      data-testid={`type-${p}`}
                      aria-pressed={result.projectType === p}
                      disabled={loading}
                      onClick={() => result.projectType !== p && void review(reviewed || text, p)}
                      className={`min-h-9 cursor-pointer rounded-full px-3 text-sm font-semibold disabled:cursor-wait ${result.projectType === p ? "bg-primary text-white" : "text-muted hover:text-ink"}`}
                    >
                      {PROJECT_TYPES[p]}
                    </button>
                  ))}
                </div>
                <span className="text-xs">Switching checks the request again with that checklist.</span>
              </div>
              <ul
                className="mt-3 grid grid-cols-3 gap-2 max-sm:hidden"
                aria-label="Items by status"
              >
                {(["confirmed", "unclear", "missing"] as Label[]).map((l) => (
                  <li
                    key={l}
                    className="rounded-2xl bg-canvas/60 px-3 py-2.5 ring-1 ring-line/70"
                  >
                    <span
                      className={`flex items-center gap-1 text-xs font-semibold ${LABEL[l].text}`}
                    >
                      <Icon name={LABEL[l].icon} />
                      {LABEL[l].word}
                    </span>
                    <span className="text-xl font-bold tabular-nums">
                      {counts![l]}
                    </span>
                  </li>
                ))}
              </ul>

              {/* Phase 2: Updated from the client's answers summary card */}
              {mergeSummary && (
                <div
                  data-testid="merge-summary-card"
                  className="mt-3 rounded-2xl border border-line/70 bg-canvas/60 p-4"
                >
                  <h3
                    ref={mergeSummaryRef}
                    tabIndex={-1}
                    className="text-sm font-bold text-ink focus:outline-none"
                  >
                    Updated from the client&apos;s answers
                  </h3>
                  {mergeSummary.changes.length > 0 ? (
                    <ul className="mt-2 space-y-1.5">
                      {mergeSummary.changes.map((ch) => (
                        <li
                          key={ch.field}
                          className="flex flex-wrap items-center gap-2 text-sm"
                        >
                          <span className="font-semibold text-ink">
                            {ch.title}:
                          </span>
                          <Badge label={ch.prevLabel} />
                          <span aria-hidden="true" className="text-muted">
                            →
                          </span>
                          <Badge label={ch.nextLabel} />
                          {ch.quote && <q className="text-muted">{ch.quote}</q>}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1.5 text-sm text-muted">
                      No item labels changed from these answers.
                    </p>
                  )}
                  <p className="mt-2.5 text-sm font-semibold text-ink">
                    Clarity score: {mergeSummary.prevScore} →{" "}
                    {mergeSummary.nextScore}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {mergeSummary.remainingQuestions} questions left to ask.
                  </p>
                </div>
              )}

              {stale && (
                <p className="mt-2 text-xs text-muted">
                  The request has changed since this review. Select Review again
                  to update it.
                </p>
              )}

              <div
                role="tablist"
                aria-label="Result views"
                className="mt-4 max-sm:mt-0 grid grid-cols-2 gap-1 rounded-2xl bg-canvas p-1 ring-1 ring-line sm:flex sm:overflow-x-auto sm:overflow-y-hidden sm:rounded-full"
                onKeyDown={(e) => {
                  const d =
                    e.key === "ArrowRight"
                      ? 1
                      : e.key === "ArrowLeft"
                        ? -1
                        : 0;
                  if (!d) return;
                  const next =
                    TABS[(TABS.indexOf(tab) + d + TABS.length) % TABS.length];
                  setTab(next);
                  document.getElementById(`tab-${next}`)?.focus();
                }}
              >
                {TABS.map((tItem) => (
                  <button
                    key={tItem}
                    type="button"
                    id={`tab-${tItem}`}
                    data-testid={`tab-${tItem}`}
                    role="tab"
                    aria-selected={tab === tItem}
                    aria-controls="tab-panel"
                    tabIndex={tab === tItem ? 0 : -1}
                    onClick={() => setTab(tItem)}
                    className={`min-h-11 shrink-0 cursor-pointer whitespace-nowrap rounded-xl px-2 text-sm sm:rounded-full sm:px-4 transition-colors ${tab === tItem
                        ? "bg-surface font-semibold text-link shadow-soft"
                        : "font-medium text-muted hover:text-ink"
                      }`}
                  >
                    {tItem === "questions"
                      ? `Questions (${orderedQs.length})`
                      : tItem[0].toUpperCase() + tItem.slice(1)}
                  </button>
                ))}
              </div>

              <div
                id="tab-panel"
                role="tabpanel"
                aria-labelledby={`tab-${tab}`}
                tabIndex={0}
                className="mt-3 flex-1 space-y-2"
              >
                {tab === "items" && (
                  <>
                    <div className="flex items-center justify-between gap-2 pb-1">
                      <span className="text-xs text-muted">
                        Missing first, then Unclear, then Confirmed
                      </span>
                      <button
                        type="button"
                        data-testid="add-item-button"
                        onClick={beginAddItem}
                        className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full border border-line bg-surface px-4 text-xs font-semibold text-link hover:bg-canvas"
                      >
                        + Add item
                      </button>
                    </div>

                    {addingItem && (
                      <form
                        onSubmit={saveItemEdit}
                        data-testid="item-editor-new"
                        className="space-y-3 rounded-2xl border border-primary/40 bg-canvas/60 p-4"
                      >
                        <div className="grid gap-3 sm:grid-cols-2">
                          <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                            <span>Checklist field</span>
                            <select
                              data-testid="editor-field-select"
                              value={editField}
                              onChange={(e) =>
                                setEditField(e.target.value as Field)
                              }
                              className="min-h-11 rounded-xl border border-line bg-surface px-3 text-sm font-normal text-ink"
                            >
                              {checklistFor(result.projectType).list.map((spec) => (
                                <option key={spec.field} value={spec.field}>
                                  {spec.title}
                                </option>
                              ))}
                              <option value="other">Other</option>
                            </select>
                          </label>
                          <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                            <span>Label</span>
                            <select
                              data-testid="editor-label-select"
                              value={editLabel}
                              onChange={(e) =>
                                setEditLabel(e.target.value as Label)
                              }
                              className="min-h-11 rounded-xl border border-line bg-surface px-3 text-sm font-normal text-ink"
                            >
                              <option value="confirmed">Confirmed</option>
                              <option value="unclear">Unclear</option>
                              <option value="missing">Missing</option>
                            </select>
                          </label>
                        </div>

                        {editLabel !== "missing" && (
                          <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                            <span>Wording / quote</span>
                            <input
                              type="text"
                              data-testid="editor-quote-input"
                              value={editQuote}
                              onChange={(e) => setEditQuote(e.target.value)}
                              placeholder="Exact words from the client request"
                              className="min-h-11 rounded-xl border border-line bg-surface px-3 text-sm font-normal text-ink"
                            />
                          </label>
                        )}

                        <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                          <span>Explanation</span>
                          <input
                            type="text"
                            maxLength={160}
                            data-testid="editor-reason-input"
                            value={editReason}
                            onChange={(e) => setEditReason(e.target.value)}
                            placeholder="Why is this confirmed, unclear, or missing?"
                            className="min-h-11 rounded-xl border border-line bg-surface px-3 text-sm font-normal text-ink"
                          />
                        </label>

                        <div className="flex flex-wrap justify-end gap-2">
                          <button
                            type="button"
                            data-testid="editor-cancel-button"
                            onClick={() => setAddingItem(false)}
                            className={secondary}
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            data-testid="editor-save-button"
                            className={primary}
                          >
                            Save item
                          </button>
                        </div>
                      </form>
                    )}

                    {items.map((i) => {
                      const row = result.checklist.find(
                        (c) => c.field === i.field,
                      );
                      const fieldTitle =
                        row?.title ??
                        checklistFor(result.projectType).byField[i.field]?.title ??
                        i.field;

                      if (editingItemId === i.id) {
                        return (
                          <form
                            key={i.id}
                            onSubmit={saveItemEdit}
                            data-testid={`item-editor-${i.id}`}
                            className="space-y-3 rounded-2xl border border-primary/40 bg-canvas/60 p-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-ink">
                                {fieldTitle}
                              </span>
                              <label className="flex items-center gap-2 text-xs font-semibold text-ink">
                                <span>Label</span>
                                <select
                                  data-testid="editor-label-select"
                                  value={editLabel}
                                  onChange={(e) =>
                                    setEditLabel(e.target.value as Label)
                                  }
                                  className="min-h-11 rounded-xl border border-line bg-surface px-3 text-sm font-normal text-ink"
                                >
                                  <option value="confirmed">Confirmed</option>
                                  <option value="unclear">Unclear</option>
                                  <option value="missing">Missing</option>
                                </select>
                              </label>
                            </div>

                            {editLabel !== "missing" && (
                              <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                                <span>Wording / quote</span>
                                <input
                                  type="text"
                                  data-testid="editor-quote-input"
                                  value={editQuote}
                                  onChange={(e) => setEditQuote(e.target.value)}
                                  placeholder="Exact wording from the request"
                                  className="min-h-11 rounded-xl border border-line bg-surface px-3 text-sm font-normal text-ink"
                                />
                              </label>
                            )}

                            <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                              <span>Explanation</span>
                              <input
                                type="text"
                                maxLength={160}
                                data-testid="editor-reason-input"
                                value={editReason}
                                onChange={(e) => setEditReason(e.target.value)}
                                className="min-h-11 rounded-xl border border-line bg-surface px-3 text-sm font-normal text-ink"
                              />
                            </label>

                            <div className="flex flex-wrap justify-end gap-2">
                              <button
                                type="button"
                                data-testid="editor-cancel-button"
                                onClick={() => setEditingItemId(null)}
                                className={secondary}
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                data-testid="editor-save-button"
                                className={primary}
                              >
                                Save
                              </button>
                            </div>
                          </form>
                        );
                      }

                      return (
                        <article
                          key={i.id}
                          data-testid={`item-card-${i.id}`}
                          tabIndex={0}
                          onMouseEnter={() => {
                            if (i.quote) setActiveItemId(i.id);
                          }}
                          onMouseLeave={() => setActiveItemId(null)}
                          onFocus={() => {
                            if (i.quote) setActiveItemId(i.id);
                          }}
                          onBlur={(e) => {
                            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                              setActiveItemId(null);
                            }
                          }}
                          className={`flex items-start gap-3 rounded-2xl border bg-surface p-3.5 transition-shadow hover:shadow-soft ${activeItemId === i.id
                              ? "border-primary ring-2 ring-primary/25"
                              : "border-line/70"
                            }`}
                        >
                          <span
                            className={`w-1 shrink-0 self-stretch rounded-full ${LABEL[i.label].bar}`}
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="flex min-w-0 flex-col items-start gap-1.5 sm:flex-row sm:items-center sm:gap-3">
                                <Badge label={i.label} />
                                <h3 className="text-sm font-semibold">
                                  {fieldTitle}:{" "}
                                  {i.label === "missing"
                                    ? "To be confirmed"
                                    : `"${i.quote}"`}
                                </h3>
                              </div>

                              <div className="flex shrink-0 items-center gap-1">
                                <button
                                  type="button"
                                  data-testid={`edit-item-${i.id}`}
                                  aria-label={`Edit ${fieldTitle}`}
                                  onClick={() => beginEditItem(i)}
                                  className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-full px-3 text-xs font-semibold text-muted hover:bg-canvas hover:text-ink"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  data-testid={`delete-item-${i.id}`}
                                  aria-label={`Delete ${fieldTitle}`}
                                  onClick={() => deleteItem(i.id)}
                                  className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-full px-3 text-xs font-semibold text-muted hover:bg-bad-bg hover:text-bad"
                                >
                                  Delete
                                </button>
                              </div>
                            </div>

                            {(() => {
                              // Gaps open by default; Confirmed items stay short until opened.
                              const open = openItems[i.id] ?? i.label !== "confirmed";
                              return (
                                <>
                                  <button
                                    type="button"
                                    data-testid={`item-toggle-${i.id}`}
                                    aria-expanded={open}
                                    aria-controls={`item-more-${i.id}`}
                                    onClick={() => setOpenItems((o) => ({ ...o, [i.id]: !open }))}
                                    className="mt-1 inline-flex min-h-9 cursor-pointer items-center gap-1 text-xs font-semibold text-muted hover:text-ink"
                                  >
                                    {open ? "Less" : "More"}
                                    <Icon name="chevron" className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
                                  </button>
                                  {open && (
                                    <div id={`item-more-${i.id}`} className="space-y-1.5 text-sm">
                                      <p className="text-muted">{i.reason}</p>
                                      {i.question && i.label !== "confirmed" && (
                                        <p className="text-ink">
                                          <span className="font-semibold">Ask: </span>
                                          {i.question}
                                        </p>
                                      )}
                                    </div>
                                  )}
                                </>
                              );
                            })()}

                            {i.needsReview && (
                              <div
                                data-testid={`needs-review-panel-${i.id}`}
                                className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-warn-bg px-3 py-2 text-xs font-semibold text-warn"
                              >
                                <span className="flex items-center gap-1">
                                  <Icon name="alert" /> Check this quote against
                                  the request before sending
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    data-testid={`accept-item-${i.id}`}
                                    onClick={() => acceptItem(i.id)}
                                    className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full bg-warn px-3.5 text-xs font-semibold text-canvas hover:opacity-90"
                                  >
                                    Accept
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </>
                )}

                {tab === "brief" && (
                  <>
                    <h3 className="text-sm font-bold">{result.brief.title}</h3>
                    <p className="rounded-2xl bg-banner px-4 py-2.5 text-sm font-medium">
                      Built only from Confirmed items. Nothing is filled in on
                      the client&apos;s behalf.
                    </p>
                    <dl>
                      {result.checklist.map((c) => (
                        <div
                          key={c.field}
                          className="flex flex-col gap-0.5 border-b border-line py-2.5 sm:flex-row sm:gap-4"
                        >
                          <dt className="text-sm font-semibold sm:w-36 sm:shrink-0">
                            {c.title}
                          </dt>
                          <dd className="min-w-0">
                            <span
                              className={`text-sm font-semibold ${c.status === "confirmed"
                                  ? "text-ok"
                                  : "text-bad"
                                }`}
                            >
                              {shown(c)}
                            </span>
                            {note(c, result.items) && (
                              <span className="block text-xs text-muted">
                                {note(c, result.items)}
                              </span>
                            )}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    {history.length > 0 && (
                      <section data-testid="brief-history" className="space-y-2">
                        <h4 className="text-sm font-bold">History</h4>
                        <ol className="space-y-2">
                          {[...history].reverse().map((h) => (
                            <li key={h.at} className="rounded-2xl border border-line/70 p-3 text-sm">
                              <p className="text-xs text-muted">
                                {new Date(h.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}, {h.source}. Score {h.prevScore} → {h.nextScore}
                              </p>
                              <ul className="mt-1.5 space-y-1">
                                {h.changes.map((ch) => (
                                  <li key={ch.field} className="flex flex-wrap items-center gap-2">
                                    <span className="font-semibold">{ch.title}:</span>
                                    <Badge label={ch.prevLabel} />
                                    <span aria-hidden="true" className="text-muted">→</span>
                                    <Badge label={ch.nextLabel} />
                                    {ch.quote && <q className="text-muted">{ch.quote}</q>}
                                  </li>
                                ))}
                              </ul>
                            </li>
                          ))}
                        </ol>
                      </section>
                    )}
                  </>
                )}

                {tab === "checklist" && (
                  <div data-testid="checklist-view" className="space-y-4">
                    {([true, false] as const).map((isConfirmedGroup) => {
                      const rows = result.checklist.filter(
                        (c) => (c.status === "confirmed") === isConfirmedGroup,
                      );
                      return rows.length ? (
                        <div key={String(isConfirmedGroup)} className="space-y-2">
                          <h3 className="pt-1 text-xs font-semibold uppercase text-muted">
                            {isConfirmedGroup
                              ? "Confirmed"
                              : `To be confirmed (${rows.length})`}
                          </h3>
                          {rows.map((c) => {
                            const checked =
                              checkedFields[c.field] ??
                              c.status === "confirmed";
                            return (
                              <label
                                key={c.field}
                                data-testid={`checklist-row-${c.field}`}
                                className="flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl border border-line/70 p-3.5 transition-colors hover:bg-canvas/50"
                              >
                                <input
                                  type="checkbox"
                                  data-testid={`checklist-checkbox-${c.field}`}
                                  checked={checked}
                                  onChange={() =>
                                    toggleChecklistItem(c.field, checked)
                                  }
                                  className="peer sr-only"
                                />
                                <span
                                  aria-hidden="true"
                                  className={`flex size-5 shrink-0 items-center justify-center rounded border-2 peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-1 ${checked
                                      ? "border-primary bg-primary text-white"
                                      : "border-muted bg-surface"
                                    }`}
                                >
                                  {checked && <Icon name="check" />}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <p
                                    className={`text-sm font-medium ${checked
                                        ? "line-through text-muted"
                                        : "text-ink"
                                      }`}
                                  >
                                    {c.title}
                                  </p>
                                  {c.status === "confirmed" && (
                                    <p className="text-xs text-muted">
                                      {c.value}
                                    </p>
                                  )}
                                  {c.status === "unclear" && (
                                    <p className="text-xs text-muted">
                                      &quot;{c.value}&quot; needs a firm answer
                                    </p>
                                  )}
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      ) : null;
                    })}
                  </div>
                )}

                {tab === "questions" && (
                  <div data-testid="questions-view" className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm text-muted">
                        {result.questions.length} questions, most important
                        first. Send them as one message.
                      </p>
                      {result.questions.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2">
                          <div role="group" aria-label="Message tone" className="flex rounded-full bg-canvas p-1 ring-1 ring-line">
                            {(Object.keys(TONES) as Tone[]).map((t) => (
                              <button
                                key={t}
                                type="button"
                                data-testid={`tone-${t}`}
                                aria-pressed={msgTone === t}
                                onClick={() => setMsgTone(t)}
                                className={`min-h-9 cursor-pointer rounded-full px-3 text-sm font-semibold ${msgTone === t ? "bg-primary text-white" : "text-muted hover:text-ink"}`}
                              >
                                {TONES[t].label}
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            data-testid="questions-copy-button"
                            onClick={() => void copy(questionsText(orderedQs, msgTone, usedTerms), "Questions copied")}
                            className={`${secondary} gap-2`}
                          >
                            <Icon name="copy" className="size-4" />
                            Copy questions
                          </button>
                        </div>
                      )}
                    </div>
                    {result.questions.length > 0 && (
                      <p data-testid="tone-intro" className="text-sm text-ink">{TONES[msgTone].intro}</p>
                    )}
                    {questionsChanged && (
                      <button
                        type="button"
                        data-testid="questions-restore-button"
                        onClick={restoreQuestions}
                        className="min-h-9 cursor-pointer text-sm font-semibold text-link hover:underline"
                      >
                        Restore original questions
                      </button>
                    )}
                    <ol className="space-y-2">
                      {orderedQs.map((q, n) => (
                        <li
                          key={q.field}
                          data-testid={`question-${q.field}`}
                          className="flex flex-wrap gap-3 rounded-2xl border border-line/70 p-3.5 sm:flex-nowrap"
                        >
                          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
                            {n + 1}
                          </span>
                          {/* On phones the move and edit buttons wrap under the question instead of squeezing it. */}
                          <div className="min-w-0 flex-1 basis-[calc(100%-2.25rem)] sm:basis-0">
                            {editingQ === q.field ? (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  saveQuestion(q.field);
                                }}
                                className="space-y-2"
                              >
                                <label htmlFor={`q-edit-${q.field}`} className="sr-only">
                                  Edit question {n + 1}
                                </label>
                                <textarea
                                  id={`q-edit-${q.field}`}
                                  data-testid="question-edit-input"
                                  value={qDraft}
                                  maxLength={200}
                                  rows={2}
                                  autoFocus
                                  onChange={(e) => setQDraft(e.target.value)}
                                  className="w-full rounded-xl border border-line bg-surface p-2 text-sm"
                                />
                                <div className="flex gap-2">
                                  <button type="submit" data-testid="question-save-button" disabled={!qDraft.trim()} className={primary}>
                                    Save
                                  </button>
                                  <button type="button" onClick={() => setEditingQ(null)} className={secondary}>
                                    Cancel
                                  </button>
                                </div>
                              </form>
                            ) : (
                              <>
                                <p className="text-sm font-medium">{q.question}</p>
                                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                  <span
                                    data-testid={`question-priority-${q.field}`}
                                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${priorityOf(rankOf(q.field)).cls}`}
                                  >
                                    {priorityOf(rankOf(q.field)).word}
                                  </span>
                                  <span className="rounded-full border border-line bg-canvas px-2 py-0.5 text-xs font-semibold capitalize">
                                    {q.impact}
                                  </span>
                                  <button
                                    type="button"
                                    data-testid={`question-copy-${q.field}`}
                                    onClick={() => void copy(q.question, "Question copied")}
                                    className="ml-1 min-h-9 cursor-pointer px-1.5 text-xs font-semibold text-muted hover:text-ink"
                                  >
                                    Copy
                                  </button>
                                  <button
                                    type="button"
                                    data-testid={`question-remove-${q.field}`}
                                    aria-label={`Remove question ${n + 1}`}
                                    onClick={() => removeQuestion(q.field)}
                                    className="min-h-9 cursor-pointer px-1.5 text-xs font-semibold text-muted hover:text-bad"
                                  >
                                    Remove
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                          {editingQ !== q.field && (
                            <div className="ml-9 flex shrink-0 items-start gap-1 sm:ml-0">
                              <button
                                type="button"
                                data-testid={`question-up-${q.field}`}
                                aria-label={`Move question ${n + 1} up`}
                                disabled={n === 0}
                                onClick={() => moveQuestion(q.field, -1)}
                                className="flex size-9 cursor-pointer items-center justify-center rounded-full border border-line text-sm hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                ↑
                              </button>
                              <button
                                type="button"
                                data-testid={`question-down-${q.field}`}
                                aria-label={`Move question ${n + 1} down`}
                                disabled={n === orderedQs.length - 1}
                                onClick={() => moveQuestion(q.field, 1)}
                                className="flex size-9 cursor-pointer items-center justify-center rounded-full border border-line text-sm hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                ↓
                              </button>
                              <button
                                type="button"
                                data-testid={`question-edit-${q.field}`}
                                aria-label={`Edit question ${n + 1}`}
                                onClick={() => {
                                  setEditingQ(q.field);
                                  setQDraft(q.question);
                                }}
                                className="flex h-9 cursor-pointer items-center justify-center rounded-full border border-line px-3 text-sm font-semibold hover:bg-canvas"
                              >
                                Edit
                              </button>
                            </div>
                          )}
                        </li>
                      ))}
                    </ol>
                    {result.questions.length > 0 && (
                      <>
                        {usedTerms.length > 0 && (
                          <div data-testid="terms-preview" className="text-sm text-ink">
                            <p>From my side:</p>
                            <ul className="list-disc pl-5">
                              {usedTerms.map((t) => (
                                <li key={t}>{t}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                        <p data-testid="tone-close" className="text-sm text-ink">{TONES[msgTone].close}</p>
                      </>
                    )}
                    {result.questions.length === 0 && (
                      <p className="text-sm">
                        Nothing left to ask: every item is confirmed.
                      </p>
                    )}

                    <section data-testid="my-terms" className="space-y-2 rounded-2xl border border-line/70 p-3.5">
                      <h4 className="text-sm font-semibold text-ink">Your terms</h4>
                      {terms.length === 0 && (
                        <p className="text-xs text-muted">Save lines you send often. Tap one to add it to this message.</p>
                      )}
                      {terms.length > 0 && (
                        <ul className="flex flex-wrap gap-1.5">
                          {terms.map((t, n) => {
                            const used = usedTerms.includes(t);
                            return (
                              <li key={t} className={`flex items-center rounded-full border ${used ? "border-primary bg-primary/15" : "border-line"}`}>
                                <button
                                  type="button"
                                  data-testid={`term-${n}`}
                                  aria-pressed={used}
                                  onClick={() => setUsedTerms((u) => (used ? u.filter((x) => x !== t) : [...u, t]))}
                                  className="min-h-9 cursor-pointer pl-3 pr-1 text-left text-xs font-semibold text-ink"
                                >
                                  {used ? "✓ " : "+ "}
                                  {t}
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Delete saved term: ${t}`}
                                  onClick={() => {
                                    setTerms(saveTerms(terms.filter((x) => x !== t)));
                                    setUsedTerms((u) => u.filter((x) => x !== t));
                                  }}
                                  className="flex size-9 cursor-pointer items-center justify-center rounded-full text-muted hover:text-bad"
                                >
                                  ×
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                      <form
                        className="flex gap-2"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const t = termDraft.trim();
                          if (!t) return;
                          setTerms(saveTerms([...terms, t]));
                          setUsedTerms((u) => (u.includes(t) ? u : [...u, t]));
                          setTermDraft("");
                        }}
                      >
                        <label htmlFor="term-input" className="sr-only">New term</label>
                        <input
                          id="term-input"
                          data-testid="term-input"
                          value={termDraft}
                          maxLength={MAX_TERM}
                          onChange={(e) => setTermDraft(e.target.value)}
                          placeholder="2 revision rounds included"
                          className="min-h-11 min-w-0 flex-1 rounded-full border border-line bg-surface px-4 text-sm"
                        />
                        <button type="submit" data-testid="term-add" disabled={!termDraft.trim()} className={secondary}>
                          Save
                        </button>
                      </form>
                    </section>

                    {result.questions.length > 0 ? (
                      <ClientLinkPanel key={reviewed} text={reviewed} review={result} onAnswers={applyClientAnswers} onApproved={handleClientApproved} />
                    ) : (
                      <section className="rounded-2xl border border-line/70 bg-canvas/50 p-4">
                        <ScopeCheck key={reviewed} source={briefSource(result)} heading="After the client agrees: check a new message" />
                      </section>
                    )}

                    {/* Phase 2: Answer Merge input */}
                    <form
                      onSubmit={handleUpdateReviewWithAnswers}
                      data-testid="answer-merge-form"
                      className="space-y-3 rounded-2xl border border-line/70 bg-canvas/50 p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="client-answers"
                          className="text-sm font-semibold text-ink"
                        >
                          Paste the client&apos;s answers
                        </label>
                        <span
                          data-testid="answers-counter"
                          className={`text-xs ${answersText.length > MAX
                              ? "font-semibold text-bad"
                              : "text-muted"
                            }`}
                        >
                          {answersText.length} / {MAX}
                        </span>
                      </div>

                      <textarea
                        id="client-answers"
                        data-testid="client-answers-textarea"
                        value={answersText}
                        onChange={(e) => {
                          setAnswersText(e.target.value);
                          if (answersError) setAnswersError(null);
                        }}
                        rows={4}
                        placeholder="Paste the client's reply here..."
                        aria-describedby={answersError ? "answers-note answers-error" : "answers-note"}
                        aria-invalid={Boolean(answersError)}
                        className="w-full resize-y rounded-2xl border border-line bg-surface p-3 text-base leading-relaxed text-ink focus:border-primary focus:outline-none"
                      />

                      <p id="answers-note" className="text-xs text-muted">
                        Only words the client actually wrote can confirm an item.
                      </p>

                      {answersError && (
                        <div
                          id="answers-error"
                          role="alert"
                          data-testid="answers-error"
                          className="rounded-2xl bg-bad-bg px-3.5 py-2 text-sm text-bad"
                        >
                          <p>{answersError.message}</p>
                          {answersError.tip && (
                            <p className="mt-1">{answersError.tip}</p>
                          )}
                        </div>
                      )}

                      <button
                        type="submit"
                        data-testid="update-review-button"
                        disabled={loading || answersText.length > MAX}
                        className={`${primary} w-full sm:w-auto`}
                      >
                        Update review
                      </button>
                    </form>
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </main>

      {result && (
      <footer className="sticky bottom-0 flex flex-wrap items-center gap-2 border-t border-line/70 bg-surface/85 px-4 py-3 backdrop-blur sm:px-8">
        <button
          type="button"
          data-testid="copy-brief-button"
          disabled={!result}
          onClick={() => result && void copy(briefMd(result, usedTerms), "Brief copied")}
          className={`${primary} max-sm:flex-1`}
        >
          Copy brief
        </button>
        {moreActions.map((a) => (
          <button
            key={a.id}
            type="button"
            data-testid={a.id}
            disabled={!result}
            onClick={a.run}
            className={`${secondary} max-sm:hidden`}
          >
            {a.label}
          </button>
        ))}
        {/* Mobile: the other exports sit behind More (Figma "8 · Mobile · Result"). */}
        <details
          ref={moreRef}
          className="relative sm:hidden"
          onKeyDown={(e) =>
            e.key === "Escape" && moreRef.current?.removeAttribute("open")
          }
        >
          <summary
            data-testid="more-actions-button"
            aria-disabled={!result}
            onClick={(e) => !result && e.preventDefault()}
            className={`${secondary} list-none ${result ? "" : "cursor-not-allowed opacity-50"}`}
          >
            More
          </summary>
          <ul className="absolute bottom-full right-0 z-10 mb-2 w-52 rounded-2xl border border-line/70 bg-surface p-1.5 shadow-lift">
            {moreActions.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  data-testid={`${a.id}-more`}
                  className="min-h-11 w-full cursor-pointer rounded-xl px-3 text-left text-sm hover:bg-canvas"
                  onClick={() => {
                    a.run();
                    moreRef.current?.removeAttribute("open");
                  }}
                >
                  {a.label}
                </button>
              </li>
            ))}
          </ul>
        </details>
        <span className="ml-auto text-xs text-muted max-sm:hidden">
          {draftSaved ? "Draft saved in this browser" : ""}
        </span>
        <a
          href="https://github.com/Jeevanmgowda/HackVortex_BreifReady/blob/main/eval/benchmark.md"
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-medium text-muted underline underline-offset-2 hover:text-ink"
        >
          How accurate is this?
        </a>
      </footer>
      )}

      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed bottom-20 left-1/2 -translate-x-1/2"
      >
        {toast && (
          <p
            data-testid="toast-item"
            className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-canvas shadow-lift"
          >
            {toast}
          </p>
        )}
      </div>
    </div>
    {result && (
      <PrintBrief result={result} questions={orderedQs} toneIntro={TONES[msgTone].intro} terms={usedTerms} />
    )}
    </>
  );
}

/** Only shown when printing ("Save as PDF"): the brief, score, open items and the questions as sent. */
function PrintBrief({ result, questions, toneIntro, terms }: { result: ReviewResponse; questions: Question[]; toneIntro: string; terms: string[] }) {
  const open = result.checklist.filter((c) => c.status !== "confirmed");
  return (
    <article data-testid="print-brief" className="hidden text-ink print:block">
      <p className="text-sm font-semibold">BriefReady</p>
      <h1 className="mt-1 text-2xl font-bold">{result.brief.title}</h1>
      <p className="mt-1 text-sm text-muted">
        {new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}. Clarity score {result.clarityScore}/100,{" "}
        {result.brief.clarityBand}.
      </p>
      <h2 className="mt-6 text-lg font-bold">Brief</h2>
      <table className="mt-2 w-full border-collapse text-sm">
        <tbody>
          {result.checklist.map((c) => (
            <tr key={c.field} className="border-b border-line align-top">
              <th className="w-44 py-2 pr-4 text-left font-semibold">{c.title}</th>
              <td className="py-2">
                {shown(c)}
                {note(c, result.items) && <span className="block text-muted">{note(c, result.items)}</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {open.length > 0 && (
        <>
          <h2 className="mt-6 text-lg font-bold">Still to confirm</h2>
          <p className="mt-1 text-sm">{open.map((c) => c.title).join(", ")}</p>
        </>
      )}
      {questions.length > 0 && (
        <>
          <h2 className="mt-6 text-lg font-bold">Questions for the client</h2>
          <p className="mt-1 text-sm">{toneIntro}</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
            {questions.map((q) => (
              <li key={q.field}>{q.question}</li>
            ))}
          </ol>
        </>
      )}
      {terms.length > 0 && (
        <>
          <h2 className="mt-6 text-lg font-bold">My terms</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {terms.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </>
      )}
      <p className="mt-8 text-xs text-muted">Draft for review. Check every item before sending.</p>
    </article>
  );
}
