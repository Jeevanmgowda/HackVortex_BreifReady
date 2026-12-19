# Security audit

Date: 2026-12-19. Code at `feat/four-features` (PR #87 on top of main `5318c0b`), plus the live site https://hack-vortex-breif-ready.vercel.app/ and the `briefready` Supabase project.

This is a defensive review against 30 common web-app checks. It covers code reading, automated scans, and a few light, non-destructive requests to the live site. No load or destructive tests were run against production. Passing these checks does not prove the app is secure.

## How BriefReady is built, for security

- **No accounts, no cookies, no payments, no file uploads, no WebSockets.** Many of the 30 checks don't apply.
- **Trust boundaries:**
  1. The browser sends text to `/api/review`, `/api/merge` and `/api/scope-check`. The server masks emails and phone numbers, then may send the text to Gemini.
  2. Client links (`/api/briefs/*`) store a redacted brief in Supabase. Only the server reads it, using the service-role key.
  3. The `/share` route receives text from the Android share sheet.
- **Client links are capability URLs.** Whoever has the link (a random UUID v4) can read the open questions, answer, approve and delete. This is intended: the builder and the client share one link, with no login.

## Results

| # | Check | Status | Evidence | Severity |
|---|---|---|---|---|
| 1 | Broken access control | Pass (by design) | No accounts. Each brief is reachable only by its random UUID; `lib/briefRoutes.ts` checks the format before any lookup. See L3 for what "anyone with the link" can do. | Low |
| 2 | IDOR / BOLA | Pass | IDs come from `crypto.randomUUID()` (`lib/supabase/server.ts:80`), 122 random bits, so they can't be guessed or enumerated. A bad ID returns the same 404 as an expired one. | – |
| 3 | Exposed API keys | Pass | The only `NEXT_PUBLIC_` variable is the Supabase URL. The service-role key, Gemini key and Upstash token are read only in server files marked `server-only`. CI greps the source and the built `.next/static` bundle for key patterns. | – |
| 4 | Price manipulation | Not applicable | No prices or checkout. | – |
| 5 | Negative quantity | Not applicable | No quantities. | – |
| 6 | Fake payment | Not applicable | No payments. | – |
| 7 | Coupon or reward abuse | Not applicable | None. | – |
| 8 | Privilege escalation | Not applicable | No roles. | – |
| 9 | Authentication or OTP bypass | Not applicable | No login. If sign-in is added, re-run checks 1, 2, 8, 9, 15, 22 and 23, and keep the main review usable without signing in (hackathon rule 31). | – |
| 10 | Prompt injection | Pass | The request goes inside a `<request>` data block, and a pasted `</request>` is escaped (`lib/llm/prompt.ts:37,46`). The output is JSON only and checked against a Zod schema. Every quote must match the client's text exactly. The AI has no tools and can't change anything. | – |
| 11 | Cross-site scripting | Pass, with gap M1 | React escapes all text. The only inline script is static (theme and logo). `/share` escapes `<`, U+2028 and U+2029 before putting text in its script, with a unit test. There is no Content-Security-Policy header. | Medium (M1) |
| 12 | Malicious file upload | Not applicable | No uploads. | – |
| 13 | Environment variable exposure | Pass | Only `.env.example` is tracked. A scan of all git history for Google, Anthropic, AWS, GitHub and JWT key patterns found only the CI scanner's own pattern. | – |
| 14 | SQL / NoSQL injection | Pass | All database access goes through the Supabase query builder with `.eq("id", id)`. There is no raw SQL. | – |
| 15 | JWT | Not applicable | No tokens are issued. | – |
| 16 | Rate limit bypass and DoS | Pass (L1 fixed) | Shared Upstash limit of 10 a minute per IP on review, merge, scope check, link creation, answers, approve and delete. Bodies are capped (64 KB review, 128 KB create, 16 KB answers) and text at 5,000 characters. Gemini calls time out at 15 s. Live test: 12 requests, each with a different fake `X-Forwarded-For`, were blocked from the 11th on, because Vercel overwrites the header. | Low (L1) |
| 17 | Row-level security bypass | Pass | RLS is on for `public.briefs` with a service-role-only policy and no public read (`supabase/schema.sql`). The Supabase security advisor reports no issues. The anon key isn't used by the app. | – |
| 18 | Predictable tokens | Pass | `crypto.randomUUID()`. There are no reset codes or OTPs. | – |
| 19 | CSRF | Not applicable | No cookies or sessions, so a forged request carries no authority. `/share` accepts a cross-site POST, but it only fills the text box and sends nothing (L4). | Low (L4) |
| 20 | CORS misconfiguration | Pass | No `Access-Control-Allow-Origin` header. A live preflight from another origin got none, so browsers block cross-origin reads. | – |
| 21 | SSRF | Pass | The server fetches only fixed URLs from environment variables (Gemini, Upstash). No user-supplied URL is fetched. | – |
| 22 | Session management | Not applicable | No sessions. | – |
| 23 | OAuth / SSO | Not applicable | None. | – |
| 24 | Prototype pollution | Pass | Input is `JSON.parse`d, then parsed with Zod objects, which drop unknown keys. Answers are keyed by a fixed `Field` enum. There is no recursive merge of user objects. | – |
| 25 | ReDoS | Pass | Rules regexes use bounded repeats. Worst-case 5,000-character inputs (long digit runs, repeated commas, spaces, dates, Hinglish) each took 12 ms or less in a timing test. | – |
| 26 | WebSocket hijacking | Not applicable | No WebSockets. | – |
| 27 | Server-side template injection | Not applicable | No server templates. The one generated page (`/share`) embeds JSON-escaped text. | – |
| 28 | Dependency vulnerabilities | Pass (M2 fixed) | `npm audit --omit=dev`: 0. With dev tools: 10 (4 critical, 6 moderate), all in the test runner chain (vitest 3, vite, esbuild, tinypool). These are not deployed. | Medium (M2), dev only |
| 29 | Mass assignment | Pass (by design) | Every write is parsed with an explicit Zod schema. `POST /api/briefs` stores a review sent by the builder, but it's schema-checked and redacted, and only the builder's own brief is affected. `answers`, `approvedAt` and `expiresAt` are set only by the server. | – |
| 30 | Security misconfiguration | Pass, with gap M1 | Live headers: HSTS (2 years, preload), `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy and Permissions-Policy; no `X-Powered-By`. Errors are generic, and logs hold only error messages, never client text. Missing: CSP (M1). | Medium (M1) |

## Fix plan

M1, M2, L1 and L2 are fixed. L3 and L4 are accepted for the demo.

| ID | Issue | Fix | Risk of the fix |
|---|---|---|---|
| M1 | No Content-Security-Policy (**fixed**, PR #90) | Added a header in `next.config.ts`: `frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'`. A full `script-src` policy needs a per-request nonce, which would make every page dynamic, so leave it out for now. | Low: these rules don't touch scripts or styles. |
| M2 | Dev-only vulnerable test tools (**fixed**: vitest 5, Node types 22; `npm audit` reports 0) | Upgrade `vitest` and `@vitest/coverage-v8` from 3.x to 5.x, then re-run all tests. | Medium: a major version; config or mocks may need changes. |
| L1 | `GET /api/briefs/[id]` isn't rate limited (**fixed**: its own 60 a minute per IP) | Add a separate, looser limit, for example 60 a minute per IP. The shared 10-a-minute limit would block normal polling. | Low |
| L2 | Two answer submissions at the same moment can overwrite each other (**fixed**: `version` column; a save applies only at the version it read, answers retry once, approval asks the client to check again) | Add a version column and update only `where version = n`, retrying once. | Low; needs a schema change |
| L3 | Anyone with the link can approve or delete it | Accepted for the demo (it's how the client approves without a login). Later: give the builder a separate owner token for delete. | – |
| L4 | Another site can POST to `/share` and prefill the text box | Accepted: nothing is sent until the user taps Review, and this is how the Android share sheet works. | – |

## Re-run

```bash
npm audit --omit=dev           # production dependencies
npm run lint && npm run typecheck && npm run test:coverage
npx playwright test             # includes /share escaping and accessibility scans
```

## Mobile check

Every screen was checked at 320 px wide: home, the Items, Brief, Checklist and Questions tabs, the Settings and Compare windows, and the client link page. Nothing scrolls sideways. Two layouts were fixed in this PR:
- Question rows: the move and Edit buttons now wrap under the question, instead of squeezing it to one word per line.
- Brief rows: the field name now sits above its value on phones.

The link consent checkbox is also larger, so it's easier to tap.
