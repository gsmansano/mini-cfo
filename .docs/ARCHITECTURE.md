# Architecture

Stable, project-wide. One line per rule. `[built]` = in the code today; `[target]` = decided, not built yet.
Reasons and history: `DECISIONS.md` (read on demand). Code is the source of truth; flag any disagreement.
Detail kept elsewhere: `.docs/product_scope.md` (scope), `.docs/spec_frontend.md` (UI spec), `.docs/spec_backend.md` (formulas, RBAC), `.docs/schema.dbml` (DBML schema).

## Product
- An automated ledger notebook for very small businesses: fast, hard-to-break entry; five screens (quick entry, calendar, dashboard, ledger, review); a staff-entry approval layer. Roles: staff and owner (viewer deferred; no platform admin before validation, repairs via pgAdmin or an owner account). Order of work: `ROADMAP.md` (MVP: quick entry, review, ledger, dashboard; calendar and category management after handover). Expected scale: around ten small businesses on free-tier hosting. Goals in order: portfolio, the owner's mother's clinic, maybe a business. [built: core functions and API; UI mostly mock]
- Entry quality is a core requirement: category picker, validated amounts and dates, quick-add defaults, no row limits (`product_scope.md`). [target]
- Two phases: Phase 1 core MVP on fake identity; Phase 2 handover-ready (real auth, backups, hosting, manual history import). Tenant isolation (scoped queries plus RLS) is Phase 1. [target]
- Single unified cash pool. No multi-wallet, bank sync, file attachments, automated import, inventory, viewer role or native mobile (full list in `product_scope.md`). Real auth is Phase 2. [built]
- Domain-agnostic: no vertical jargon in schema, core or generic API. [built]

## Topology and hosting
- One git repo, npm workspaces: `backend/`, `frontend/`. Also `supabase/` (migrations), `scripts/` (Python seed). [built]
- Local only: Docker Compose `dev` profile runs `db`, `api` (port 8000), `web` and `pgadmin`. No hosting or CI yet. [built]
- Hosting and auth stack (free tiers, about ten small businesses) is chosen before RLS is built, because it decides where request identity comes from (ROADMAP step 5). [target: open]
- Local PostgreSQL mirrors Supabase; migrations live in `supabase/migrations/` (Supabase CLI layout) and run locally through Postgres `docker-entrypoint-initdb.d` when the `db` volume is fresh. [built]

## Backend
- Hono API; layers are `core/` (pure) → `routes/` (HTTP shell) → `db/` (data access); dependencies flow inward only. [built]
- `backend/src/core/` imports nothing from `routes/`, `db/` or `hono`, does no I/O, takes plain data and returns plain data, so it can move to a future mobile app. [built]
- Finance logic lives in `core/finance/` (`metrics.ts`, `productive_average.ts`, `permissions.ts`); details in `spec_backend.md`. [built: separate formulas that differ from the spec]
- Dashboard numbers are settings (measure, flow, period, optional category filter) evaluated by one generic `core/` function; presets first, user-built later. [target: replaces the separate formulas and `productive_average.ts`]
- Categories carry a fixed-expense flag instead of the hardcoded `'Despesas Fixas'` group name. [target: needs a migration]
- Entries may be future-dated and unpaid; recurring expenses generate them (BACKLOG LED-REC). [target]
- Metrics count only rows with `approval_status = 'approved'` and `deleted_at IS NULL`. [built]
- Staff-created entries start `pending`; owner entries start `approved`. Only the owner reviews via `PATCH /ledgers/:id/review`, which records `approved_by_user_id`. [built; `permissions.ts` still treats `admin` like owner, to be removed]
- Review moves an entry only from `pending` to `approved` or `rejected`, and the decision is final. [target: today any status change is accepted]
- Staff edit or delete only their own `pending` entries; the owner edits or deletes any entry of their business, and an owner edit keeps it `approved`. [target: no edit or delete routes]
- Deletes are soft (`deleted_at`, `deleted_by_user_id`); the API's database role has no `DELETE` grant on business data. [target]
- Staff never change an approved entry; there is no auto-approve. Review is version-checked: the owner approves the version they saw, or gets 409. [target]
- Every change to a ledger entry keeps its old values in `ledger_entry_history`, written by a database trigger. [target: edits overwrite values today]
- Staff reach only quick entry: they cannot read analytics, calendar or ledger endpoints (`403`). [target: `metrics.ts` has no role check today; `GET /ledgers` and the review route do]
- Every transaction carries `business_id` and an auditing `user_id`. [built]
- Queries filter by the caller's `business_id`. [target: only `fetchCategories` does; ledger, calendar and review queries are unscoped]
- Request validation uses Zod (`middleware/validate.ts`) with strict schemas next to the route (`routes/*.schema.ts`); IDs use `z.guid()` because the seed's IDs are not RFC-versioned. [built: `POST /ledgers` only]
- Errors use one JSON contract: `{ "error": { "code", "message", "details" } }` (`utils/errors.ts`). [built in `auth.ts`; `routes/ledgers.ts` still returns a bare `{ error: 'Forbidden' }`]
- `GET /ledgers` uses strict offset/limit pagination. [target: today it returns the pending queue with no pagination]
- Category CRUD beyond `GET /categories` and full ledger edit/delete routes are not built; category staging and soft delete exist in the schema only, and `fetchCategories` does not filter `deleted_at`. [target]
- Core unit tests with Vitest on `backend/src/core/`, as `*.test.ts` next to the code; `npm test` at the root. [built: they pin the current formulas, which the dashboard settings function will replace]

## Frontend
- Next.js 14 App Router, TypeScript, Tailwind (`darkMode: 'class'`). [built]
- Styles go only through `TOKENS` (`design-system/tokens.ts`) and the `<Card>` / `<Button>` primitives; no raw Tailwind strings in page layouts. [built]
- Theme is resolved by a blocking `<head>` script before hydration (no flash); choice is saved in `localStorage`. [built]
- Data comes through hooks in `src/hooks/` (`useCategories`, `useFinancialMetrics`, `useStagingQueue`). [built]
- Five screens: quick entry (staff and owner), calendar (after handover), dashboard, ledger, review (owner, with a red `(!)` while entries are pending). Staff see only quick entry. [target: the sidebar has three links (Dashboard, Fila de Revisão, Analítico) into `app/mockpages/`]
- Dev-only Role Switcher injects mock roles (`owner`, `staff`) into state and API headers. [target: not in the frontend; the API reads an `X-User-Role` header fallback]
- Layout is fluid and works on mobile browsers; quick entry is designed for phones first. [target]
- UI copy is PT-BR; code is English. [built]

## Data
- PostgreSQL with soft deletes (`deleted_at`) and full auditing columns on ledger, category and calendar tables. [built]
- Tables: `businesses`, `users`, `memberships` (role: owner, staff, viewer; the seed still stores `admin`, to be replaced by `owner`), `ledger_entries`, `financial_categories`, `business_calendar_context`. Schema in `schema.dbml`. [built]
- Categories have their own staging (`approval_status`) lifecycle (`20260713000000_category_staging.sql`). [built]
- `business_id` column on every business-owned table. [built; query-level isolation is a target, see Backend]
- Seed: `scripts/seed_historical_data.py` loads mock history; real spreadsheets are gitignored. [built]

## Security and privacy
- No real auth. Identity comes from `x-business-id` and `x-user-id` headers, and `.env` holds fixed fake UUIDs; middleware resolves the role from `memberships`. [built]
- Tenant isolation is enforced twice: the API filters every query by `business_id`, and Postgres row-level security (enabled and forced) on every business-owned table blocks other businesses' rows. A user of one business never reads or changes another's data. [target: no RLS today]
- The API connects as a non-superuser `app` role and sets the request identity (`app.user_id`, `app.business_id`) at the start of each request transaction; policies read it through helper functions, so Phase 2 auth swaps the source without rewriting policies. Migrations, the seed and pgAdmin run as superuser. [target: the API connects as `postgres` today]
- Until Phase 2, identity comes from headers anyone can fake, so RLS guards against query bugs, not hostile clients. [built: header identity]
- No platform admin before validation. A cross-business admin console with its own endpoints is built only if the project becomes a business (BACKLOG ADM-01). [not planned]
- Real authentication is a Phase 2 requirement, before the clinic uses the app. [target]
- `.env`, `*.csv`, `*.xlsx` and `*.jsonl` are gitignored. [built]
