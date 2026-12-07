# In development

Updated: 2026-12-06 (11). Work in flight only; loaded every session, keep it short.
Plan: `ROADMAP.md` (steps to MVP, with 16a lean login and 17 dry run left, then handover). Backlog: `BACKLOG.md` (read only when asked).

## In progress
- Docs update on `feat/lean-login` (2026-12-06): roadmap and backlog reviewed, ROADMAP step 16a (lean login) added, Supabase Auth set aside for now (DECISIONS 2026-12-06). Waiting for the owner's review.
- The clinic owner's test comes later (owner and clinic owner apart until about 2026-12-15); polish and the login before handover.

## Next up (max 3)
- ROADMAP 16a, lean login: needs the owner's go-ahead on the migration, `auth.ts` and the seed changes before code.
- HELP-01 (the owner picks the questions) and the rest of POL-06 (in-app help, COPY-01).
- Step 17 (MVP dry run), logging in for real.

## Blocked
- None.

## Done recently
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
- `main` at `051b1bd` (merge of PR #4, `feat/colours-ci`); `ac1a828` moved CI to Node 24 after the last wrap. Local feature branches deleted; working branch `feat/lean-login` (docs only so far, uncommitted).
- Root-owned files from the Docker `web` container in `frontend/.next` break `npm run build -w frontend` and `tsc` until `sudo rm -rf frontend/.next`.
- Latest log: `.agents/logs/2026-12-06-10.md`.

## Active risks
- Identity is header-based and spoofable until ROADMAP 16a; RLS guards against query bugs, not hostile clients. Nobody else uses the app before the lean login.
- With the lean login we own password safety: hashing, the lock after failed attempts and the session secret. Workers' CPU limit may cap the PBKDF2 iteration count (check at 16a).
- On Supabase, forced RLS (now also on `users`) may affect the seed and admin repairs if `postgres` does not bypass it (BACKLOG HND-01).
- Nothing loads `.env`; the code defaults apply (BACKLOG DEV-ENV).
- An item the owner adds to a staff member's pending group is invisible to that staff member (BACKLOG GRP-01).
- Open-ended recurring entries are topped up only when the owner opens a screen; if the owner stays away for over a year, the months beyond the last top-up appear on the next visit.
- Unique category and group names rely on `app.normalize_name`, declared immutable over `unaccent`; if the `unaccent` rules ever change (an extension upgrade), those indexes need a `REINDEX`.
