# In development

Updated: 2026-12-06. Work in flight only; loaded every session, keep it short.
Plan: `ROADMAP.md` (17 steps to MVP plus 10a, 10b, 12a and 12b, then handover). Backlog: `BACKLOG.md` (read only when asked).

## In progress
- Steps 5 to 16 (with 10a, 10b, 12a and 12b), recurring and installment entries (after-MVP item 2), category management (after-MVP item 3), the first UI polish run and the fuller demo seed are on `feat/stage-a`; the MVP ships as one PR when ready (owner decision 2026-12-03).
- The clinic owner's test comes much later (owner and clinic owner apart for about 10 more days from 2026-12-05); until then, polish before handover.

## Next up (max 3)
- BACKLOG POL-06: full UI/UX polish pass before the dry run, now with plain-language copy (COPY-01) and in-app help; a draft help list per screen is in POL-06 for the owner to pick from; the owner has a nitpick list ready for a fresh session.
- Step 17 (MVP dry run), the last roadmap step before handover (after-MVP item 1, with BACKLOG HND-01).
- BACKLOG HELP-01: a "Como funciona" help page in the sidebar, with or right after POL-06; questions: TBD (the owner picks).

## Blocked
- None.

## Done recently
- 2026-12-06: help approach recalled for the owner; the owner chose a help page, added as BACKLOG HELP-01.
- 2026-12-06: demo seed covers everything built: recurring series (every rule, an ended one, a hand-edited occurrence), installment plans (one staff plan pending), deleted and edited entries, per-item types, possible duplicates, deleted categories and groups; `demo-clear` removes series too.
- 2026-12-05: category management (`277771a`, `ffddcc8`), pulled forward before step 17: `category_groups` migration (one kind per group, unique names, `macro_group` dropped), owner-only category and group API with delete-in-use refusal and restore, both seeds updated, the "Configurações" screen with collapsible group boxes and an "Excluídas" list.
- 2026-12-05: recurring and installment entries (`23cd542`, `c18435e`): `entry_series` migration, `/series` routes, 12-month top-up, staff plans reviewed as one; "Recorrente ou parcelado?" on quick entry, the ledger's "Recorrentes e parcelados" view, a review plan card; every date field now reads dd/mm/aaaa (`DateInput`); "Dividir forma de pagamento".
- 2026-12-05: BACKLOG DEV-04 (`fd5f46b`), the API survives a dropped database connection.
- 2026-12-05: step 16, dashboard screen (`8c14551`): period picker, headline, open and overdue cards, averages and fixed costs, SVG column chart with table view, best and worst month, breakdown lists; ledger opens "Em aberto" from `?view=open`; owner approved in the browser.

## Repo state
- `main` at `adf8a87`. Working branch `feat/stage-a` (latest code `c538a81`, pushed 2026-12-06; this wrap commit not pushed).
- `npm run build -w frontend` needs `sudo rm -rf frontend/.next` first (root-owned files from the Docker `web` container); not run this session.
- Local database was reset on 2026-12-06 (all migrations, historical seed) and holds the new demo data; both seeds ran for real.
- Latest log: `.agents/logs/2026-12-06-2.md`.

## Active risks
- Identity is header-based and spoofable until Phase 2; RLS guards against query bugs, not hostile clients. No other business may use the app before real auth.
- On Supabase, forced RLS (now also on `users`) may affect the seed and admin repairs if `postgres` does not bypass it (BACKLOG HND-01).
- Nothing loads `.env`; the code defaults apply (BACKLOG DEV-ENV).
- An item the owner adds to a staff member's pending group is invisible to that staff member (BACKLOG GRP-01).
- Open-ended recurring entries are topped up only when the owner opens a screen; if the owner stays away for over a year, the months beyond the last top-up appear on the next visit.
- Unique category and group names rely on `app.normalize_name`, declared immutable over `unaccent`; if the `unaccent` rules ever change (an extension upgrade), those indexes need a `REINDEX`.
