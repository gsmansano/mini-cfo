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
- BE-06 | TBD | Role check on `/metrics` (staff gets 403) | Code. Rule exists in `spec_backend.md`; no check found in `metrics.ts`.
- BE-08 | TBD | Scope every query by the caller's `business_id` (ledger, calendar, pending queue, review) | Code. Found in the 2026-12-01 docs review; only `fetchCategories` is scoped today.
- BE-09 | TBD | Fix `/metrics` to match `spec_backend.md`: fixed burn only for `Despesas Fixas`, daily average formula, runway with `payment_date IS NULL`, add Contas da Semana | Code
- BE-07 | TBD | Move `ledgers.ts` errors to the standard error contract | Code.
- BE-08 | TBD | Wire Vitest for `backend/src/core/` and replace `run_tests.ts` | Code.

## FE — Frontend infrastructure (old Milestone 2)
- FE-01 | TBD | Theme flash prevention (blocking `<head>` script) | Code. Built per the 2026-07-10 log; confirm and close.
- FE-02 | TBD | Final global layout and sticky Sidebar across all routes | Code.
- FE-03 | TBD | Role masking utilities (hide Visão Geral for staff) | Code.
- FE-04 | TBD | Dev-only Role Switcher (`admin`, `owner`, `staff`) | Code. Not found in `Sidebar.tsx`.
- FE-05 | TBD | API client hooks (`useLedgers`, `useMetrics`, ...) | Code. `useCategories`, `useFinancialMetrics`, `useStagingQueue` exist; `useLedgers` does not.

## DASH — Dashboard, Visão Geral (old Milestone 3)
- DASH-01 | TBD | Executive cards: Caixa Disponível, Média Diária, Média Produtiva, Contas Próximas | Code
- DASH-02 | TBD | Runway chart (Recharts or similar) | Code
- DASH-03 | TBD | Global date-scope filter ("Este Mês", ...) wired to refetch | Code
- DASH-04 | TBD | Hard block for staff on this page | Code

## LED — Ledger stream, Lançamentos (old Milestone 4)
- LED-01 | TBD | Chronological feed with semantic colors (green inflow, red outflow, gray unpaid) | Code
- LED-02 | TBD | Permanent right-hand quick input form | Code
- LED-03 | TBD | Owner review stream for pending staff entries | Code. `useStagingQueue` exists; `mockpages/revisao` is a mock.
- LED-04 | TBD | One-click Approve, Edit, Reject actions wired to the backend | Code

## CAT — Categories and calendar (old Milestone 5)
- CAT-01 | TBD | Categories split view (inflow tree / outflow tree by macro group) | Code
- CAT-02 | TBD | Calendar heatmap (revenue vs. cost gradient) | Code
- CAT-03 | TBD | Heatmap day details slide-out sheet | Code

## POL — Polish and launch readiness (old Milestone 6)
- POL-01 | TBD | Global toasts and graceful API error fallbacks | Code
- POL-02 | TBD | Responsive refinements (laptops, tablets, mobile browsers) | Code
- POL-03 | TBD | Full end-to-end dry run: staff entry plus owner approval | Code
- POL-04 | TBD | Load test with large seeded data | Code

## DOC — Documentation
- DOC-03 | TBD | Align `product_scope.md` with the specs: four vs three dashboard cards, mark Automated Recurring Billing as not built, reconcile the dashboard card count (`product_scope.md` says four, `spec_frontend.md` says three) | Docs

## DONE
- 2026-12-01 DOC-01: reviewed rules 02-04, removed duplication with ARCHITECTURE.md, moved them to `.docs/spec_frontend.md`, `spec_backend.md` and `schema.dbml`.
- 2026-12-01 DOC-02: nav target is the five-item sidebar; the four-item list was removed from the UI spec.
- Milestone 0, foundation (before 2026-08-26, exact dates in `.agents/logs/`): documented scope, architecture, UI rules and schema; initialized the database and initial schema migration; scaffolded the Hono API and the `core/` domain layer; wrote `metrics.ts` and `productive_average.ts`; scaffolded Next.js with Tailwind and design tokens; built `Button`, `Card` and `Sidebar`.
- 2026-12-01 DOC: moved `.logs/` to `.agents/logs/` (files renamed to `YYYY-MM-DD.md`), adopted the `_starter` doc structure; deleted `00-workflow.md` and `milestones.md`.
- 2026-12-01 DOC: deleted `.agents/rules/01-architecture.md` (duplicated ARCHITECTURE.md, stale directory map); README commands aligned to `make`.
