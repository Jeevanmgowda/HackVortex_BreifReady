## What changed

## Why

## How it was checked
- [ ] `npm run lint` and `npm run typecheck`
- [ ] `npm run test:coverage` (unit tests, 90% line coverage on `lib/`)
- [ ] `npm run test:e2e` if the page changed
- [ ] `npm run eval` if the rules changed; `npm run eval:hybrid` and a row in `eval/prompt-experiments.md` if the prompt or model changed

## Checklist
- [ ] No client text logged or stored on the server
- [ ] `lib/schema.ts` unchanged, or the change is reviewed by Megharaj
- [ ] Docs updated (`docs/architecture.md`, `submission/round2.md`) if behaviour changed
