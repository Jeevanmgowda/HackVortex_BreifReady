# SPEC.md — BriefReady Frontend Specification

> **Status**: `FINALIZED`
>
> Branch: `feature/shrikrishna-frontend` (branched from `main`)
> Visual references: `data/copy.md`, `04_Shrikrishna_Hegde_Frontend.pdf` (Role Guide & Figure 1 layout), `data/checklist.website.json`, `data/lexicon.json`, `data/samples.json`.
> Note on Figma MCP: Figma file `UuM5AteMY3a9JVHliJGtB9` could not be accessed by the signed-in Figma account (`krishnahegde005@gmail.com` permission denied), so `data/copy.md` tokens and the Role Guide Figure 1 screenshot serve as the visual specification without claiming uninspected Figma frame pixel parity.

## Vision

BriefReady is a single-page Next.js application that turns messy client website requests into a structured, quoted, editable project brief in under a minute—without inventing details. Users paste a client message (or pick a sample), inspect side-by-side evidence highlights linked to Confirmed, Unclear, and Missing items, edit or accept items inline with live Clarity Score recalculation, check off deliverables, reorder client questions, and export clean text or Markdown drafts for Gmail, WhatsApp Web, and Notion.

## Goals

1. **Zero-Friction Side-by-Side Intake & Evidence Review** — Provide an accessible 5,000-character paste box with live counter, sample chips/dropdown, Hybrid/Rules-only toggle, Ctrl+Enter submit, and safe React `<mark>` quote highlighting synced to card hover and keyboard focus.
2. **Deterministic Live Editing & Clarity Scoring** — Store raw items in a persisted Zustand store and recompute brief, 10-field checklist, ranked client questions (max 8), and Clarity Score (`0-100`) immediately on every edit using the team's shared `derive(items)` function.
3. **Resilient Hybrid + Browser Rules-Only Execution** — Integrate with `POST /api/review` using shared Zod schemas (`lib/schema.ts`), handle loading/fallback/error states gracefully, and run deterministic rules-only analysis completely in the browser when selected or offline.
4. **Accessible, Mobile-Ready Swiss Minimal UI & Clean Exports** — Deliver WCAG AA contrast, Plus Jakarta Sans typography, Lucide icons paired with text labels (zero emoji), `>= 44px` touch targets, `360px`/`390px`/`1440px` responsive layouts, clipboard exports, and `.md` download.

## Non-Goals (Out of Scope)

- Modifying teammate-owned backend files (`app/api/review/route.ts`, `lib/schema.ts`, `lib/brief/*`, `lib/verify/*`, `tests/unit/brief.test.ts`, `tests/unit/verify.test.ts`, `tests/unit/review-route.test.ts`).
- Server-side database storage, user authentication, or logging of client request text.
- Non-website project checklists (MVP scope is strictly `checklist.website.json`).
- Merging, pushing to `main`, or creating pull requests before joint team review.

## Constraints

- **Copy & Token Authority**: Every UI string and design token comes from `data/copy.md`, `data/checklist.website.json`, `data/lexicon.json`, and `data/samples.json`.
- **Safe Rendering**: Never use `dangerouslySetInnerHTML`; pasted HTML stays inert via React text/mark node rendering.
- **No Conflicting Calculations**: Clarity Score, Brief, Checklist, and initial Question ranking derive exclusively from `derive(items)` in `lib/brief/assemble.ts`.
- **Accessibility**: Semantic HTML, WAI-ARIA tabs, visible focus rings, icon + text labels (no colour-only indicators), `prefers-reduced-motion` support, Lighthouse Accessibility >= 95.
- **E2E Testability**: Every interactive element exposes a stable `data-testid`.

## Required States & Views

1. **Empty** — Paste box placeholder, privacy tip, character counter `0 / 5000`, sample selector, mode toggle, empty right panel guidance.
2. **Loading** — `"Reading the request..."` accessible status indicator.
3. **Result** — ClarityGauge, Missing -> Unclear -> Confirmed ItemCards, synchronized `EvidenceText` highlights, and ExportBar.
4. **Needs review** — `"Needs review"` badge, explanation copy, `Accept` and `Edit` buttons on items whose quote was not matched verbatim.
5. **Fallback** — Banner: `"AI is unavailable, so BriefReady is running in rules-only mode."` when Hybrid falls back to Rules.
6. **Too long / Too short / Server error** — Exact error messages from `data/copy.md` with over-limit submission blocking and preserved user input.
7. **Exported** — Toast feedback (`Brief copied`, `Questions copied`, `Checklist copied`, `Copied as Markdown`) and `.md` file download.
8. **Tabs** — `Items`, `Brief`, `Checklist` (persisted ticks + TBC section), `Questions` (max 8, Scope/Cost/Timeline tags, inline edit, reorder).
9. **Mobile (360px / 390px)** — Stacked vertical layout, zero horizontal overflow, >= 44px touch targets, non-sticky bottom export bar on narrow screens.

## Component Architecture

- `app/layout.tsx`, `app/globals.css`, `app/page.tsx` (`AppShell`)
- `components/Header.tsx` (`ModeToggle`, `SampleSelector`)
- `components/PrivacyBanner.tsx`
- `components/PasteBox.tsx` (`CharacterCounter`)
- `components/EvidenceText.tsx`
- `components/ReviewPanel.tsx` (`ClarityGauge`, tabs: `ItemCard[]` + `ItemEditor`, `BriefView`, `Checklist`, `QuestionList`)
- `components/States.tsx` (`LoadingState`, `EmptyState`, `FallbackState`, `ErrorState`)
- `components/ExportBar.tsx` + `components/ToastNotifications.tsx`
- `lib/store.ts` (Zustand persisted client state + debounced `localStorage` draft)
- `lib/api/reviewClient.ts` (Zod-validated `POST /api/review` client)
- `lib/rules/browserRules.ts` (Browser-side rules-only adapter using `data/checklist.website.json`, `data/lexicon.json`, `runVerifyGates`, and `derive`)
- `lib/highlight.ts` (Span calculation, overlap merging, segment builder)
- `lib/export.ts` (Plain text, Gmail/WhatsApp-friendly formats, exact Markdown export, file download)

## Success Criteria

- [ ] All 11 required screens/states and 4 functional tabs implemented with exact `data/copy.md` wording
- [ ] Hovering or keyboard-focusing any review item highlights and scrolls to its exact quote `<mark>` in `EvidenceText`
- [ ] Editing, accepting, adding, or deleting items immediately updates Clarity Score, Brief, Checklist, and Questions
- [ ] Rules-only mode runs completely in browser; Hybrid mode integrates with `POST /api/review` with fallback and error handling
- [ ] TypeScript (`npm run typecheck`), ESLint (`npm run lint`), Vitest (`npm test`), Playwright E2E (desktop 1440px + mobile 360px), and `npm run build` all pass

---

*Last updated: 2026-12-12*
