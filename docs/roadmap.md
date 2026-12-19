# Roadmap

What comes next, in order. Each item says why it is next and how we will know it worked. The order follows the evidence we have, mostly the gaps listed in [eval/benchmark.md](../eval/benchmark.md) and [eval/scope-latest.md](../eval/scope-latest.md).

## Next month: make the numbers independent

| # | What | Why now | Done when |
|---|---|---|---|
| 1 | **Source every benchmark request.** Give each entry in `eval/corpus/real.json` a job-post link or a "shared with permission" note. Move any we can't source to `synthetic.json`. | Today all 30 entries read `anonymised-intake`, so we can't call them real requests. | `npm run eval` prints "Sources cited: 30/30". |
| 2 | **Second labeller for both test sets.** A teammate who didn't write the code labels the 30 benchmark requests (`node eval/labels.mjs sheet <name>`) and the 30 scope messages, without seeing the first labels. | Today one person labelled each set, and for the scope check that person also wrote the code. | Agreement and Cohen's kappa are published, and a third person has settled every disagreement. |
| 3 | **Held-out set.** Add 20 new requests (at least 7 Hinglish) and 15 new follow-up messages that nobody looks at while tuning. | The Hinglish words were added after reading the current set, so today's figures are an upper bound. | They are reported as a separate group, and no rule is changed because of them before the report. |
| 4 | **Software requests in the benchmark.** | All 30 benchmark entries are websites, so the software checklist is untested on real requests. | Results appear under `Type: software` for at least 10 requests. |
| 5 | **Usability test with 5 freelancers.** The script is ready in `research/kit.md`. | Promised since Round 1 and not yet run. | Time to first questions sent and a 1–5 rating for each person, with the top three confusions fixed and the test re-run. |

## Next three months: fit real work

| # | What | Why | Done when |
|---|---|---|---|
| 6 | **Client link notifications.** Tell the builder when the client answers, instead of the page checking every 15 seconds. (Two answers sent at once can no longer overwrite each other: a version check, added in #92.) | The builder has to keep the page open today. | The builder hears about an answer within a minute without the page open. |
| 7 | **Faster intake.** A browser extension for email and freelance-marketplace messages (the Android share target for WhatsApp already exists). | Copy-paste is the slowest step for a freelancer. | Measured in the usability test: time from message to review. |
| 8 | **Agency use.** Team checklists and saved question wording, shared across a team. | Agencies ask the same questions on every project. | Two agencies use it for a month. |
| 9 | **More project types:** branding, content and mobile apps, with a measured classifier instead of keyword counts (`lib/verify/checklist.ts`). | A "website with a booking system" is really software; keyword counts miss that. | Project-type accuracy is published on a labelled set. |
| 10 | **Accounts and saved briefs.** Save briefs across devices. The app stays usable without signing in. | Briefs live in one browser today. | Signed-in users can reopen a brief on another device. |

## Pricing test (after item 10)

Free for single reviews; paid for saved briefs, client links beyond a monthly limit, and team features. We will know it works when at least 5% of weekly users who create client links try the paid plan.
