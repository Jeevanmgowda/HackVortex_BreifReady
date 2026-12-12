---
milestone: BriefReady Frontend MVP
version: 0.1.0
updated: 2026-12-12T10:31:00+05:30
---

# Roadmap

> **Current Phase:** 5 - Quality, Tests & Visual Verification
> **Status:** complete

## Must-Haves (from SPEC)

- [x] Next.js App Router + Tailwind CSS + Plus Jakarta Sans + design tokens from `data/copy.md`
- [x] Zustand store (`lib/store.ts`) with debounced `localStorage` draft persistence and `derive(items)` integration
- [x] Safe React `<mark>` evidence highlighting synced with hover and keyboard focus
- [x] Inline item editing (`Edit`, `Accept`, label change, add, delete, `Needs review`)
- [x] Four WAI-ARIA tabs: `Items`, `Brief`, `Checklist`, `Questions` (max 8, reorderable, editable)
- [x] `POST /api/review` client + browser-side rules-only mode + fallback/error states
- [x] Clipboard exports + `.md` download with toast notifications
- [x] Unit tests (Vitest + RTL), Playwright E2E + 360px/1440px screenshots, Axe WCAG AA 0 violations

## Progress Summary

| Phase | Status | Scope |
|-------|--------|-------|
| 1 | ✅ | Dependencies, Tailwind, tokens, core libs & Zustand store |
| 2 | ✅ | Shell, Header, PasteBox, PrivacyBanner, State views |
| 3 | ✅ | EvidenceText, ClarityGauge, ItemCard, ItemEditor |
| 4 | ✅ | Tabs (Brief, Checklist, Questions), ExportBar, Toasts |
| 5 | ✅ | Unit tests, Playwright E2E, Build, Axe A11y, Screenshots |
