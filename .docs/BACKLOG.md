# Backlog

Read only when asked. Score: 1 Critical, 2 Urgent, 3 Important, 4 Later.
Items scored 1–2 appear twice: in the board and in their group.
Rule: finished items are never deleted; move them to DONE at the bottom with the date.
Format: ID | score | task | Code or Docs. Reasons live in `DECISIONS.md`.

Migrated from the old `.docs/milestones.md` (deleted) on 2026-12-01. Scores are `TBD` until the owner sets them. Status notes come from reading the code, not from the old checkboxes; confirm before trusting them.

## Board (scores 1–2)
- None scored yet.

## BE — Backend wiring (old Milestone 1)
- BE-01 | TBD | Auth middleware: parse `x-business-id` / `x-user-id`, inject role from `memberships` | Code. Looks built (`middleware/auth.ts`); confirm and close.
- BE-02 | TBD | Zod validation on all incoming requests | Code. `middleware/validate.ts` exists but no route uses it.
- BE-03 | TBD | Category engine: full CRUD for `financial_categories` | Code. Only `GET /categories` exists.
- BE-04 | TBD | Ledger engine: queries and CRUD for `ledger_entries`, staff entries default `pending` | Code. `GET` (pending queue only), `POST` and `PATCH /:id/review` exist; no paginated list, edit or delete.
- BE-05 | TBD | Metrics integration: wire core functions to real data for `/metrics` | Code. `routes/metrics.ts` exists; confirm it covers all four metrics.
- BE-06 | TBD | Role check on analytics, calendar and ledger endpoints (staff gets 403, quick entry only) | Code. Rule exists in `spec_backend.md`; no check found in `metrics.ts`.
- BE-08 | TBD | Scope every query by the caller's `business_id` (ledger, calendar, pending queue, review) | Code. Found in the 2026-12-01 docs review; only `fetchCategories` is scoped today.
- BE-09 | TBD | Replace the separate `/metrics` formulas with one generic metric function (measure, flow, period, category filter) and preset list; drop Sunday and closed-day logic | Code. See `product_scope.md` Dashboard model.
- BE-11 | TBD | Fixed-expense flag on `financial_categories` (replaces `'Despesas Fixas'` string) | Code. Needs a migration; ask first.
- BE-07 | TBD | Move `ledgers.ts` errors to the standard error contract | Code.
- BE-10 | TBD | Wire Vitest for `backend/src/core/` and replace `run_tests.ts` | Code.

## FE — Frontend infrastructure (old Milestone 2)
- FE-01 | TBD | Theme flash prevention (blocking `<head>` script) | Code. Built per the 2026-07-10 log; confirm and close.
- FE-02 | TBD | Final global layout and sticky Sidebar across all routes | Code.
- FE-03 | TBD | Role masking utilities (staff reach only quick entry) | Code.
- FE-04 | TBD | Dev-only Role Switcher (`admin`, `owner`, `staff`) | Code. Not found in `Sidebar.tsx`.
- FE-05 | TBD | API client hooks (`useLedgers`, `useMetrics`, ...) | Code. `useCategories`, `useFinancialMetrics`, `useStagingQueue` exist; `useLedgers` does not.

## SCR — Screens (replaces old Milestones 3 to 5; see `product_scope.md`)
- SCR-01 | TBD | Quick entry screen (staff and owner): today default, category picker, validation, confirmation, easy edit of just-entered rows | Code
- SCR-02 | TBD | Calendar screen: entries per day, switch day, week, month and year | Code. Old heatmap idea (CAT-02, CAT-03) can be a view of it.
- SCR-03 | TBD | Dashboard with preset numbers (revenue YTD, month, week, quarter, last year; expenses of a given month; averages per day; upcoming unpaid; fixed burn and runway) and period selection | Code. Depends on BE-09.
- SCR-04 | TBD | Ledger screen: all entries in notebook style, search and filter | Code. Needs paginated `GET /ledgers` (BE-04).
- SCR-05 | TBD | Review screen: pending staff entries with approve, edit and reject; red `(!)` in navigation while pending | Code. `useStagingQueue` exists; `mockpages/revisao` is a mock.
- SCR-06 | TBD | Category management (create and edit; fixed flag) | Code. Depends on BE-03, BE-11.
- LED-REC | TBD | Recurring expenses: define a recurring bill once and generate the future expected entries (unpaid, future-dated). Owner idea, strong time saver; also feeds upcoming unpaid and runway | Code. Needs a design decision on generate-ahead vs generate-on-read.
- CAL-01 | TBD | Calendar day notes or tags; decide the future of `business_calendar_context` | Docs then code. Open question.

## PH2 — Phase 2, handover-ready
- PH2-01 | TBD | Real authentication replacing header identity | Code. Ask before touching `middleware/auth.ts`.
- PH2-02 | TBD | Strict tenant isolation (see BE-08) and backups | Code
- PH2-03 | TBD | Hosting on a free tier that can scale; check free-tier inactivity pausing | Docs then code
- PH2-04 | TBD | Manual import of the clinic's spreadsheet history (script only if it becomes a business) | Code. Owner will share sample files in a later session.

## POL — Polish and launch readiness (old Milestone 6)
- POL-01 | TBD | Global toasts and graceful API error fallbacks | Code
- POL-02 | TBD | Responsive refinements (laptops, tablets, mobile browsers) | Code
- POL-03 | TBD | Full end-to-end dry run: staff entry plus owner approval | Code
- POL-04 | TBD | Load test with large seeded data | Code

## DOC — Documentation
- DOC-03 | TBD | Align `product_scope.md` with the specs: four vs three dashboard cards, mark Automated Recurring Billing as not built, reconcile the dashboard card count (`product_scope.md` says four, `spec_frontend.md` says three) | Docs

## DONE
- 2026-12-01 DOC-01: reviewed rules 02-04, removed duplication with ARCHITECTURE.md, moved them to `.docs/spec_frontend.md`, `spec_backend.md` and `schema.dbml`.
- 2026-12-01 DOC-02: superseded by the five-screen product direction in `product_scope.md`.
- Milestone 0, foundation (before 2026-08-26, exact dates in `.agents/logs/`): documented scope, architecture, UI rules and schema; initialized the database and initial schema migration; scaffolded the Hono API and the `core/` domain layer; wrote `metrics.ts` and `productive_average.ts`; scaffolded Next.js with Tailwind and design tokens; built `Button`, `Card` and `Sidebar`.
- 2026-12-01 DOC: moved `.logs/` to `.agents/logs/` (files renamed to `YYYY-MM-DD.md`), adopted the `_starter` doc structure; deleted `00-workflow.md` and `milestones.md`.
- 2026-12-01 DOC: deleted `.agents/rules/01-architecture.md` (duplicated ARCHITECTURE.md, stale directory map); README commands aligned to `make`.
