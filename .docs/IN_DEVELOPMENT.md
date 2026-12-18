# In development

Updated: 2026-12-18. Work in flight only; loaded every session, keep it short.
Plan: `ROADMAP.md` (Stage F: 18 done, 22 set up on the PC and waiting only for a second keep-alive day; 21 only lacks the phone check; 19 and 20 leftovers, 23, the dry run 17 on the live app, then 24). Owner's order now: close 22, then the clinic's seed (23). Backlog: `BACKLOG.md` (read only when asked).

## In progress
- ROADMAP 22: the PC backup is set up and the restore test passed (2026-12-18). Left, by the owner: a second keep-alive day (Cloudflare "Cron events", after 09:00 Brasília on 2026-12-19); then 22 is done. The first scheduled backup runs Monday 2026-12-21 at 12:00.
- `feat/bill-ux` (local, not pushed): the 2026-12-17 wrap docs, the "Repete" live preview and the plain-words pass (COPY-01), all approved by the owner; push and open the PR when the owner chooses.

## Next up (max 3)
- Owner: check the second keep-alive day, then mark step 22 done. TBD with the owner: update the README backup step 5 (it still says two tasks, at log on and daily; BACKLOG BKP-02).
- Then step 23, the seed for the clinic: the clinic's business, logins and categories, a staff login for "Teste" and the live demo seed run (live writes need the owner's OK). TBD with the owner: the database tests against a throwaway Supabase (20), the phone check (21), the dry run 17 on the live app, then 24.
- Later (owner, 2026-12-18): the ⓘ help and examples (POL-06) and the "Como funciona" page (HELP-01).

## Blocked
- None.

## Done recently
- 2026-12-18: PC backup set up (`pg_dump` 17.12, GPG key "Ellie backups" with a copy off the PC, `~/.pg_service.conf` service `ellie-prod`, `~/.pgpass`); first live backup saved; restore test passed (all tables, 14 migrations); Windows task "Ellie backup" weekly on Monday at 12:00, catching up after a missed start, tested once.
- 2026-12-18: plain-words pass (COPY-01, `fb111f1`): "Histórico", "Esperando aprovação", "Aprovação" filter, "Parece repetido", "Repete" / "Parar de repetir", "Fora do comum", plainer error messages; HELP-01 deferred.
- 2026-12-18: "Repete" shows a live "Como vai ficar" preview (next 3 dates, status tags, "≈" amounts, how it ends) in place of three hint texts (`2e49be3`); the owner checked BILL-01 and the preview in the browser; the first keep-alive sale confirmed live.
- 2026-12-17: PR #8 squash-merged (`d25d937`) and deployed: ROADMAP 22 safety nets (keep-alive cron, backup and restore-test scripts), demo seed for any demo business, TZ-01, README deploy note, and TZ-02 (dashboard fee switch dated in UTC, caught by CI after 21:00).
- 2026-12-17: "Teste" became the developer's demo business on the live app (flagged demo, keep-alive secrets set).
- 2026-12-17: PR #6 squash-merged to `main` (`818586e`) and deployed by the workflow; ruleset "Protect main" active; PR #7 (docs) merged (`3406320`).
- 2026-12-17: ROADMAP 18 done: Supabase project in São Paulo, one Worker `ellie` with static pages and `/api`, Hyperdrive, "today" in Brazil time, CI on Postgres 17, deploy on merge with a migration guard.

## Repo state
- `main` at `d25d937` (PR #8 squash-merged 2026-12-17). Working branch `feat/bill-ux` (local, not pushed): `a4c0918` (the 2026-12-17 wrap docs), `2e49be3` (the "Repete" preview), `595b18a` (wrap docs), `fb111f1` (plain words) and `5219bbe` (wrap docs) and this wrap's docs commit.
- Live: Worker `ellie` on its `workers.dev` address (GitHub variable `APP_URL`), deployed from `main` by the workflow (last on 2026-12-17 at 21:32 Brasília, with the daily cron at 12:00 UTC); Supabase project in São Paulo with all 14 migrations. It holds only the demo business "Teste" (flagged demo 2026-12-17) with one owner login `teste`, no staff. Worker secrets: `SESSION_SECRET`, `KEEPALIVE_BUSINESS_ID`, `KEEPALIVE_USER_ID`.
- `main` protected by the repository ruleset "Protect main" (active): PR required with 0 approvals, required checks "Tests, builds and lint" and "Database tests", linear history, no force-push or deletion, no bypass. Check it with `gh api repos/{owner}/{repo}/rulesets`, not the classic branch protection API.
- Local database lives in an anonymous Docker volume (BACKLOG DEV-06); root-owned files in `frontend/.next` can break the frontend build (DEV-07). `make dev-db` runs in the foreground; for a detached start use `docker compose --profile dev up -d db`.
- Checks on 2026-12-18: backend tests 232, frontend 283, backend build, frontend lint and typecheck (database tests last run 2026-12-17: 132 of 132; no backend change since).
- Latest log: `.agents/logs/2026-12-18-3.md`.

## Active risks
- Backups are weekly and run only when the PC is on; switch to daily before the clinic's real data goes in (step 23, BACKLOG BKP-02).
- Tests that depend on the clock can pass locally and fail in CI after 21:00 Brasília (TZ-02); any SQL that turns a timestamp into a date must use `APP_TIME_ZONE`.
- Backups live only on the developer's PC (owner's choice); copy them off now and then and keep the GPG private key apart (BACKLOG BKP-01). Without the private key no backup opens.
- The daily keep-alive adds about 365 R$ 1,00 sales a year to "Teste", which shifts its dashboard numbers (BACKLOG KEEP-01).
- The site is public on `workers.dev`; only the login protects it. We own password safety (hashing, the lock after 5 failures, the session secret in Cloudflare).
- Schema changes are manual: a merge with a new migration stops the deploy until the owner pushes it with `npx supabase db push --remote` and re-runs Deploy with the tick. Pushing a migration before merging can break the live code if the change is not backward compatible.
- The Cloudflare token has more Workers permissions than the deploy needs (BACKLOG DEP-01).
- Local Docker runs Postgres 15 while Supabase and CI run 17 (BACKLOG DEV-08).
- "Esperando aprovação" is a long status tag in the ledger and Review lists on a PC; not yet checked in the browser.
- The "Repete" preview copies the backend's date rule (`occurrenceDate`); a change to one must change the other.
- Existing paid entries with "Boleto" (none in real data yet) need the real method before any other edit is saved.
- An item the owner adds to a staff member's pending group is invisible to that staff member (BACKLOG GRP-01).
- Open-ended recurring entries are topped up only when the owner opens a screen.
- Unique category and group names rely on `app.normalize_name` over `unaccent`; an extension upgrade may need a `REINDEX`.
