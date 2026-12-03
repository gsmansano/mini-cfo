# In development

Updated: 2026-12-02. Work in flight only; loaded every session, keep it short.
Plan: `ROADMAP.md` (17 steps to MVP plus 10a, 12a and 12b, then handover). Backlog: `BACKLOG.md` (read only when asked).

## In progress
- Steps 5 to 10a are on `feat/stage-a`, pushed; not merged. PR when the owner chooses.
- Step 11 (owner's `GET /ledgers` list, queue moved to `GET /ledgers/pending`) and step 12 (ledger screen with "Ver detalhes" audit view; migration `20261203000000_owner_reads_member_names.sql`) built and checked, awaiting review; not committed.

## Next up (max 3)
- Step 12a: future and unpaid entries.
- Step 12b: calendar, before Stage D.

## Blocked
- None.

## Done recently
- 2026-12-02: step 10a, duplicate warning on quick entry and a duplicate flag on Revisão (migration with `unaccent` and `fuzzystrmatch`); recent-entries list collapsed; SVG alert icon.
- 2026-12-02: owner checked Stage B; calendar moved into the MVP as step 12b (owner only; day, month and year views; lines, not tables; PC first); recent-entries list to start collapsed (step 10a); roadmap time estimates removed.
- 2026-12-02: roadmap additions approved: step 10a (duplicate warning), step 12a (future and unpaid entries), after-MVP item 2 (recurring entries).
- 2026-12-02: step 10, review screen with approve, inline edit and two-tap reject; red `(!)` on Revisão and a dot on the phone menu.
- 2026-12-02: step 9, quick entry screen; `GET /ledgers/mine`, `PATCH /ledgers/:id` and soft `DELETE /ledgers/:id` pulled forward from step 11.
- 2026-12-02: steps 7 and 8, API client, dev Role Switcher, pt-BR formatting, form primitives, real routes and role-filtered shell.

## Repo state
- `main` at `adf8a87`. Working branch `feat/stage-a` holds steps 5 to 10a and the 2026-12-02 wraps; pushed to `origin`.
- `npm run build -w frontend` needs `sudo rm -rf frontend/.next` first (root-owned files from the Docker `web` container).
- Local database holds mock entries from live checks (BACKLOG DEV-03); `make db-reset` clears them.
- Latest log: `.agents/logs/2026-12-02-5.md`.
- Migrations `20261202000000_duplicate_matching.sql` and `20261203000000_owner_reads_member_names.sql` were applied by hand to the running local database; another existing volume needs the same (run the files with `psql`) or `make db-reset`.

## Active risks
- Identity is header-based and spoofable until Phase 2; RLS guards against query bugs, not hostile clients.
- On Supabase, forced RLS may affect the seed and admin repairs if `postgres` does not bypass it (BACKLOG HND-01).
- Nothing loads `.env`; the code defaults apply (BACKLOG DEV-ENV).
- Every entry is recorded as paid on its entry date until step 12a; future bills cannot be entered as unpaid yet.
