# Backlog

Read only when asked. Holds only what is **outside** `ROADMAP.md`: post-MVP items, ideas and found problems not yet placed in a step. Roadmap steps are not repeated here.
Format: ID | when | task | Code or Docs. `when` is `next` (pull into the roadmap soon), `later` or `if-business`. Reasons live in `DECISIONS.md`.
Rule: finished items are never deleted; move them to DONE at the bottom with the date.

## Open
- CAL-01 | later | Calendar day notes or tags; decide the future of `business_calendar_context` (after the calendar screen, ROADMAP step 12b) | Docs then code
- POL-01 | later | Global toasts and graceful API error fallbacks | Code
- POL-04 | later | Load test with large seeded data | Code
- DASH-01 | later | User-built dashboard numbers and saved layouts (presets first) | Code
- APR-01 | if-business | Per-business "auto-approve staff entries" setting. Dropped for now (2026-12-01): auto-approve means nobody reviews staff entries. If ever built, staff can never edit an entry after saving it | Code
- VIEW-01 | if-business | Viewer (accountant) role, read-only | Code
- ADM-01 | if-business | Platform admin console and endpoints across businesses | Code
- DEV-ENV | later | Make `.env` actually load (compose `env_file` or `--env-file`); today the code defaults apply and match `.env.example`. Ask first: `docker-compose.yml` | Code
- TEST-TS | later | Type-check test files (they are excluded from the `tsc` build), e.g. a `tsconfig.test.json` run by `npm test` | Code
- APR-02 | later | Owner-created entries start `approved` but leave `approved_by_user_id` and `approved_at` empty; decide whether to fill them. Ask first: approval lifecycle | Code
- HND-01 | next | Before handover: check whether Supabase's `postgres` role bypasses RLS; with RLS forced, the seed, migrations and admin repairs may need `BYPASSRLS` or a dedicated admin role | Docs then code
- DEV-02 | later | The API container's hot reload missed the step 6 changes (`docker compose restart api` needed); check `tsx watch` on the WSL bind mount, e.g. polling | Code
- IMP-01 | if-business | Automated spreadsheet or CSV import script, written from real samples | Code
- AUD-01 | later | Per-entry change history on the ledger ("Ver histórico": what changed, old and new values, who and when) from `ledger_entry_history`; low priority, an accountant's audit rather than an owner's need | Code
- AUD-02 | later | Owner restores a soft-deleted entry from the ledger's detail view (the optional part of ROADMAP step 11); lowest priority | Code
- FEE-01 | later | Automatic card fees: the owner sets a fee rate per payment method (and per installment count), a card payment adds a matching fee expense, and card money stays unpaid until its settlement date (ROADMAP step 12a). Today fees are a manual expense, as in the clinic's sheet. May need payment methods as a per-business table (DECISIONS "Ideas") | Docs then code
- RUN-01 | later | Runway (how long the money lasts at the current fixed costs): needs the business's real starting balance as a setting, since the sum of past entries is not the cash in the bank; dropped from step 15 | Code
- HRS-01 | later | Average revenue per hour, as the clinic's sheet computes it (fixed hours per weekday and Saturday): needs opening hours per business as a setting | Code
- GRP-01 | later | An item the owner adds to a staff member's pending group is invisible to that staff member (staff read rows by creator), so their recent list shows part of the group until review. Options: owner-added rows keep the group creator, or staff read by group | Docs then code
- ICON-01 | later | Replace the placeholder sidebar icons (`design-system/NavIcon.tsx`) with chosen ones | Code
- POL-05 | later | Check the compact Entrada/Saída toggle (36px tall) for finger size on phones | Code
- COPY-01 | later | Plain-language pass over all UI copy (quality of life, not MVP): list labels that sound formal or technical (e.g. "Livro-caixa", "Aguardando / Aprovado / Recusado") and propose everyday words; the owner picks before anything changes | Docs then code
- POL-06 | next | Full UI/UX polish pass before handover (owner request 2026-12-05): the owner brings a list of nitpicks on how every screen looks and feels; work through it screen by screen, owner picks the order. Absorbs POL-05 and ICON-01 if the owner wants | Docs then code
- SCH-01 | later | Installments and split payment methods working together (owner request 2026-12-05): e.g. a sale paid part by Pix today and the rest in card installments, or an entry with several items paid in parts. Today an installment plan needs one item and one payment method, and the payment lines of an entry share one date. Decide how items and payment lines spread across installments (proportional cents) or whether each payment line gets its own installments and dates | Docs then code
- NOTE-01 | later | Notes on entries written by users: staff leave a note for the owner, the owner leaves one for later, and so on. Decide who sees which note and whether notes keep history | Docs then code

## DONE
- 2026-12-05 DEV-04: the `pg` pool and each request connection log a dropped connection instead of crashing the API; a broken request connection is discarded (`connection.db.test.ts`)
- 2026-12-05 DEV-03: `make db-reset` cleared the old live-check entries; `make demo-seed` / `make demo-clear` now add and remove fake dev data tagged `source = 'demo'`.
- 2026-12-03 PAY-02 closed without code: the owner records payments, even when staff paid; staff can still switch their own pending entries to paid in the edit form (owner decision).
- 2026-12-02 DUP-01, LED-FUT and LED-REC moved into the roadmap as step 10a (duplicate warning), step 12a (future and unpaid entries) and after-MVP item 2 (recurring entries).
- 2026-12-02 LINT-01: lint is clean after the hooks moved onto `useApiQuery` (step 7); `useStagingQueue` deleted in step 10.
- 2026-12-01 DOC: full code audit; `ROADMAP.md` written and approved; roadmap items moved out of the backlog (BE, FE, SCR, SEC, DEV, PH2, POL-02, POL-03 and DOC-03 are now roadmap steps or post-MVP sections).
- 2026-12-01 DOC-01: reviewed rules 02-04, removed duplication with ARCHITECTURE.md, moved them to `.docs/spec_frontend.md`, `spec_backend.md` and `schema.dbml`.
- 2026-12-01 DOC-02: superseded by the five-screen product direction in `product_scope.md`.
- Milestone 0, foundation (before 2026-08-26, exact dates in `.agents/logs/`): documented scope, architecture, UI rules and schema; initialized the database and initial schema migration; scaffolded the Hono API and the `core/` domain layer; wrote `metrics.ts` and `productive_average.ts`; scaffolded Next.js with Tailwind and design tokens; built `Button`, `Card` and `Sidebar`.
- 2026-12-01 DOC: moved `.logs/` to `.agents/logs/` (files renamed to `YYYY-MM-DD.md`), adopted the `_starter` doc structure; deleted `00-workflow.md` and `milestones.md`.
- 2026-12-01 DOC: deleted `.agents/rules/01-architecture.md` (duplicated ARCHITECTURE.md, stale directory map); README commands aligned to `make`.
