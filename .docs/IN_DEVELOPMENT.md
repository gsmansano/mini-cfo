# In development

Updated: 2026-12-03 (fifth session). Work in flight only; loaded every session, keep it short.
Plan: `ROADMAP.md` (17 steps to MVP plus 10a, 10b, 12a and 12b, then handover). Backlog: `BACKLOG.md` (read only when asked).

## In progress
- Steps 5 to 14 (with 10a, 10b, 12a and 12b) and the first UI polish run are on `feat/stage-a`; the MVP ships as one PR when ready (owner decision 2026-12-03).

## Next up (max 3)
- Step 15: metric engine (one pure `core/` function plus presets from the clinic's summaries), reading `ledger_entries.expense_type`; deletes the old formulas.
- Then step 16 (dashboard screen) and step 17 (MVP dry run). BACKLOG DEV-04 (API crash on a dropped connection) is worth fixing before the dry run.

## Blocked
- None.

## Done recently
- 2026-12-03: step 14, expense type (`8897699`, `a122535`): migration `20261205000000_expense_type.sql` (category default plus a per-row type, check constraints), seed types, API fill-from-category, "Tipo" on expense items in the entry form; owner checked it in the browser.
- 2026-12-03: step 12b, the calendar as a day's page (`f60a1e9`, `4e0a120`): owner-only `GET /calendar/totals`, day page with the ledger's lines, totals at the foot and the quick entry form at the bottom, small month calendar with month and year dropdowns and markers; month and year money views dropped after the owner's review. PAY-02 closed by decision; NOTE-01 (entry notes) added to the backlog (`af1d055`).
- 2026-12-03: step 12a, future and unpaid entries without a migration (`69692a2`, `fc50a97`): `PATCH /ledgers/:id/payment`, `payment` and `order` filters, paid-only metrics, unpaid and other-day payment options in quick entry, "Em aberto" in the ledger; plain date labels "Data da venda" / "Data da despesa" (`5d883f8`).
- 2026-12-03: step 10b, grouped entries (migration `20261204000000_grouped_entries.sql`, group API, item and split-payment lines in quick entry; `9bd2945`, `1ebd5d3`); the owner tested the full flow live. UI polish: field order, compact type toggle, wider entry box, sidebar icon strip (`ca60033`).
- 2026-12-03: step 13 pulled forward, clinic spreadsheet session (structure only); step 10b planned, step 14 became an expense type; committed as `d8d61ee`.

## Repo state
- `main` at `adf8a87`. Working branch `feat/stage-a` (latest code `a122535`); pushed up to `3c778cf`, the step 14 commits and this wrap are not pushed yet.
- `npm run build -w frontend` needs `sudo rm -rf frontend/.next` first (root-owned files from the Docker `web` container); not run this session.
- Local database holds mock entries from live checks, including "Teste conta futura" (BACKLOG DEV-03); `make db-reset` clears them.
- Latest log: `.agents/logs/2026-12-03-5.md`.
- Migrations `20261202000000_duplicate_matching.sql`, `20261203000000_owner_reads_member_names.sql`, `20261204000000_grouped_entries.sql` and `20261205000000_expense_type.sql` were applied by hand to the running local database; another existing volume needs the same (run the files with `psql`) or `make db-reset`.

## Active risks
- Identity is header-based and spoofable until Phase 2; RLS guards against query bugs, not hostile clients. No other business may use the app before real auth.
- On Supabase, forced RLS (now also on `users`) may affect the seed and admin repairs if `postgres` does not bypass it (BACKLOG HND-01).
- Nothing loads `.env`; the code defaults apply (BACKLOG DEV-ENV).
- `/metrics` still counts every expense as fixed until step 15 replaces it.
- The API process dies if Postgres drops an idle connection (no `pg` pool error listener; BACKLOG DEV-04).
- An item the owner adds to a staff member's pending group is invisible to that staff member (BACKLOG GRP-01).
