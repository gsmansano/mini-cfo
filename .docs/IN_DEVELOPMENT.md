# In development

Updated: 2026-12-03. Work in flight only; loaded every session, keep it short.
Plan: `ROADMAP.md` (17 steps to MVP plus 10a, 10b, 12a and 12b, then handover). Backlog: `BACKLOG.md` (read only when asked).

## In progress
- Steps 5 to 12 are on `feat/stage-a`, pushed; not merged. PR when the owner chooses.

## Next up (max 3)
- Step 10b: grouped entries (several items and a split payment in one entry; migration and approval lifecycle change need the owner's approval; decide the split rows' `payment_method` and duplicate checks per row or per group; the form stays one item, one payment by default, with extra lines on demand).
- Step 12a: future and unpaid entries (the clinic's expense sheet confirms paid/unpaid and a reference month; unpaid as an empty `payment_date` still to be confirmed; whether cash numbers count only paid entries TBD).
- Step 12b: calendar, before Stage D; reuses the ledger's lines, `ActionMenu` and the `from`/`to` filter.

## Blocked
- None.

## Done recently
- 2026-12-03: step 13 pulled forward, clinic spreadsheet session (structure only; the 2027 files are empty templates). Added step 10b (grouped entries), changed step 14 to an expense type, presets for step 15, after-MVP item 4 (trial businesses), BACKLOG FEE-01 and HRS-01; tenancy check recorded in DECISIONS; committed as `d8d61ee`. Open questions for the clinic (CTSI, who fills the revenue sheet, past years' files) in DECISIONS.
- 2026-12-02: steps 11 and 12, owner's paginated ledger list (`GET /ledgers`, queue on `GET /ledgers/pending`) and ledger screen with collapsed filters, flat lines, three-dots menu and the "Ver detalhes" audit view (migration for member names); AUD-01 and AUD-02 added to the backlog.
- 2026-12-02: step 10a, duplicate warning on quick entry and a duplicate flag on Revisão (migration with `unaccent` and `fuzzystrmatch`); recent-entries list collapsed; SVG alert icon.
- 2026-12-02: owner checked Stage B; calendar moved into the MVP as step 12b (owner only; day, month and year views; lines, not tables; PC first); recent-entries list to start collapsed (step 10a); roadmap time estimates removed.
- 2026-12-02: step 10, review screen with approve, inline edit and two-tap reject; red `(!)` on Revisão and a dot on the phone menu.

## Repo state
- `main` at `adf8a87`. Working branch `feat/stage-a` holds steps 5 to 12 (latest code `3daccf3`, docs `d8d61ee`); pushed to `origin`. The 2026-12-03 wrap files are uncommitted.
- `npm run build -w frontend` needs `sudo rm -rf frontend/.next` first (root-owned files from the Docker `web` container).
- Local database holds mock entries from live checks (BACKLOG DEV-03); `make db-reset` clears them.
- Latest log: `.agents/logs/2026-12-03.md`.
- Migrations `20261202000000_duplicate_matching.sql` and `20261203000000_owner_reads_member_names.sql` were applied by hand to the running local database; another existing volume needs the same (run the files with `psql`) or `make db-reset`.

## Active risks
- Identity is header-based and spoofable until Phase 2; RLS guards against query bugs, not hostile clients. No other business may use the app before real auth.
- On Supabase, forced RLS (now also on `users`) may affect the seed and admin repairs if `postgres` does not bypass it (BACKLOG HND-01).
- Nothing loads `.env`; the code defaults apply (BACKLOG DEV-ENV).
- Every entry is recorded as paid on its entry date until step 12a; future bills cannot be entered as unpaid yet.
- An entry's category is tied to its business only by the API until step 10b's foreign key.
