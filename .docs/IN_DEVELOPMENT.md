# In development

Updated: 2026-12-06 (11). Work in flight only; loaded every session, keep it short.
Plan: `ROADMAP.md` (16a done; next Stage F handover, steps 18 to 24, with the dry run 17 on the live app). Backlog: `BACKLOG.md` (read only when asked).

## In progress
- PR #5 open from `feat/lean-login` (docs refresh, the Ellie name and icon, ROADMAP 16a); the owner merges after CI. Handover plan added to the roadmap as Stage F (steps 18 to 24), uncommitted.
- The clinic owner's test comes later (owner and clinic owner apart until about 2026-12-15).

## Next up (max 3)
- Merge PR #5 (owner) after CI.
- ROADMAP Stage F, handover: step 18 hosting spike first (API on a test Worker against a test Supabase database).
- Steps 19 to 23 (settings and domain, Supabase, deploy, backups, accounts), then step 17 on the live app, then the walkthrough (24).

## Blocked
- None.

## Done recently
- 2026-12-06: ROADMAP 16a lean login (owner checked in the browser): `user_credentials` and `businesses.is_demo` migration, PBKDF2 hash, HS256 session cookie, lock after 5 failures, `/auth/*`, cookie-only middleware, demo-only "Ver como", "Entrar" screen, "Configurações > Empresa", `scripts/manage_users.py`; Role Switcher and fake headers removed.
- 2026-12-06: named the app Ellie, with a placeholder elephant icon (`08d134f`); docs refreshed after PR #4, roadmap and backlog reviewed, Supabase Auth set aside for now (`e995c68`).
- 2026-12-06: cleanup sweep (`b887c06`, `cc71e71`, `216a06f`, `c7f769e`): dead code removed, shared route helpers and failure type, one source for entry types and date limits, quick entry form split (549 to 395 lines) with tested helpers; owner tested quick entry in the browser.
- 2026-12-06: CI-01 (`8112aae`): GitHub Actions on PRs to `main`, tests, builds, lint and the database tests on a Postgres 15 service (rehearsed locally: 117 pass on migrations only). DOC-02 (`e1484bb`): `ARCHITECTURE.md` rules only, detail moved to the specs, stale calendar and dashboard spec text fixed.
- 2026-12-06: COL-01 colour review: teal grey roles as CSS variables (variant C: deeper light surfaces, dark teal sidebar), tokens without `slate`, `design-system/contrast.test.ts`, tinted section panels on the dashboard; owner approved, user feedback later (COL-02 `<Section>` waits for it).
- 2026-12-06: owner approved the card screens in the browser; CARD-03 built: version checks on fee mode and simple-rate saves (table versions now move on rate-only edits), a fee warning on recurring template edits, which now keep installments, table and saved card, and card fees and saved cards in the demo seed; calendar stays at the full sale value.
- 2026-12-06: CARD-01 and CARD-02 built: two migrations (fee modes, tables, per-line stored fees, audit, `app.card_fee_mode_at`; saved cards), `/card-fees` and `/saved-cards` APIs, "Configurações > Cartões", "Vezes no cartão" and the table picker on sales, fee-change confirmation on owner edits, saved cards in the expense list, dashboard net of fees with a fees line; the app's installment plans renamed "Em várias datas".
- 2026-12-06: card payments planned with the owner: BACKLOG CARD-01 (sale fees in three modes, audited) and CARD-02 (saved cards for spending); FEE-01 superseded.
- 2026-12-06: slow loads investigated (`01bbd66`): list, review and series queries build only the groups they need (ledger 0.68s to 0.09s, "Em aberto" 1.4s to 0.08s, review queue 0.37s to 0.03s); the rest is the dev server (8 MB of JS per page, about 530 KB in a production build).
- 2026-12-06: POL-06 nitpick list for every screen (`f0582d7`, `73dd9d1`, `93af4e8`, `7cf3c4c`, `f888848`): page headers, quick entry (searchable categories, series grouped in the recent list), review buttons, calendar day strip and month view, ledger paging and phone layout, folded dashboard; sidebar item reported fixed by the owner.
- 2026-12-06: demo seed covers everything built: recurring series (every rule, an ended one, a hand-edited occurrence), installment plans (one staff plan pending), deleted and edited entries, per-item types, possible duplicates, deleted categories and groups; `demo-clear` removes series too.

## Repo state
- `main` at `051b1bd` (PR #4 merged). Working branch `feat/lean-login` pushed, PR #5: `e995c68`, `08d134f`, `7cbfa22`; the Stage F roadmap edit is uncommitted.
- Local database: the login migration was applied by hand and the dev logins added (`dono` / `dono-local`, `equipe` / `equipe-local`, fake); a fresh `make db-reset` gives the same.
- Root-owned files from the Docker `web` container in `frontend/.next` break `npm run build -w frontend` until `sudo rm -rf frontend/.next`.
- Latest log: `.agents/logs/2026-12-06-11.md`.

## Active risks
- With the lean login we own password safety: hashing, the lock after failed attempts and the session secret. Workers' CPU limit may not allow 100,000 PBKDF2 iterations per login (check at hosting; the hash format stores its count, so it can change per user).
- On Supabase, forced RLS (now also on `users`) may affect the seed and admin repairs if `postgres` does not bypass it (BACKLOG HND-01).
- Nothing loads `.env`; the code defaults apply (BACKLOG DEV-ENV). Production must load `SESSION_SECRET` and `WEB_ORIGINS`, or the API refuses to start or blocks the web app.
- An item the owner adds to a staff member's pending group is invisible to that staff member (BACKLOG GRP-01).
- Open-ended recurring entries are topped up only when the owner opens a screen; if the owner stays away for over a year, the months beyond the last top-up appear on the next visit.
- Unique category and group names rely on `app.normalize_name`, declared immutable over `unaccent`; if the `unaccent` rules ever change (an extension upgrade), those indexes need a `REINDEX`.
