# Architecture

Stable, project-wide. One line per rule. `[built]` = in the code today; `[target]` = decided, not built yet.
Reasons and history: `DECISIONS.md` (read on demand). Code is the source of truth; flag any disagreement.
Detail kept elsewhere: `.docs/product_scope.md` (scope), `.docs/spec_frontend.md` (UI spec), `.docs/spec_backend.md` (formulas, RBAC), `.docs/schema.dbml` (DBML schema).

## Product
- An automated ledger notebook for very small businesses: fast, hard-to-break entry; five screens (quick entry, calendar, dashboard, ledger, review); a staff-entry approval layer. Roles: staff, owner, admin. Goals in order: portfolio, the owner's mother's clinic, maybe a business. [built: core functions and API; UI mostly mock]
- Entry quality is a core requirement: category picker, validated amounts and dates, quick-add defaults, no row limits (`product_scope.md`). [target]
- Two phases: Phase 1 core MVP on fake identity; Phase 2 handover-ready (real auth, tenant isolation, backups, hosting, manual history import). [target]
- Single unified cash pool. No multi-wallet, bank sync, file attachments, automated import, inventory, viewer role or native mobile (full list in `product_scope.md`). Real auth is Phase 2. [built]
- Domain-agnostic: no vertical jargon in schema, core or generic API. [built]

## Topology and hosting
- One git repo, npm workspaces: `backend/`, `frontend/`. Also `supabase/` (migrations), `scripts/` (Python seed). [built]
- Local only: Docker Compose `dev` profile runs `db`, `api` (port 8000), `web` and `pgadmin`. No hosting or CI yet. [built]
- Local PostgreSQL mirrors Supabase; Supabase CLI migrations live in `supabase/migrations/`. [built]

## Backend
- Hono API; layers are `core/` (pure) → `routes/` (HTTP shell) → `db/` (data access); dependencies flow inward only. [built]
- `backend/src/core/` imports nothing from `routes/`, `db/` or `hono`, does no I/O, takes plain data and returns plain data, so it can move to a future mobile app. [built]
- Finance logic lives in `core/finance/` (`metrics.ts`, `productive_average.ts`, `permissions.ts`); details in `spec_backend.md`. [built: separate formulas that differ from the spec]
- Dashboard numbers are settings (measure, flow, period, optional category filter) evaluated by one generic `core/` function; presets first, user-built later. [target: replaces the separate formulas and `productive_average.ts`]
- Categories carry a fixed-expense flag instead of the hardcoded `'Despesas Fixas'` group name. [target: needs a migration]
- Entries may be future-dated and unpaid; recurring expenses generate them (BACKLOG LED-REC). [target]
- Metrics count only rows with `approval_status = 'approved'` and `deleted_at IS NULL`. [built]
- Staff-created entries start `pending`; owner and admin entries start `approved`. Only owner and admin review via `PATCH /ledgers/:id/review`, which records `approved_by_user_id`. [built]
- Staff reach only quick entry: they cannot read analytics, calendar or ledger endpoints (`403`). [target: `metrics.ts` has no role check today; `GET /ledgers` and the review route do]
- Every transaction carries `business_id` and an auditing `user_id`. [built]
- Queries filter by the caller's `business_id`. [target: only `fetchCategories` does; ledger, calendar and review queries are unscoped]
- Request validation uses Zod (`middleware/validate.ts`). [target: the middleware exists but no route uses it]
- Errors use one JSON contract: `{ "error": { "code", "message", "details" } }` (`utils/errors.ts`). [built in `auth.ts`; `routes/ledgers.ts` still returns a bare `{ error: 'Forbidden' }`]
- `GET /ledgers` uses strict offset/limit pagination. [target: today it returns the pending queue with no pagination]
- Category CRUD beyond `GET /categories` and full ledger edit/delete routes are not built; category staging and soft delete exist in the schema only, and `fetchCategories` does not filter `deleted_at`. [target]
- Core unit tests with Vitest on `backend/src/core/`. [target: today only the ad hoc `core/run_tests.ts` exists]

## Frontend
- Next.js 14 App Router, TypeScript, Tailwind (`darkMode: 'class'`). [built]
- Styles go only through `TOKENS` (`design-system/tokens.ts`) and the `<Card>` / `<Button>` primitives; no raw Tailwind strings in page layouts. [built]
- Theme is resolved by a blocking `<head>` script before hydration (no flash); choice is saved in `localStorage`. [built]
- Data comes through hooks in `src/hooks/` (`useCategories`, `useFinancialMetrics`, `useStagingQueue`). [built]
- Five screens: quick entry (staff and owner), calendar, dashboard, ledger, review (owner, with a red `(!)` while entries are pending). Staff see only quick entry. [target: the sidebar has three links (Dashboard, Fila de Revisão, Analítico) into `app/mockpages/`]
- Dev-only Role Switcher injects mock roles (`admin`, `owner`, `staff`) into state and API headers. [target: not in the frontend; the API reads an `X-User-Role` header fallback]
- Layout is fluid and works on mobile browsers. [target]
- UI copy is PT-BR; code is English. [built]

## Data
- PostgreSQL with soft deletes (`deleted_at`) and full auditing columns on ledger, category and calendar tables. [built]
- Tables: `businesses`, `users`, `memberships` (role: owner, staff, viewer; `admin` is a dev-only mock role resolved from headers), `ledger_entries`, `financial_categories`, `business_calendar_context`. Schema in `schema.dbml`. [built]
- Categories have their own staging (`approval_status`) lifecycle (`20260713000000_category_staging.sql`). [built]
- `business_id` column on every business-owned table. [built; query-level isolation is a target, see Backend]
- Seed: `scripts/seed_historical_data.py` loads mock history; real spreadsheets are gitignored. [built]

## Security and privacy
- No real auth. Identity comes from `x-business-id` and `x-user-id` headers, and `.env` holds fixed fake UUIDs; middleware resolves the role from `memberships`. [built]
- Real authentication is a Phase 2 requirement, before the clinic uses the app. [target]
- `.env`, `*.csv`, `*.xlsx` and `*.jsonl` are gitignored. [built]
