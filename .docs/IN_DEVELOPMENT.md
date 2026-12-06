# In development

Updated: 2026-12-06 (7). Work in flight only; loaded every session, keep it short.
Plan: `ROADMAP.md` (17 steps to MVP plus 10a, 10b, 12a and 12b, then handover). Backlog: `BACKLOG.md` (read only when asked).

## In progress
- Steps 5 to 16 (with 10a, 10b, 12a and 12b), recurring and installment entries (after-MVP item 2), category management (after-MVP item 3), the fuller demo seed, the POL-06 screen-by-screen polish and card fees and saved cards (CARD-01 to CARD-03) are on `feat/stage-a`; the MVP ships as one PR, being opened now (owner, 2026-12-06).
- The clinic owner's test comes much later (owner and clinic owner apart for about 10 more days from 2026-12-05); until then, polish before handover.

## Next up (max 3)
- Push `feat/stage-a` and open the MVP pull request to `main`; the owner merges.
- BACKLOG COL-01: colour review (contrast, one teal grey family, CSS variables), then retry section panels. Still open in POL-06: plain-language copy (COPY-01) and in-app help, owner picks from the draft list.
- BACKLOG HELP-01 (questions TBD, the owner picks), then step 17 (MVP dry run) before handover.

## Blocked
- None.

## Done recently
- 2026-12-06: owner approved the card screens in the browser; CARD-03 built: version checks on fee mode and simple-rate saves (table versions now move on rate-only edits), a fee warning on recurring template edits, which now keep installments, table and saved card, and card fees and saved cards in the demo seed; calendar stays at the full sale value.
- 2026-12-06: CARD-01 and CARD-02 built: two migrations (fee modes, tables, per-line stored fees, audit, `app.card_fee_mode_at`; saved cards), `/card-fees` and `/saved-cards` APIs, "Configurações > Cartões", "Vezes no cartão" and the table picker on sales, fee-change confirmation on owner edits, saved cards in the expense list, dashboard net of fees with a fees line; the app's installment plans renamed "Em várias datas".
- 2026-12-06: card payments planned with the owner: BACKLOG CARD-01 (sale fees in three modes, audited) and CARD-02 (saved cards for spending); FEE-01 superseded.
- 2026-12-06: slow loads investigated (`01bbd66`): list, review and series queries build only the groups they need (ledger 0.68s to 0.09s, "Em aberto" 1.4s to 0.08s, review queue 0.37s to 0.03s); the rest is the dev server (8 MB of JS per page, about 530 KB in a production build).
- 2026-12-06: POL-06 nitpick list for every screen (`f0582d7`, `73dd9d1`, `93af4e8`, `7cf3c4c`, `f888848`): page headers, quick entry (searchable categories, series grouped in the recent list), review buttons, calendar day strip and month view, ledger paging and phone layout, folded dashboard; sidebar item reported fixed by the owner.
- 2026-12-06: demo seed covers everything built: recurring series (every rule, an ended one, a hand-edited occurrence), installment plans (one staff plan pending), deleted and edited entries, per-item types, possible duplicates, deleted categories and groups; `demo-clear` removes series too.
- 2026-12-05: category management (`277771a`, `ffddcc8`), pulled forward before step 17: `category_groups` migration (one kind per group, unique names, `macro_group` dropped), owner-only category and group API with delete-in-use refusal and restore, both seeds updated, the "Configurações" screen with collapsible group boxes and an "Excluídas" list.
- 2026-12-05: recurring and installment entries (`23cd542`, `c18435e`): `entry_series` migration, `/series` routes, 12-month top-up, staff plans reviewed as one; "Recorrente ou parcelado?" on quick entry, the ledger's "Recorrentes e parcelados" view, a review plan card; every date field now reads dd/mm/aaaa (`DateInput`); "Dividir forma de pagamento".

## Repo state
- `main` at `adf8a87`. Working branch `feat/stage-a` (latest: the CARD-03 commit of session 2026-12-06 (7); origin at `0123f0c` before this push).
- `npm run build -w frontend` passed this session after `sudo rm -rf frontend/.next` (root-owned files from the Docker `web` container come back whenever that container runs).
- Local database: the owner's test fee setup was deleted and the demo data reseeded with card fees (on since 2026-08-08) and two saved cards. Dev servers were stopped by the owner.
- Latest log: `.agents/logs/2026-12-06-7.md`.
- `spec_frontend.md` still describes the old calendar side calendar and the unfolded dashboard (code is the truth).

## Active risks
- Light theme text and surfaces fail contrast (muted text 1.76:1); readability on phones in bright light is poor until COL-01.
- Identity is header-based and spoofable until Phase 2; RLS guards against query bugs, not hostile clients. No other business may use the app before real auth.
- On Supabase, forced RLS (now also on `users`) may affect the seed and admin repairs if `postgres` does not bypass it (BACKLOG HND-01).
- Nothing loads `.env`; the code defaults apply (BACKLOG DEV-ENV).
- An item the owner adds to a staff member's pending group is invisible to that staff member (BACKLOG GRP-01).
- Open-ended recurring entries are topped up only when the owner opens a screen; if the owner stays away for over a year, the months beyond the last top-up appear on the next visit.
- Unique category and group names rely on `app.normalize_name`, declared immutable over `unaccent`; if the `unaccent` rules ever change (an extension upgrade), those indexes need a `REINDEX`.
