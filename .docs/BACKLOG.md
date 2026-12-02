# Backlog

Read only when asked. Holds only what is **outside** `ROADMAP.md`: post-MVP items, ideas and found problems not yet placed in a step. Roadmap steps are not repeated here.
Format: ID | when | task | Code or Docs. `when` is `next` (pull into the roadmap soon), `later` or `if-business`. Reasons live in `DECISIONS.md`.
Rule: finished items are never deleted; move them to DONE at the bottom with the date.

## Open
- LED-FUT | next | Future-dated and unpaid entries, both revenue and spending: a "not paid yet" option and a separate payment date in quick entry (today every entry is paid on its entry date), an upcoming list (bills due, money expected), and a one-tap "mark as paid". Owner flagged it as an enormous time saver for bills (2026-12-02). Needs: how unpaid is stored (`payment_date` null vs a status), whether metrics count only paid rows | Code
- LED-REC | next | Recurring entries, both revenue and spending (rent, salaries, subscriptions, monthly plans): define once (amount, category, day of month, start and optional end) and get the expected future entries as unpaid (builds on LED-FUT). Owner flagged it as an enormous time saver (2026-12-02); feeds upcoming bills and runway. Decide generate-ahead vs generate-on-read, and how editing a template affects already-generated entries | Code
- CAL-01 | later | Calendar day notes or tags; decide the future of `business_calendar_context` (with the calendar screen) | Docs then code
- POL-01 | later | Global toasts and graceful API error fallbacks | Code
- POL-04 | later | Load test with large seeded data | Code
- DASH-01 | later | User-built dashboard numbers and saved layouts (presets first) | Code
- APR-01 | if-business | Per-business "auto-approve staff entries" setting. Dropped for now (2026-12-01): auto-approve means nobody reviews staff entries. If ever built, staff can never edit an entry after saving it | Code
- VIEW-01 | if-business | Viewer (accountant) role, read-only | Code
- ADM-01 | if-business | Platform admin console and endpoints across businesses | Code
- DEV-ENV | later | Make `.env` actually load (compose `env_file` or `--env-file`); today the code defaults apply and match `.env.example`. Ask first: `docker-compose.yml` | Code
- TEST-TS | later | Type-check test files (they are excluded from the `tsc` build), e.g. a `tsconfig.test.json` run by `npm test` | Code
- APR-02 | later | Owner-created entries start `approved` but leave `approved_by_user_id` and `approved_at` empty; decide whether to fill them. Ask first: approval lifecycle | Code
- LINT-01 | later | Two `react-hooks/exhaustive-deps` warnings in `useFinancialMetrics` and `useStagingQueue`; fix when the hooks are rewired in step 7 | Code
- HND-01 | next | Before handover: check whether Supabase's `postgres` role bypasses RLS; with RLS forced, the seed, migrations and admin repairs may need `BYPASSRLS` or a dedicated admin role | Docs then code
- DEV-02 | later | The API container's hot reload missed the step 6 changes (`docker compose restart api` needed); check `tsx watch` on the WSL bind mount, e.g. polling | Code
- IMP-01 | if-business | Automated spreadsheet or CSV import script, written from real samples | Code

## DONE
- 2026-12-01 DOC: full code audit; `ROADMAP.md` written and approved; roadmap items moved out of the backlog (BE, FE, SCR, SEC, DEV, PH2, POL-02, POL-03 and DOC-03 are now roadmap steps or post-MVP sections).
- 2026-12-01 DOC-01: reviewed rules 02-04, removed duplication with ARCHITECTURE.md, moved them to `.docs/spec_frontend.md`, `spec_backend.md` and `schema.dbml`.
- 2026-12-01 DOC-02: superseded by the five-screen product direction in `product_scope.md`.
- Milestone 0, foundation (before 2026-08-26, exact dates in `.agents/logs/`): documented scope, architecture, UI rules and schema; initialized the database and initial schema migration; scaffolded the Hono API and the `core/` domain layer; wrote `metrics.ts` and `productive_average.ts`; scaffolded Next.js with Tailwind and design tokens; built `Button`, `Card` and `Sidebar`.
- 2026-12-01 DOC: moved `.logs/` to `.agents/logs/` (files renamed to `YYYY-MM-DD.md`), adopted the `_starter` doc structure; deleted `00-workflow.md` and `milestones.md`.
- 2026-12-01 DOC: deleted `.agents/rules/01-architecture.md` (duplicated ARCHITECTURE.md, stale directory map); README commands aligned to `make`.
