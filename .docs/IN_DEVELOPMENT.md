# In development

Updated: 2026-12-01. Work in flight only; loaded every session, keep it short.
Backlog: `BACKLOG.md` (read only when asked).

## In progress
- Product direction is defined and the docs are aligned to it (`product_scope.md` approved: five screens, three roles, preset dashboard, two phases). Work stays on `docs/adopt-starter-structure`; no PR for now, everything will be merged in one larger PR later.

## Next up (max 3)
- Session to share the clinic's spreadsheet structure (informs categories, calendar, dashboard presets).
- Score the backlog (new SCR, PH2, BE-09 and BE-11 items).
- Pick the first code task (TBD; schema changes such as BE-11 need approval).

## Blocked
- None.

## Done recently
- 2026-12-01: docs reviewed against the code; rules 02-04 moved to `.docs/spec_*.md` and `schema.dbml`; product direction defined and docs aligned (`939102e`, `e70eb14`).
- Latest migration file is dated 2026-07-13 (category staging). Last code work was in July 2026.

## Repo state
- Branch `docs/adopt-starter-structure`, pushed to `origin` (head `e70eb14`), based on `main` at `854adda`; `main` is untouched. The `/wrap` files (log `-3` and this file) are uncommitted.
- Latest log: `.agents/logs/2026-12-01-3.md`.

## Active risks
- BACKLOG status notes come from reading the code, not from the old checkboxes. Real Milestone 1 progress is unconfirmed.
- Queries are not scoped by `business_id` (BE-08), and `/metrics` formulas differ from `spec_backend.md` (BE-09). Docs are now tagged accordingly.
- README "Core Features" still reads as fully built; `ARCHITECTURE.md` tags are the reference.
- No tests are wired (only an ad hoc `core/run_tests.ts`), and no auth beyond headers; fine for local MVP, not for deployment.
