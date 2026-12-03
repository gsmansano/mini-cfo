# In development

Updated: 2026-12-03 (second session). Work in flight only; loaded every session, keep it short.
Plan: `ROADMAP.md` (17 steps to MVP plus 10a, 10b, 12a and 12b, then handover). Backlog: `BACKLOG.md` (read only when asked).

## In progress
- Steps 5 to 12, 10b and the first UI polish run are on `feat/stage-a`; the MVP ships as one PR when ready (owner decision 2026-12-03).

## Next up (max 3)
- Step 12a: future and unpaid entries, money to receive or to pay (mostly bills, future spending and purchases, and sales paid later). How unpaid is stored (an empty `payment_date`?) and whether cash numbers count only paid entries are decided when building; the dates get their own line in quick entry.
- Step 12b: calendar, before Stage D; reuses the ledger's lines, `ActionMenu` and the `from`/`to` filter.

## Blocked
- None.

## Done recently
- 2026-12-03: step 10b, grouped entries (migration `20261204000000_grouped_entries.sql`, group API, item and split-payment lines in quick entry; `9bd2945`, `1ebd5d3`); the owner tested the full flow live. UI polish: field order, compact type toggle, wider entry box, sidebar icon strip (`ca60033`).
- 2026-12-03: step 13 pulled forward, clinic spreadsheet session (structure only); step 10b planned, step 14 became an expense type; committed as `d8d61ee`.
- 2026-12-02: steps 11 and 12, owner's ledger list and screen with the "Ver detalhes" audit view.
- 2026-12-02: step 10a, duplicate warning on quick entry and a duplicate flag on Revisão.
- 2026-12-02: step 10, review screen with approve, inline edit and two-tap reject.

## Repo state
- `main` at `adf8a87`. Working branch `feat/stage-a` (latest code `ca60033`), pushed to `origin` with this session's wrap.
- `npm run build -w frontend` needs `sudo rm -rf frontend/.next` first (root-owned files from the Docker `web` container); not run this session.
- Local database holds mock entries from live checks (BACKLOG DEV-03); `make db-reset` clears them.
- Latest log: `.agents/logs/2026-12-03-2.md`.
- Migrations `20261202000000_duplicate_matching.sql`, `20261203000000_owner_reads_member_names.sql` and `20261204000000_grouped_entries.sql` were applied by hand to the running local database; another existing volume needs the same (run the files with `psql`) or `make db-reset`.

## Active risks
- Identity is header-based and spoofable until Phase 2; RLS guards against query bugs, not hostile clients. No other business may use the app before real auth.
- On Supabase, forced RLS (now also on `users`) may affect the seed and admin repairs if `postgres` does not bypass it (BACKLOG HND-01).
- Nothing loads `.env`; the code defaults apply (BACKLOG DEV-ENV).
- Every entry is recorded as paid on its entry date until step 12a; future bills cannot be entered as unpaid yet.
- The API process dies if Postgres drops an idle connection (no `pg` pool error listener; BACKLOG DEV-04).
- An item the owner adds to a staff member's pending group is invisible to that staff member (BACKLOG GRP-01).
