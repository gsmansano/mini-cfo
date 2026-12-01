# In development

Updated: 2026-12-01. Work in flight only; loaded every session, keep it short.
Backlog: `BACKLOG.md` (read only when asked).

## In progress
- Documentation migration to the `_starter` structure is committed and pushed on `docs/adopt-starter-structure`; the PR to `main` is deferred. Next step is a fresh-session review of DECISIONS.md and ARCHITECTURE.md content (owner-led).

## Next up (max 3)
- Content review of `.docs/` and `.agents/rules/02-04` (BACKLOG DOC-01, DOC-02).
- Open the PR for `docs/adopt-starter-structure` and squash merge after the review.
- Pick the first code task from BACKLOG.md (all items are still unscored).

## Blocked
- None.

## Done recently
- 2026-12-01: deleted `01-architecture.md`, aligned README commands to `make`, committed the doc migration.
- Last session log before today: 2026-08-26 (docs reorganization). Latest migration file is dated 2026-07-13 (category staging).

## Repo state
- Branch `docs/adopt-starter-structure`, pushed to `origin` (head `e5e5b11`), based on `main` at `854adda`; `main` is untouched. The `/wrap` files (log `-2` and this file) are uncommitted.
- Latest log: `.agents/logs/2026-12-01-2.md`.

## Active risks
- BACKLOG status notes come from reading the code, not from the old checkboxes. Real Milestone 1 progress is unconfirmed.
- `02-frontend.md` and `ARCHITECTURE.md` disagree on the sidebar navigation (BACKLOG DOC-02).
- README "Core Features" still reads as fully built; `ARCHITECTURE.md` tags are the reference.
- No tests are wired (only an ad hoc `core/run_tests.ts`), and no auth beyond headers; fine for local MVP, not for deployment.
