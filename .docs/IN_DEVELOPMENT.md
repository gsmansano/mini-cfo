# In development

Updated: 2026-12-01. Work in flight only; loaded every session, keep it short.
Plan: `ROADMAP.md` (17 steps to MVP, then handover). Backlog: `BACKLOG.md` (read only when asked).

## In progress
- Stage A (steps 1 to 6) done. Steps 5 and 6 are on `feat/stage-a`, not yet merged; PR when the owner chooses.

## Next up (max 3)
- Step 7: frontend plumbing (API client, role state and dev Role Switcher, pt-BR formatting, input primitives).
- Step 8: app shell (real routes, sidebar by role, `mockpages/` deleted).
- Step 9: quick entry screen, mobile first.

## Blocked
- None.

## Done recently
- 2026-12-01: step 6, RLS enabled and forced on all business tables, `app_user` role without `DELETE`, per-request identity transaction, trigger-fed `ledger_entry_history`, 15 database tests in `npm run test:db`.
- 2026-12-01: step 5, handover stack chosen: Supabase (Postgres and Auth) and Cloudflare (API and web); daily keep-alive from a Worker cron and a PC startup script, encrypted `pg_dump` from the PC; Supabase Pro when a business pays.
- 2026-12-01: steps 1 to 4 merged to `main` in PR #2 (`adf8a87`).

## Repo state
- `main` at `adf8a87`. Working branch `feat/stage-a` holds steps 5 and 6 plus this wrap (log `-7`), committed and pushed in this wrap.
- After pulling: `make db-reset` (new migration), then `docker compose restart api` (hot reload missed the change, BACKLOG DEV-02).
- Latest log: `.agents/logs/2026-12-01-7.md`.

## Active risks
- Identity is header-based and spoofable until Phase 2; RLS guards against query bugs, not hostile clients.
- On Supabase, forced RLS may affect the seed and admin repairs if `postgres` does not bypass it (BACKLOG HND-01).
- Nothing loads `.env`; the code defaults apply (BACKLOG DEV-ENV).
