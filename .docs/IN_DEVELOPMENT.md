# In development

Updated: 2026-12-17. Work in flight only; loaded every session, keep it short.
Plan: `ROADMAP.md` (Stage F: 18 done, 22 built and deployed, waiting for the owner's PC setup; 21 only lacks the phone check; 19 and 20 leftovers, 23, the dry run 17 on the live app, then 24). Backlog: `BACKLOG.md` (read only when asked).

## In progress
- ROADMAP 22 is live (PR #8 merged and deployed 2026-12-17): the Worker cron adds the first R$ 1,00 keep-alive sale to "Teste" on 2026-12-18 at 09:00 Brasília. Left, by the owner: the PC setup from the README, one restore test of a live backup, two days of both keep-alives (Cloudflare "Cron events", `backup.log`).
- The clinic owner's two requests (repeating bills, boleto paid by Pix or cash) are built and still waiting for the owner's browser check.

## Next up (max 3)
- Check on 2026-12-18 after 09:00 Brasília that the first keep-alive sale is in "Teste" (Cloudflare "Cron events" or the ledger). Owner: PC setup from the README (`pg_dump` 17, GPG key with a copy off the PC, `~/.pg_service.conf` and `~/.pgpass`, Task Scheduler), one restore test, two days of both keep-alives, then step 22 is done.
- Owner checks the bill changes in the browser (`make dev-db` then `make dev+`, login `dono`). Then step 23: a staff login for "Teste" and the live demo seed run (both need the owner's OK), the clinic's business, logins and categories; the leftovers (phone check, database tests against a throwaway Supabase); the dry run 17 on the live app, then 24. TBD with the owner: the order.

## Blocked
- None.

## Done recently
- 2026-12-17: PR #8 squash-merged (`d25d937`) and deployed: ROADMAP 22 safety nets (keep-alive cron, backup and restore-test scripts), demo seed for any demo business, TZ-01, README deploy note, and TZ-02 (dashboard fee switch dated in UTC, caught by CI after 21:00).
- 2026-12-17: "Teste" became the developer's demo business on the live app (flagged demo, keep-alive secrets set).
- 2026-12-17: PR #6 squash-merged to `main` (`818586e`) and deployed by the workflow; ruleset "Protect main" active; PR #7 (docs) merged (`3406320`).
- 2026-12-17: ROADMAP 18 done: Supabase project in São Paulo, one Worker `ellie` with static pages and `/api`, Hyperdrive, "today" in Brazil time, CI on Postgres 17, deploy on merge with a migration guard.
- 2026-12-16: repeating bills after the clinic owner's demo (BILL-01): "Repete" default, the "Tipo" explanation, the "Pagar" sheet, Boleto only on open bills, `entry_series.amount_varies` with "≈" guesses.
- 2026-12-15: the API split into `app.ts` with a Node entry and a Worker entry, `wrangler.toml`, Next static export, PBKDF2 at 15,000 rounds for new passwords (`2510541`).

## Repo state
- `main` at `d25d937` (PR #8 squash-merged 2026-12-17). `feat/safety-nets` deleted after the merge. This wrap's docs (log `2026-12-17-5.md`, IN_DEVELOPMENT, ROADMAP, BACKLOG) stay uncommitted and go into the next feature branch's first commit; no PR only for a wrap.
- Live: Worker `ellie` on its `workers.dev` address (GitHub variable `APP_URL`), deployed from `main` by the workflow (last on 2026-12-17 at 21:32 Brasília, with the daily cron at 12:00 UTC); Supabase project in São Paulo with all 14 migrations. It holds only the demo business "Teste" (flagged demo 2026-12-17) with one owner login `teste`, no staff. Worker secrets: `SESSION_SECRET`, `KEEPALIVE_BUSINESS_ID`, `KEEPALIVE_USER_ID`.
- `main` protected by the repository ruleset "Protect main" (active): PR required with 0 approvals, required checks "Tests, builds and lint" and "Database tests", linear history, no force-push or deletion, no bypass. Check it with `gh api repos/{owner}/{repo}/rulesets`, not the classic branch protection API.
- Local database lives in an anonymous Docker volume (BACKLOG DEV-06); root-owned files in `frontend/.next` can break the frontend build (DEV-07). `make dev-db` runs in the foreground; for a detached start use `docker compose --profile dev up -d db`.
- Checks on 2026-12-17: backend tests 232, frontend 275, database tests 132 of 132 (after 21:00 Brasília), backend build; CI green on PR #8's last commit (`7793967`), including frontend lint, the deployed-style build and the Worker dry run.
- Latest log: `.agents/logs/2026-12-17-5.md`.

## Active risks
- No live backup exists until the owner finishes the PC setup; until then a lost Supabase project loses everything live (only test data today).
- Tests that depend on the clock can pass locally and fail in CI after 21:00 Brasília (TZ-02); any SQL that turns a timestamp into a date must use `APP_TIME_ZONE`.
- Backups live only on the developer's PC (owner's choice); copy them off now and then and keep the GPG private key apart (BACKLOG BKP-01). Without the private key no backup opens.
- The daily keep-alive adds about 365 R$ 1,00 sales a year to "Teste", which shifts its dashboard numbers (BACKLOG KEEP-01).
- The site is public on `workers.dev`; only the login protects it. We own password safety (hashing, the lock after 5 failures, the session secret in Cloudflare).
- Schema changes are manual: a merge with a new migration stops the deploy until the owner pushes it with `npx supabase db push --remote` and re-runs Deploy with the tick. Pushing a migration before merging can break the live code if the change is not backward compatible.
- The Cloudflare token has more Workers permissions than the deploy needs (BACKLOG DEP-01).
- Local Docker runs Postgres 15 while Supabase and CI run 17 (BACKLOG DEV-08).
- Existing paid entries with "Boleto" (none in real data yet) need the real method before any other edit is saved.
- An item the owner adds to a staff member's pending group is invisible to that staff member (BACKLOG GRP-01).
- Open-ended recurring entries are topped up only when the owner opens a screen.
- Unique category and group names rely on `app.normalize_name` over `unaccent`; an extension upgrade may need a `REINDEX`.
