# In development

Updated: 2026-12-16. Work in flight only; loaded every session, keep it short.
Plan: `ROADMAP.md` (Stage F: step 18 in progress, then 19 to 23, the dry run 17 on the live app, then 24). Backlog: `BACKLOG.md` (read only when asked).

## In progress
- ROADMAP 18 hosting spike on `feat/handover-deploy` (not pushed): the Worker entry, secret check and static export are built; not yet run on a real Worker or against Supabase.
- The clinic owner saw a demo; their two requests (repeating bills, boleto paid by Pix or cash) are built and waiting for the owner's browser check.

## Next up (max 3)
- Owner checks the bill changes in the browser (`make dev+`, login `dono`), then pushes `feat/handover-deploy` and opens the PR when ready.
- Finish step 18: existing 100,000-round hashes on a Worker (reset or rehash at login), Supabase connection (Hyperdrive or pooler) and `WEB_ORIGINS` in `wrangler.toml`, `NEXT_PUBLIC_API_URL` at build time, a real test deploy; record the outcome in `DECISIONS.md`.
- Steps 19 to 23, then 17 on the live app, then 24.

## Blocked
- None.

## Done recently
- 2026-12-16: repeating bills after the clinic owner's demo (BILL-01, `b45845e`, `58557dc`, `536020c`, `1e64e87`): "Repete" as the owner's default with plain hints, the "Tipo" explanation, the "Pagar" sheet (date, real amount, how it was paid), Boleto only on open bills, `entry_series.amount_varies` (migration approved) with "≈" guesses that follow the last amount paid.
- 2026-12-16: step 18 in part: the Worker refuses requests without a real session secret (`e8a1bb9`); the static web export builds (all 7 routes); the date-dependent card fee test fixed (TEST-DATE).
- 2026-12-15: step 18 started (`2510541`, no log that day): the API split into `app.ts` with a Node entry and a Worker entry, `DATABASE_URL`, `wrangler.toml`, Next static export, PBKDF2 at 15,000 rounds for new passwords.
- 2026-12-06: ROADMAP 16a lean login (owner checked in the browser): `user_credentials` and `businesses.is_demo` migration, PBKDF2 hash, HS256 session cookie, lock after 5 failures, `/auth/*`, cookie-only middleware, demo-only "Ver como", "Entrar" screen, "Configurações > Empresa", `scripts/manage_users.py`; Role Switcher and fake headers removed.
- 2026-12-06: named the app Ellie, with a placeholder elephant icon (`08d134f`); docs refreshed after PR #4, roadmap and backlog reviewed, Supabase Auth set aside for now (`e995c68`).
- 2026-12-06: cleanup sweep (`b887c06`, `cc71e71`, `216a06f`, `c7f769e`): dead code removed, shared route helpers and failure type, one source for entry types and date limits, quick entry form split (549 to 395 lines) with tested helpers; owner tested quick entry in the browser.
- 2026-12-06: CI-01 (`8112aae`): GitHub Actions on PRs to `main`, tests, builds, lint and the database tests on a Postgres 15 service (rehearsed locally: 117 pass on migrations only). DOC-02 (`e1484bb`): `ARCHITECTURE.md` rules only, detail moved to the specs, stale calendar and dashboard spec text fixed.
- 2026-12-06: COL-01 colour review: teal grey roles as CSS variables (variant C: deeper light surfaces, dark teal sidebar), tokens without `slate`, `design-system/contrast.test.ts`, tinted section panels on the dashboard; owner approved, user feedback later (COL-02 `<Section>` waits for it).
- 2026-12-06: owner approved the card screens in the browser; CARD-03 built: version checks on fee mode and simple-rate saves (table versions now move on rate-only edits), a fee warning on recurring template edits, which now keep installments, table and saved card, and card fees and saved cards in the demo seed; calendar stays at the full sale value.

## Repo state
- `main` at `0643b30` (PR #5 merged 2026-12-07; local `feat/lean-login` deleted). Working branch `feat/handover-deploy`, local only: `2510541`, `e8a1bb9`, `b45845e`, `58557dc`, `536020c`, `1e64e87`, plus the test fix and this wrap.
- Local database reset and seeded on 2026-12-16 (fake dev logins `dono` / `dono-local`, `equipe` / `equipe-local`, `dev`); it lives in an anonymous Docker volume, so recreating the `db` container empties it (BACKLOG DEV-06).
- Root-owned files from the Docker `web` container in `frontend/.next` break `npm run build -w frontend`; clear them with a throwaway container (`docker run --rm -v "$PWD/frontend:/f" alpine rm -rf /f/.next`) or sudo (BACKLOG DEV-07).
- Checks on 2026-12-16: backend tests 222, frontend 275, database tests 129 of 129 (before 21:00; TEST-TZ still fails late at night), lint, both builds.
- Latest log: `.agents/logs/2026-12-16.md`.

## Active risks
- With the lean login we own password safety: hashing, the lock after failed attempts and the session secret. New hashes use 15,000 PBKDF2 rounds to fit Workers' CPU limit; hashes made before keep 100,000 and may exceed it on a Worker until reset (the format stores its count).
- On Supabase, forced RLS (now also on `users`) may affect the seed and admin repairs if `postgres` does not bypass it (BACKLOG HND-01).
- Nothing loads `.env`; the code defaults apply (BACKLOG DEV-ENV). Production must set `SESSION_SECRET` and `WEB_ORIGINS`; the Worker answers 500 to every request without a real secret, and a production web build needs `NEXT_PUBLIC_API_URL` or it calls `localhost:8000`.
- Existing paid entries with "Boleto" (none in real data yet) now need the real method before any other edit is saved.
- An item the owner adds to a staff member's pending group is invisible to that staff member (BACKLOG GRP-01).
- Open-ended recurring entries are topped up only when the owner opens a screen; if the owner stays away for over a year, the months beyond the last top-up appear on the next visit.
- Unique category and group names rely on `app.normalize_name`, declared immutable over `unaccent`; if the `unaccent` rules ever change (an extension upgrade), those indexes need a `REINDEX`.
