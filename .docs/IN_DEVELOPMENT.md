# In development

Updated: 2026-12-05. Work in flight only; loaded every session, keep it short.
Plan: `ROADMAP.md` (17 steps to MVP plus 10a, 10b, 12a and 12b, then handover). Backlog: `BACKLOG.md` (read only when asked).

## In progress
- Steps 5 to 16 (with 10a, 10b, 12a and 12b) and the first UI polish run are on `feat/stage-a`; the MVP ships as one PR when ready (owner decision 2026-12-03).
- The clinic owner's test comes much later (owner and clinic owner apart for about 10 more days from 2026-12-05); until then, polish before handover.

## Next up (max 3)
- Recurring and installment entries (after-MVP item 2, pulled forward 2026-12-05): stop A (API, migration `20261206000000_entry_series.sql`) waiting for the owner's review; stop B (quick entry switch, ledger list, review card) next.
- BACKLOG POL-06: full UI/UX polish pass from the owner's nitpick list, before the dry run.
- Step 17 (MVP dry run), the last roadmap step before handover (after-MVP item 1, with BACKLOG HND-01).

## Blocked
- None.

## Done recently
- 2026-12-05: BACKLOG DEV-04, the API survives a dropped database connection (checked live by restarting the db container).
- 2026-12-05: step 16, dashboard screen (`8c14551`): period picker, headline, open and overdue cards, averages and fixed costs, SVG column chart with table view, best and worst month, breakdown lists; ledger opens "Em aberto" from `?view=open`; owner approved in the browser.
- 2026-12-05: demo seed (`a883af4`): `scripts/seed_demo_data.py`, `make demo-seed` / `make demo-clear`, rows tagged `source = 'demo'`; historical seed payment methods match the form; DEV-03 closed by `make db-reset`.
- 2026-12-05: step 15, metric engine (`7822167`): `evaluateMetric`, periods and 18 presets in `core/finance/`, `GET /metrics?period=...` owner only; old formulas deleted; checked live against hand SQL.
- 2026-12-03: step 14, expense type (`8897699`, `a122535`): per-category default and per-row `expense_type`, "Tipo" on expense items in the entry form.
- 2026-12-03: step 12a, future and unpaid entries (`69692a2`, `fc50a97`, `5d883f8`).

## Repo state
- `main` at `adf8a87`. Working branch `feat/stage-a` (latest code `8c14551`); pushed to `origin` up to `f63aebb`.
- `npm run build -w frontend` needs `sudo rm -rf frontend/.next` first (root-owned files from the Docker `web` container); not run this session.
- Local database was reset on 2026-12-05 (all migrations applied fresh) and holds the historical seed plus the demo data.
- Latest log: `.agents/logs/2026-12-05-2.md`.

## Active risks
- Identity is header-based and spoofable until Phase 2; RLS guards against query bugs, not hostile clients. No other business may use the app before real auth.
- On Supabase, forced RLS (now also on `users`) may affect the seed and admin repairs if `postgres` does not bypass it (BACKLOG HND-01).
- Nothing loads `.env`; the code defaults apply (BACKLOG DEV-ENV).
- An item the owner adds to a staff member's pending group is invisible to that staff member (BACKLOG GRP-01).
