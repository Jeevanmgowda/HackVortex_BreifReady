# BriefReady: Round 3 submission (draft)

One submission for the whole team, filed by the team lead. Fill every `[ ]` before submitting. List a feature only if a judge can use it on the live link.

## 1. Final project link
https://hack-vortex-breif-ready.vercel.app/. No sign-in. Click **Review the vague one** to see a full review.

[ ] Opened in a private window on the day of submission.

## 2. Source code
https://github.com/Jeevanmgowda/HackVortex_BreifReady. How to run it is in the README.

## 3. Product PDF
[ ] Drive link, "Anyone with the link" as Viewer, checked in a private window. No phone numbers.

## 4. Complete list of features
The list in the README's **Features** section, one per line. Every item works on the live link.

## 5. Architecture and implementation summary
- **Stack:** Next.js 16 and TypeScript, Tailwind CSS 4, Zod, hosted on Vercel. Google Gemini on the server; Supabase (Postgres) for client links; Upstash Redis for the shared rate limit.
- **The AI only suggests.** Gemini proposes items from the request (emails and phones masked first). Code then checks every item: schema, exact-quote match, vague words, and adds any skipped field as Missing. The brief, score and questions are built in code. If Gemini fails or is slow, the rules engine gives the same kind of result, on the server or in the browser.
- **Client link:** stored only after the builder ticks consent; random ID; expires in 14 days; either side can delete it; only the server can read the table.
- **Scope check:** rules only, so every flag quotes the client's words; nothing is stored.
- Full detail with diagrams: `docs/architecture.md`.

## 6. Improvements completed after Round 2

### The three we named

| Improvement | Status | Result |
|---|---|---|
| **1. Client answer link and approved brief** | Done | The client answers one question per card on their own page and approves the brief. Every answer is kept with the time it was given, and the builder's score, items and questions update as answers arrive. Tested end to end (`e2e/client-link.spec.ts`). |
| **2. Scope-change check** | Done | Flags each New or Changed request in the client's next message, quoting them, and drafts a change request. On 30 follow-up messages (15 standard, 8 casual Indian English, 7 Hinglish): 90% fully right, precision 95.0%, recall 86.4%, 0 invented quotes. |
| **3. Real benchmark with Indian English and Hinglish** | Done, with stated limits | 30 requests (10 per writing style). Rules: Hinglish 83% → 100% after tuning, 99.7% overall, 0 invented quotes. AI path: 95.0% overall. **Limits:** one labeller so far, no recorded source for each request, all website requests, and the set was used for tuning. These are self-checks. Closing them is the first item on the roadmap. |

### Other fixes and features
- Hinglish deadlines, budgets and vague words ("next week tak", "20 hazar", "jaldi", "ekdum simple").
- Share a WhatsApp message straight into BriefReady (Android); share the client link on WhatsApp.
- Brief history, answer reminders, saved terms, and Compare two requests.
- New dark and light theme, Settings panel, score ring, sample cards, Save as PDF.
- A refresh opens an empty page with Restore; client links open as links; Supabase read fix.
- README with setup and every environment variable, `.env.example`, testing and roadmap docs.

## 7. Testing details
From `docs/testing.md`: 163 unit and integration tests (97.7% line coverage of `lib/`), 44 end-to-end runs at desktop and phone sizes with an accessibility scan, the three evals above, and the reliability checklist.

Live-site reliability run on 19 Dec: 25 of 25 checks passed (`node eval/live-reliability.mjs`), recorded in `docs/testing.md`.
[ ] Usability test results, or a line saying it was not run.

## 8. Roadmap
From `docs/roadmap.md`. Next month: make the benchmark and scope numbers independent and run the usability test. Next three months: safer client links, faster intake, agency features, more project types, accounts. Then a pricing test.

## Disclosure (AI tools and templates)
- **Claude Code (Anthropic):** 21 of the 24 non-merge commits made since the Round 3 plan carry a Claude Code co-author line. It wrote most of the Round 3 code, tests and docs; the team reviewed everything and it passes CI.
- [ ] **GitHub Copilot:** PR #80 (`copilot/fix-check-job-failure`) came from the Copilot coding agent. Confirm.
- **Google Gemini:** the AI model inside the app.
- [ ] Any other AI tools teammates used in Round 3.
- Round 2 disclosure (templates added and removed, libraries) still applies: `submission/round2.md`.

## Before submitting
- [ ] Every item above is filled and checked before the deadline. Nothing can be sent afterwards.
- [ ] Ask who is behind the "Soorya-Kiran-NV" commit (PR #21).
- [ ] Confirm the Upstash token pasted in chat during Round 2 has been reset.
