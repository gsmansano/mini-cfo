# In development

Updated: 2026-12-01 (docs review). Work in flight only; loaded every session, keep it short.
Backlog: `BACKLOG.md` (read only when asked).

## In progress
- Product direction session 2026-12-01: `product_scope.md` approved and the docs aligned to it (five screens, three roles, preset dashboard, two phases). Uncommitted, awaiting owner review. Work stays on `docs/adopt-starter-structure`; no PR for now.

## Next up (max 3)
- Review and commit the doc alignment (owner).
- Session to share the clinic's spreadsheet structure, to inform categories, the calendar and the calculations.
- Score the backlog (new SCR, PH2, BE-09 and BE-11 items) and pick the first code task.

## Blocked
- None.

## Done recently
- 2026-12-01: deleted `01-architecture.md`, aligned README commands to `make`, committed the doc migration.
- Last session log before today: 2026-08-26 (docs reorganization). Latest migration file is dated 2026-07-13 (category staging).

## Repo state
- Branch `docs/adopt-starter-structure`, pushed to `origin` (head `f3c25c8`), based on `main` at `854adda`; `main` is untouched. The docs-review edits are uncommitted.
- Latest log: `.agents/logs/2026-12-01-2.md`.

## Active risks
- BACKLOG status notes come from reading the code, not from the old checkboxes. Real Milestone 1 progress is unconfirmed.
- Queries are not scoped by `business_id` (BE-08), and `/metrics` formulas differ from `spec_backend.md` (BE-09). Docs are now tagged accordingly.
- README "Core Features" still reads as fully built; `ARCHITECTURE.md` tags are the reference.
- No tests are wired (only an ad hoc `core/run_tests.ts`), and no auth beyond headers; fine for local MVP, not for deployment.
