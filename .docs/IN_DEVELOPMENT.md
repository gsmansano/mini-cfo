# In development

Updated: 2026-12-05. Work in flight only; loaded every session, keep it short.
Plan: `ROADMAP.md` (17 steps to MVP plus 10a, 10b, 12a and 12b, then handover). Backlog: `BACKLOG.md` (read only when asked).

## In progress
- Steps 5 to 16 (with 10a, 10b, 12a and 12b), recurring and installment entries (after-MVP item 2) and the first UI polish run are on `feat/stage-a`; the MVP ships as one PR when ready (owner decision 2026-12-03).
- The clinic owner's test comes much later (owner and clinic owner apart for about 10 more days from 2026-12-05); until then, polish before handover.

## Next up (max 3)
- Category management (ROADMAP after-MVP item 3, pulled forward 2026-12-05): a settings screen where the owner creates, edits and deletes categories and groups; planning started.
- BACKLOG POL-06: full UI/UX polish pass from the owner's nitpick list, before the dry run; the list itself: TBD with the owner.
- Step 17 (MVP dry run), the last roadmap step before handover (after-MVP item 1, with BACKLOG HND-01).

## Blocked
- None.

## Done recently
- 2026-12-05: recurring and installment entries (`23cd542`, `c18435e`): `entry_series` migration, `/series` routes, 12-month top-up, staff plans reviewed as one; "Recorrente ou parcelado?" on quick entry, the ledger's "Recorrentes e parcelados" view, a review plan card; every date field now reads dd/mm/aaaa (`DateInput`); "Dividir forma de pagamento".
- 2026-12-05: BACKLOG DEV-04 (`fd5f46b`), the API survives a dropped database connection.
- 2026-12-05: step 16, dashboard screen (`8c14551`): period picker, headline, open and overdue cards, averages and fixed costs, SVG column chart with table view, best and worst month, breakdown lists; ledger opens "Em aberto" from `?view=open`; owner approved in the browser.
- 2026-12-05: step 15, metric engine (`7822167`): `evaluateMetric`, periods and 18 presets in `core/finance/`, `GET /metrics?period=...` owner only; old formulas deleted; checked live against hand SQL.

## Repo state
- `main` at `adf8a87`. Working branch `feat/stage-a` (latest code `c18435e`); pushed to `origin` with the 2026-12-05 (3) wrap.
- `npm run build -w frontend` needs `sudo rm -rf frontend/.next` first (root-owned files from the Docker `web` container); not run this session.
- Local database was reset on 2026-12-05 and holds the historical seed plus the demo data; migration `20261206000000_entry_series.sql` was applied by hand afterwards (a fresh `make db-reset` runs it too).
- Latest log: `.agents/logs/2026-12-05-3.md`.

## Active risks
- Identity is header-based and spoofable until Phase 2; RLS guards against query bugs, not hostile clients. No other business may use the app before real auth.
- On Supabase, forced RLS (now also on `users`) may affect the seed and admin repairs if `postgres` does not bypass it (BACKLOG HND-01).
- Nothing loads `.env`; the code defaults apply (BACKLOG DEV-ENV).
- An item the owner adds to a staff member's pending group is invisible to that staff member (BACKLOG GRP-01).
- Open-ended recurring entries are topped up only when the owner opens a screen; if the owner stays away for over a year, the months beyond the last top-up appear on the next visit.
