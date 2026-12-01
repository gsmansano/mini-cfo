# Architecture

Stable, project-wide. One line per rule. `[built]` = in the code today; `[target]` = decided, not built yet.
Reasons and history: `DECISIONS.md` (read on demand). Code is the source of truth; flag any disagreement.
Detail kept elsewhere: `.docs/product_scope.md` (scope), `.agents/rules/02-frontend.md` (UI spec), `.agents/rules/03-backend.md` (formulas, RBAC), `.agents/rules/04-database.md` (DBML schema).

## Product
- Cash-flow control for micro-business owners: daily average, productive average, fixed burn rate, runway, and a staff-entry approval layer. [built: core functions and API; UI partial]
- Single unified cash pool. No multi-wallet, bank sync, file attachments, CSV/PDF ingestion, inventory, real auth or native mobile (full list in `product_scope.md`). [built]
- Domain-agnostic: no vertical jargon in schema, core or generic API. [built]

## Topology and hosting
- One git repo, npm workspaces: `backend/`, `frontend/`. Also `supabase/` (migrations), `scripts/` (Python seed). [built]
- Local only: Docker Compose `dev` profile runs `db`, `api` (port 8000), `web` and `pgadmin`. No hosting or CI yet. [built]
- Local PostgreSQL mirrors Supabase; Supabase CLI migrations live in `supabase/migrations/`. [built]

## Backend
- Hono API; layers are `core/` (pure) → `routes/` (HTTP shell) → `db/` (data access); dependencies flow inward only. [built]
- `backend/src/core/` imports nothing from `routes/`, `db/` or `hono`, does no I/O, takes plain data and returns plain data, so it can move to a future mobile app. [built]
- Finance formulas live in `core/finance/` (`metrics.ts`, `productive_average.ts`, `permissions.ts`); formulas are in `03-backend.md`. [built]
- Metrics count only rows with `approval_status = 'approved'` and `deleted_at IS NULL`. [built]
- Staff-created entries start `pending`; only owners review via `PATCH /ledgers/:id/review`, which records `approved_by_user_id`. [built]
- Staff cannot read analytics endpoints (`403`). [target: `metrics.ts` has no role check today; `GET /ledgers` and the review route do]
- Every transaction carries `business_id` and an auditing `user_id`. [built]
- Request validation uses Zod (`middleware/validate.ts`). [built: coverage of every route is unconfirmed]
- Errors use one JSON contract: `{ "error": { "code", "message", "details" } }` (`utils/errors.ts`). [built in `auth.ts`; `routes/ledgers.ts` still returns a bare `{ error: 'Forbidden' }`]
- `GET /ledgers` uses strict offset/limit pagination. [target: today it returns the pending queue with no pagination]
- Category CRUD beyond `GET /categories` and full ledger edit/delete routes are not built. [target]
- Core unit tests with Vitest on `backend/src/core/`. [target: today only the ad hoc `core/run_tests.ts` exists]

## Frontend
- Next.js 14 App Router, TypeScript, Tailwind (`darkMode: 'class'`). [built]
- Styles go only through `TOKENS` (`design-system/tokens.ts`) and the `<Card>` / `<Button>` primitives; no raw Tailwind strings in page layouts. [built]
- Theme is resolved by a blocking `<head>` script before hydration (no flash); choice is saved in `localStorage`. [built]
- Data comes through hooks in `src/hooks/` (`useCategories`, `useFinancialMetrics`, `useStagingQueue`). [built]
- Sidebar navigation: Visão Geral, Lançamentos, Categorias, Calendário, Configurações. Staff never sees or reaches Visão Geral. [target: pages still under `app/mockpages/`]
- Dev-only Role Switcher injects mock roles (`admin`, `owner`, `staff`) into state and API headers. [target: confirm in code]
- Layout is fluid and works on mobile browsers. [target]
- UI copy is PT-BR; code is English. [built]

## Data
- PostgreSQL with soft deletes (`deleted_at`) and full auditing columns on ledger, category and calendar tables. [built]
- Tables: `businesses`, `users`, `memberships` (role: owner, staff, viewer), `ledger_entries`, `financial_categories`, `business_calendar_context`. Schema in `04-database.md`. [built]
- Categories have their own staging (`approval_status`) lifecycle (`20260713000000_category_staging.sql`). [built]
- Multi-tenant by `business_id` on every table. [built]
- Seed: `scripts/seed_historical_data.py` loads mock history; real spreadsheets are gitignored. [built]

## Security and privacy
- No real auth. Identity comes from `x-business-id` and `x-user-id` headers, and `.env` holds fixed fake UUIDs; middleware resolves the role from `memberships`. [built]
- Real authentication is outside the current scope; revisit before any real deployment. [target]
- `.env`, `*.csv`, `*.xlsx` and `*.jsonl` are gitignored. [built]
