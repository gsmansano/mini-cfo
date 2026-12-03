# Architecture

Stable, project-wide. One line per rule. `[built]` = in the code today; `[target]` = decided, not built yet.
Reasons and history: `DECISIONS.md` (read on demand). Code is the source of truth; flag any disagreement.
Detail kept elsewhere: `.docs/product_scope.md` (scope), `.docs/spec_frontend.md` (UI spec), `.docs/spec_backend.md` (formulas, RBAC), `.docs/schema.dbml` (DBML schema).

## Product
- An automated ledger notebook for very small businesses: fast, hard-to-break entry; five screens (quick entry, calendar, dashboard, ledger, review); a staff-entry approval layer. Roles: staff and owner (viewer deferred; no platform admin before validation, repairs via pgAdmin or an owner account). Order of work: `ROADMAP.md` (MVP: quick entry, review, ledger, calendar, dashboard; category management after handover). Expected scale: around ten small businesses on free-tier hosting, each with one to three users (staff may share a login), so entry authors are not shown in the UI by default; only the owner's ledger detail view ("Ver detalhes") shows who did what. Goals in order: portfolio, the owner's mother's clinic, maybe a business. [built: API, quick entry, review and ledger; calendar and dashboard screens pending]
- Entry quality is a core requirement: category picker, validated amounts and dates, quick-add defaults, no row limits (`product_scope.md`). Quick entry: type toggle, BRL amount, category filtered by type, today's date, a fixed payment-method list (Pix by default; the API keeps free text), optional description that falls back to the category name, paid on the entry date; the user's last five entries below, with edit and a two-tap undo while they may still change it; that list starts collapsed and opens with one tap. Form rules live in `lib/entryForm.ts`. [built]
- Two phases: Phase 1 core MVP on fake identity; Phase 2 handover-ready (real auth, backups, hosting, manual history import). Tenant isolation (scoped queries plus RLS) is Phase 1. [target]
- Single unified cash pool. No multi-wallet, bank sync, file attachments, automated import, inventory, viewer role or native mobile (full list in `product_scope.md`). Real auth is Phase 2. [built]
- Domain-agnostic: no vertical jargon in schema, core or generic API. [built]

## Topology and hosting
- One git repo, npm workspaces: `backend/`, `frontend/`. Also `supabase/` (migrations), `scripts/` (Python seed). [built]
- Local only: Docker Compose `dev` profile runs `db`, `api` (port 8000), `web` and `pgadmin`. No hosting or CI yet. [built]
- Handover stack (decided 2026-12-01): Supabase free plan for Postgres and Auth; Cloudflare Workers free plan for the Hono API and the Next.js web app (OpenNext adapter, or a static export if Next 14 is not supported). Supabase Pro is the upgrade when a business pays. [target]
- Free Supabase projects pause after a week without activity, so a Worker cron and a startup script on the owner's PC each run a real query daily; the PC script also takes an encrypted `pg_dump`, stored outside the repo. Built at handover. [target]
- Local PostgreSQL mirrors Supabase; migrations live in `supabase/migrations/` (Supabase CLI layout) and run locally through Postgres `docker-entrypoint-initdb.d` when the `db` volume is fresh. [built]

## Backend
- Hono API; layers are `core/` (pure) → `routes/` (HTTP shell) → `db/` (data access); dependencies flow inward only. [built]
- `backend/src/core/` imports nothing from `routes/`, `db/` or `hono`, does no I/O, takes plain data and returns plain data, so it can move to a future mobile app. [built]
- Finance logic lives in `core/finance/` (`metrics.ts`, `productive_average.ts`, `permissions.ts`); details in `spec_backend.md`. [built: separate formulas that differ from the spec]
- Dashboard numbers are settings (measure, flow, period, optional category filter) evaluated by one generic `core/` function; presets first, user-built later. [target: replaces the separate formulas and `productive_average.ts`]
- Expense categories carry a type (fixed, variable, exceptional) instead of the hardcoded `'Despesas Fixas'` group name (ROADMAP step 14). [target: needs a migration]
- An entry may hold several lines: one `ledger_entries` row per item (category, amount) sharing an `entry_group_id`, plus payment lines in `ledger_entry_payments` whose total equals the items' total; the group is edited, deleted and reviewed as one (ROADMAP step 10b). [target: needs a migration]
- Entries may be future-dated and unpaid, for revenue and spending; recurring entries generate them (ROADMAP step 12a, then after-MVP item 2). [target]
- Possible duplicates (step 10a): same amount, type, date and category, plus a normalized, typo-tolerant description for inflows only (`app.descriptions_match`, `unaccent` and `fuzzystrmatch`). Quick entry warns against what the caller may read (`GET /ledgers/duplicates` returns `{ count }`), and the pending queue (`GET /ledgers/pending`) carries `possible_duplicates` against the whole business; warnings never block. Staff never see a count of other people's rows; the owner's review flag covers those. [built: migration `20261202000000_duplicate_matching.sql`]
- Metrics count only rows with `approval_status = 'approved'` and `deleted_at IS NULL`. [built]
- Staff-created entries start `pending`; owner entries start `approved`. Only the owner reviews via `PATCH /ledgers/:id/review`, which records `approved_by_user_id`. [built; `admin` is no longer a privileged role]
- Review moves an entry only from `pending` to `approved` or `rejected`, and the decision is final; a second review returns 409. [built]
- Staff edit or delete only their own `pending` entries; the owner edits or deletes any entry of their business, and an owner edit keeps it `approved`. `PATCH /ledgers/:id` edits a fixed list of fields and `DELETE /ledgers/:id` soft-deletes; both are version-checked, and the rule lives in `core/finance/permissions.ts` (`entryChangeAccess`). Staff get 404 for someone else's entry and 409 for a reviewed one. [built]
- Deletes are soft (`deleted_at`, `deleted_by_user_id`); the API's database role has no `DELETE` grant on business data. [built]
- Staff never change an approved entry; there is no auto-approve. Review is version-checked: the owner sends the entry's `updated_at` and gets 409 if it changed (compared to the millisecond). Edit and delete use the same version check. [built]
- Every change to a ledger entry keeps its old values in `ledger_entry_history`, written by a database trigger (old row as JSON, who, when); only the owner reads it. [built]
- Staff reach only quick entry: they cannot read analytics, calendar or ledger endpoints (`403`). [built for `/metrics`, `GET /ledgers`, `GET /ledgers/pending` and review; calendar has no endpoint yet]
- Every transaction carries `business_id` and an auditing `user_id`. [built]
- Queries filter by the caller's `business_id`; an id from another business returns 404. [built]
- An entry's category belongs to the entry's business: the API checks it on every write (`fetchActiveCategory`), and a composite foreign key on `business_id` and `category_id` will make the database enforce it too (ROADMAP step 10b). [built: API check; target: database]
- New businesses are created by hand (superuser SQL or the seed) until an admin-run onboarding script exists (ROADMAP after-MVP item 4, trial businesses). [built: by hand]
- Request validation uses Zod (`middleware/validate.ts`) with strict schemas next to the route (`routes/*.schema.ts`); IDs use `z.guid()` because the seed's IDs are not RFC-versioned. [built: `POST`, `PATCH` and `DELETE /ledgers`, `GET /ledgers`, `GET /ledgers/mine`]
- Errors use one JSON contract: `{ "error": { "code", "message", "details" } }` (`utils/errors.ts`). [built: routes, plus `notFound` and `onError` in `index.ts`]
- `GET /ledgers/mine?limit=` (1 to 20, default 5) returns the caller's own latest entries for any role, with the category name; new routes return dates as `YYYY-MM-DD` text and amounts as decimal text. [built]
- `GET /ledgers` is the owner's ledger list with strict offset/limit pagination (`limit` 1 to 100, default 50; `offset` up to 1,000,000) and optional filters `from`, `to` (a single day when equal), `q`, `category_id`, `entry_type` and `status`; unknown parameters return 400. It returns `{ items, total, limit, offset }` with items shaped like `/ledgers/mine`, newest first (`competence_date`, then `created_at`, then `id`), and leaves out deleted entries unless `include_deleted=true`; rejected entries stay listed. Each row also carries the audit fields (`created_by_name`, `updated_by_user_id`/`_name`, `approved_by_user_id`/`_name`, `approved_at`, `deleted_at`, `deleted_by_user_id`/`_name`) for the ledger's detail view. `q` matches the description or the category name as plain text, without case, accents or extra spaces (`app.normalize_description`). [built]
- `GET /ledgers/pending` is the review queue: owner only, oldest first, same shape as `/ledgers/mine` plus `possible_duplicates`, no pagination. [built]
- Category CRUD beyond `GET /categories` and restoring a deleted entry are not built; category staging and soft delete exist in the schema; `fetchCategories` returns only approved, non-deleted categories. [target]
- Core unit tests with Vitest on `backend/src/core/`, as `*.test.ts` next to the code; `npm test` at the root. Frontend unit tests (Vitest, `frontend/src/lib/`) also run in `npm test`. Database tests (`*.db.test.ts`, RLS) run separately with `npm run test:db` and need `make dev-db`. [built: the core tests pin the current formulas, which the dashboard settings function will replace]

## Frontend
- Next.js 14 App Router, TypeScript, Tailwind (`darkMode: 'class'`). [built]
- Styles go only through `TOKENS` (`design-system/tokens.ts`) and the `<Card>`, `<Button>`, `<Field>`, `<Input>`, `<Select>`, `<AlertIcon>`, `<EyeIcon>` and `<ActionMenu>` (three-dots row menu) primitives; no raw Tailwind strings in page layouts. [built]
- Theme is resolved by a blocking `<head>` script before hydration (no flash); choice is saved in `localStorage`. [built]
- All API calls go through one client (`lib/api.ts`): base URL from `NEXT_PUBLIC_API_URL` (default `http://localhost:8000`), identity headers from role state, and the error contract parsed into an `ApiError`; `lib/errors.ts` maps error codes to PT-BR messages. [built]
- Data comes through hooks in `src/hooks/` built on `useApiQuery` (`useCategories`, `useMyEntries`, `useLedger`, `useFinancialMetrics`); staff hooks skip owner-only endpoints. The pending queue is shared app state (`state/pending.tsx`, owner only), so the review screen and the `(!)` stay in step; it refetches when the window regains focus. [built; `useFinancialMetrics` is not used by a page yet]
- Money is handled in integer cents and formatted in pt-BR (`lib/format.ts`: `+R$ 120,00`, `dd/mm/aaaa`); typed amounts are parsed from pt-BR input; "today" is the device's local date. [built]
- Five screens: quick entry (staff and owner), calendar (owner; month grid, a day's entries as lines with an add line reusing the quick entry form; ROADMAP step 12b), dashboard, ledger, review (owner, with a red alert icon while entries are pending). Staff see only quick entry. Routes: `/entry`, `/review`, `/ledger`, `/dashboard`; `/` redirects to `/entry`. Which role reaches which route lives in one place (`lib/navigation.ts`): the sidebar lists only the role's routes and `RoleGuard` sends staff elsewhere to `/entry`. This is a convenience; the API's `403` is the real check. [built: `/entry`, `/review` and `/ledger` are real; `/dashboard` is a placeholder; `/calendar` is target]
- Dev-only Role Switcher (sidebar footer) sets the mock role (`owner`, `staff`), saved in `localStorage`; the client sends that role's fixed fake `X-Business-Id` and `X-User-Id` (`lib/identity.ts`), and the API resolves the role from `memberships`. Hidden in production builds unless `NEXT_PUBLIC_DEV_TOOLS=true`. [built; the API's `X-User-Role` fallback remains but the frontend does not use it]
- Layout is fluid and works on mobile browsers; below the `md` breakpoint the sidebar becomes a drawer opened from a top bar, so the page fills the screen. Quick entry is designed for phones first. The owner's analysis screens (dashboard, calendar, ledger) are designed for a PC first: they work on a phone but are not optimized for it (owner decision 2026-12-02). [built: drawer and quick entry]
- UI copy is PT-BR; code is English. [built]

## Data
- PostgreSQL with soft deletes (`deleted_at`) and full auditing columns on ledger, category and calendar tables. [built]
- Tables: `businesses`, `users`, `memberships` (role: owner, staff, viewer), `ledger_entries`, `financial_categories`, `business_calendar_context`. Schema in `schema.dbml`. [built]
- Categories have their own staging (`approval_status`) lifecycle (`20260713000000_category_staging.sql`). [built]
- `business_id` column on every business-owned table. [built]
- Seed: `scripts/seed_historical_data.py` loads mock history; real spreadsheets are gitignored. [built]

## Security and privacy
- No real auth. Identity comes from `x-business-id` and `x-user-id` headers, and `.env` holds fixed fake UUIDs; middleware resolves the role from `memberships`. [built]
- Tenant isolation is enforced twice: the API filters every query by `business_id`, and Postgres row-level security (enabled and forced) on every business-owned table blocks other businesses' rows. A user of one business never reads or changes another's data. [built: `20261201000000_rls_and_history.sql`; staff see and change only their own entries, and only while `pending`]
- The API connects as a non-superuser `app` role and sets the request identity (`app.user_id`, `app.business_id`) at the start of each request transaction; policies read it through helper functions, so Phase 2 auth swaps the source without rewriting policies. Migrations, the seed and pgAdmin run as superuser. [built: role `app_user` (login enabled by the seed locally), helpers `app.current_user_id()`, `app.current_business_id()`, `app.member_role()`, one transaction per request carried by `AsyncLocalStorage` in `db/client.ts`]
- The API role reads only `id` and `full_name` from `users` (column grant), and RLS shows a name only to an owner, only for members of the owner's business (`app.is_business_member`, `SECURITY DEFINER` because members cannot read each other's memberships); emails stay unreadable. [built: `20261203000000_owner_reads_member_names.sql`]
- Until Phase 2, identity comes from headers anyone can fake, so RLS guards against query bugs, not hostile clients. [built: header identity]
- Phase 2 identity: the browser signs in with Supabase Auth and sends `Authorization: Bearer <token>` plus `X-Business-Id`; the API verifies the token against Supabase's public keys, takes the user from its `sub`, checks the membership, and sets `app.user_id` and `app.business_id` with transaction-local `set_config`, which also works through Supabase's transaction pooler. Policies never use Supabase's `auth.uid()`. [target]
- No platform admin before validation. A cross-business admin console with its own endpoints is built only if the project becomes a business (BACKLOG ADM-01). [not planned]
- Real authentication is a Phase 2 requirement, before the clinic uses the app. [target]
- `.env`, `*.csv`, `*.xlsx` and `*.jsonl` are gitignored. [built]
