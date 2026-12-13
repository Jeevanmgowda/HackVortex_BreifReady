# BriefReady copy sheet

Every string the user sees. Change wording here, not in components.

## Tokens (WCAG AA checked, text on its background)

Style: Swiss minimal (from ui-ux-pro-max). Source of truth: the "BriefReady tokens" variables in Figma.

| Token | Text | Background | Contrast |
|---|---|---|---|
| confirmed | `#15803D` | `#DCFCE7` | 4.57 |
| unclear | `#92400E` | `#FEF3C7` | 6.37 |
| missing | `#B91C1C` | `#FEE2E2` | 5.30 |
| primary (buttons, active tab) | `#FFFFFF` on `#0F766E` | | 5.47 |
| text | `#134E4A` | `#F0FDFA` page | 9.09 |
| muted text | `#475569` | `#FFFFFF` card | 7.58 |
| border | `#D3E4E1` | | decorative |

Font Plus Jakarta Sans (Regular, Medium, SemiBold, Bold), 14/20 body, 20/28 headings, nothing under 12 px.
Radius 8 px cards, 999 px badges. Spacing 4 / 8 / 16 / 24. Buttons at least 44 px tall.
Icons: Lucide SVG (check, circle-help, circle-alert, info, chevron-down), never emoji or text symbols.
Labels always show icon + word as well as the colour.

## Header
- App name: `BriefReady`
- Mode switch: `Hybrid` / `Rules only`
- Samples menu: `Try a sample`

## Banner (always visible)
- Hybrid: `Draft for review: check every item before sending. In Hybrid mode the text is sent to an AI provider.`
- Rules only: `Draft for review: check every item before sending. Rules-only mode runs entirely in your browser.`

## Empty state
- Paste box placeholder: `Paste the client's message here, exactly as they sent it.`
- Privacy tip: `Tip: remove names, phone numbers and emails before pasting.`
- Character counter: `{n} / 5000`
- Button: `Review request`

## Loading
- `Reading the request...`

## Result
- Clarity labels:
  - 0-39: `Clarity {n}/100: not ready to quote`
  - 40-79, or 80-100 with any Unclear item: `Clarity {n}/100: needs a few answers`
  - 80-100 with no Unclear item: `Clarity {n}/100: ready to quote`
- Label badges: `Confirmed`, `Unclear`, `Missing`
- Missing value in brief: `To be confirmed`
- Tabs: `Items`, `Brief`, `Checklist`, `Questions`
- Item order: Missing, then Unclear, then Confirmed.

## Needs review
- Badge: `Needs review`
- Explanation: `We could not find this exact wording in the request. Check it before you use it.`
- Buttons: `Accept`, `Edit`

## Fallback
- `AI is unavailable, so BriefReady is running in rules-only mode.`

## Errors
- Too long: `This request is over 5,000 characters. Shorten it and try again.`
- Too short: `Paste at least a sentence so there is something to review.`
- Server error: `Something went wrong. Your text is still here; try again, or switch to Rules only.`

## Export
- Buttons: `Copy brief`, `Copy questions`, `Copy checklist`, `Download .md`
- Toasts: `Brief copied`, `Questions copied`, `Checklist copied`, `Copied as Markdown`
- Draft status: `Draft saved in this browser`

## Question tone guide
- One question per item, under 200 characters, ending with a question mark.
- Polite and neutral. No blame ("you didn't say..."), no jargon.
- Ask for something the client can answer in one line: a date, a number, a list or a link.
- Send at most 8, highest impact first: Scope, then Cost, then Timeline.
- Intro line for the copied list: `Thanks for reaching out. A few quick questions so I can give you an accurate quote:`
