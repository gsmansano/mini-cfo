# In development

Updated: 2026-12-17. Work in flight only; loaded every session, keep it short.
Plan: `ROADMAP.md` (Stage F: step 18 done; 19 to 23, the dry run 17 on the live app, then 24). Backlog: `BACKLOG.md` (read only when asked).

## In progress
- The clinic owner's two requests (repeating bills, boleto paid by Pix or cash) are built and still waiting for the owner's browser check.

## Next up (max 3)
- Push `docs/post-merge-wrap` and open its PR when the owner wants it; the next work can also continue on it.
- Owner checks the bill changes in the browser (`make dev+`, login `dono`).
- Steps 19 to 23 as reshaped by step 18 (no domain needed for now; Supabase project and deploy mostly done), then 17 on the live app, then 24. TBD with the owner: which parts of 19 to 21 remain.

## Blocked
- None.

## Done recently
- 2026-12-17: PR #6 squash-merged to `main` (`818586e`); the push deploy stopped at the migration guard as planned, the manual Deploy with the tick passed its live check; ruleset "Protect main" active.
- 2026-12-17: ROADMAP 18 done: Supabase project in São Paulo (migrations, Data API off, `app_user` login, HND-01 closed), migration removing `anon` and `authenticated` rights, one Worker `ellie` with static pages and `/api`, Hyperdrive, session secret, first deploy and a live login with a test owner; "today" in Brazil time (`APP_TIME_ZONE`); CI on Postgres 17 with the deploy-style build and a Worker dry run; deploy workflow on push to `main` with a migration guard and a live check; GitHub secrets set.
- 2026-12-16: repeating bills after the clinic owner's demo (BILL-01): "Repete" default, the "Tipo" explanation, the "Pagar" sheet, Boleto only on open bills, `entry_series.amount_varies` with "≈" guesses.
- 2026-12-16: the Worker refuses requests without a real session secret (`e8a1bb9`); the static web export builds; TEST-DATE fixed.
- 2026-12-15: the API split into `app.ts` with a Node entry and a Worker entry, `wrangler.toml`, Next static export, PBKDF2 at 15,000 rounds for new passwords (`2510541`).
- 2026-12-06: ROADMAP 16a lean login, the app named Ellie, cleanup sweep, CI-01, DOC-02, COL-01, CARD-03 (see `.agents/logs/2026-12-06*.md`).

## Repo state
- `main` at `818586e` (PR #6 squash-merged 2026-12-17). `feat/handover-deploy` deleted after the merge. Working branch `docs/post-merge-wrap` (from `main`): this wrap's docs only.
- Live: Worker `ellie` on its `workers.dev` address (GitHub variable `APP_URL`), Supabase project in São Paulo with all 14 migrations; it holds only the test business "Teste" and the owner login `teste`. Deployed from `main` by the Deploy workflow (manual run with the migrations tick, 2026-12-17).
- `main` protected by the repository ruleset "Protect main" (active): PR required with 0 approvals, required checks "Tests, builds and lint" and "Database tests", linear history, no force-push or deletion, no bypass. It still allows merge, squash and rebase; limiting it to squash is optional.
- Local database lives in an anonymous Docker volume (BACKLOG DEV-06); root-owned files in `frontend/.next` can break the frontend build (DEV-07).
- Checks on 2026-12-17: backend tests 230, frontend 275, backend build, lint, Worker dry run; database tests last run 2026-12-16 (129 of 129).
- Latest log: `.agents/logs/2026-12-17-2.md`.

## Active risks
- The site is public on `workers.dev`; only the login protects it. We own password safety (hashing, the lock after 5 failures, the session secret in Cloudflare). 15,000 PBKDF2 rounds fit the free plan's CPU limit on a real login.
- Schema changes are manual: a merge with a new migration stops the deploy until the owner pushes it with `npx supabase db push --remote` and re-runs Deploy with the tick. Pushing a migration before merging can break the live code if the change is not backward compatible.
- The Cloudflare token has more Workers permissions than the deploy needs (KV, R2, Pages, Containers and others); trim it to Workers Scripts Edit, Account Settings Read, User Details Read and Memberships Read when convenient.
- The test business "Teste" lives in the live database; decide in step 23 whether it becomes the demo business or is set inactive.
- Local Docker runs Postgres 15 while Supabase and CI run 17 (BACKLOG DEV-08).
- Existing paid entries with "Boleto" (none in real data yet) need the real method before any other edit is saved.
- An item the owner adds to a staff member's pending group is invisible to that staff member (BACKLOG GRP-01).
- Open-ended recurring entries are topped up only when the owner opens a screen.
- Unique category and group names rely on `app.normalize_name` over `unaccent`; an extension upgrade may need a `REINDEX`.
