# Architecture

Stable, project-wide rules, one line each. `[built]` = in the code today; `[target]` = decided, not built yet.
Feature mechanics, endpoints and screens live elsewhere: `spec_backend.md` (roles, formulas, recurring entries, categories, card fees, entries API, seeds), `spec_frontend.md` (colours, app structure, screens), `product_scope.md` (scope), `schema.dbml` (schema). Reasons and history: `DECISIONS.md`. Code is the source of truth; flag any disagreement.

## Product
- An automated ledger notebook for very small businesses: fast, hard-to-break entry, five screens (quick entry, calendar, dashboard, ledger, review) plus "Configurações", and a staff-entry approval layer. Order of work: `ROADMAP.md`. [built]
- Roles: owner and staff (viewer deferred; no platform admin before validation, repairs via pgAdmin or an owner account). Staff reach only quick entry. [built]
- Expected scale: around ten small businesses on free-tier hosting, one to three users each (staff may share a login), so entry authors show only in the owner's ledger detail view. Goals in order: portfolio, the owner's mother's clinic, maybe a business.
- Entry quality is a core requirement: category picker, validated amounts and dates, quick-add defaults, no row limits. [built]
- Single unified cash pool. No multi-wallet, bank sync, file attachments, automated import, inventory, viewer role or native mobile (`product_scope.md`). [built]
- Domain-agnostic: no vertical jargon in schema, core or generic API. [built]
- Two phases: Phase 1 core MVP, with a lean login (ROADMAP 16a); Phase 2 handover-ready (hosting, backups, manual history import). Third-party auth waits for validation (BACKLOG AUTH-03). [target]

## Topology and hosting
- One git repo, npm workspaces: `backend/`, `frontend/`; also `supabase/` (migrations) and `scripts/` (Python seeds). [built]
- Local only: Docker Compose `dev` profile runs `db`, `api` (port 8000), `web` and `pgadmin`. [built]
- CI: GitHub Actions on pull requests to `main` runs `npm test`, both builds (the web app as deployed), frontend lint, a Worker dry run, and the database tests against a throwaway Postgres 17 with the migrations applied (`.github/workflows/ci.yml`). [built]
- CD: a push to `main` runs CI, then deploys the Worker and checks the live site (`.github/workflows/deploy.yml`); migrations are pushed by hand (`npx supabase db push --remote`), and the deploy stops when a push changes them. [built]
- Local PostgreSQL mirrors Supabase; migrations live in `supabase/migrations/` (Supabase CLI layout) and run through `docker-entrypoint-initdb.d` when the `db` volume is fresh. [built]
- Hosting: Supabase free plan for Postgres (São Paulo); one Cloudflare Worker on the free plan serves the static web export and the API under `/api`, so pages and API share one site and the session cookie works; the Worker reaches Postgres through Hyperdrive as `app_user`. Supabase Pro when a business pays. [built]
- Free Supabase projects pause after a week idle, so a daily Worker cron writes one fake R$ 1,00 sale to the developer's demo business (never to a non-demo business), and a script on the developer's PC takes a GPG-encrypted `pg_dump`, kept in a local folder outside the repo; `scripts/restore_test.sh` checks a backup in a throwaway Postgres. [built]

## Backend
- Hono API in layers `core/` (pure) → `routes/` (HTTP shell) → `db/` (data access); dependencies flow inward only. [built]
- `core/` imports nothing from `routes/`, `db/` or `hono`, does no I/O, and takes and returns plain data, so it can move to a future mobile app. Finance logic lives in `core/finance/`. [built]
- Money is integer cents in `core/`; the API returns amounts as decimal text and dates as `YYYY-MM-DD`. [built]
- "Today" is the date in `APP_TIME_ZONE` (default `America/Sao_Paulo`), never the server clock's local date. [built]
- Metrics count only rows with `approval_status = 'approved'` and `deleted_at IS NULL`. Cash numbers count only paid rows, dated by `payment_date`; unpaid rows are money to receive or to pay, on their due date. Weeks start on Monday. [built]
- An entry is a group: item rows sharing an `entry_group_id` plus payment lines whose total equals the items'; it is edited, deleted and reviewed as one. [built]
- Staff entries start `pending`, owner entries `approved`. Only the owner reviews; a review moves `pending` to `approved` or `rejected` once and is final (409 on a second review). [built]
- Staff edit or delete only their own `pending` entries; the owner edits or deletes any entry of the business and it stays `approved`. Staff never change an approved entry; there is no auto-approve. [built]
- Every owner write that can race (review, edit, delete, mark paid, series, categories, card fee settings) is version-checked: the client sends the row's `updated_at` and gets 409 on a mismatch. [built]
- Deletes are soft (`deleted_at`, `deleted_by_user_id`); the API's database role has no `DELETE` grant on business data. [built]
- Personal spending stays in the one money pool: the fixed expense group "Pessoal" (cannot be renamed or deleted, no category crosses into or out of it) marks it, an entry never mixes personal and business items, and the dashboard can leave it out (`?personal=hide`). [built]
- Every change to a ledger entry keeps its old values in `ledger_entry_history` (database trigger); only the owner reads it. [built]
- Every transaction carries `business_id` and an auditing user id; queries filter by the caller's business, and another business's id returns 404. [built]
- Staff get `403` on analytics, calendar, ledger lists, review, series and category or card fee management; owner-only data such as card fee rates is stripped from staff responses. [built]
- Request validation uses strict Zod schemas next to each route (`routes/*.schema.ts`); unknown parameters return 400. [built]
- Errors use one JSON contract: `{ "error": { "code", "message", "details" } }` (`utils/errors.ts`). [built]
- Core unit tests (Vitest, `*.test.ts` next to the code) and frontend `lib/` tests run in `npm test`; database tests (`*.db.test.ts`, RLS and queries) run with `npm run test:db`. [built]

## Frontend
- Next.js 14 App Router, TypeScript, Tailwind (`darkMode: 'class'`). [built]
- Styles go only through `TOKENS` (`design-system/tokens.ts`) and the design-system primitives; no raw Tailwind strings in page layouts. [built]
- Colours are roles (`bg-page`, `bg-panel`, `text-muted`, `border-control`, `bg-side`…) defined as CSS variables per theme in `app/globals.css`; `TOKENS` uses only the roles, no Tailwind greys; `design-system/contrast.test.ts` holds text at 4.5:1 and control borders at 3:1. [built]
- Theme is resolved by a blocking `<head>` script before hydration and saved in `localStorage`. [built]
- All API calls go through one client (`lib/api.ts`) and data through hooks on `useApiQuery`; error codes map to PT-BR messages in `lib/errors.ts`. [built]
- Which role reaches which route lives in `lib/navigation.ts`; the sidebar and `RoleGuard` follow it, and the API's `403` is the real check. [built]
- Layout is fluid and works in mobile browsers. Quick entry is designed for phones first; the owner's analysis screens (dashboard, calendar, ledger) for a PC first. [built]
- UI copy is PT-BR in plain, everyday words, no formal or accounting jargon; code is English. [built]
- An "Entrar" screen (username and password) replaces the app until the session is valid; any 401 leads back to it. Only a demo business shows a "Ver como" switch. There is no dev Role Switcher. [built]

## Data
- PostgreSQL with soft deletes and full auditing columns on ledger, category and calendar tables. [built]
- `business_id` on every business-owned table. Tables and columns: `schema.dbml`. [built]
- Seeds: `scripts/seed_historical_data.py` (mock history) and `scripts/seed_demo_data.py` (`make demo-seed`, fake data tagged `source = 'demo'` for the dev business or any demo business, never a non-demo one); real spreadsheets are gitignored. [built]

## Security and privacy
- Lean login: our own username and password (PBKDF2 hash in `user_credentials`, read only through a `SECURITY DEFINER` function), a signed `HttpOnly` session cookie carrying the user id and `session_version`, 5 wrong attempts lock a username for 15 minutes; logins are created and reset by `scripts/manage_users.py` (superuser), with no sign-up and no email. The middleware takes the user only from the cookie and the role from `memberships`; there are no identity headers. [built]
- The only role switch is on a business flagged `is_demo`: its owner may act as its staff member (`X-Act-As: staff`); every other business refuses it. [built]
- Tenant isolation is enforced twice: every query filters by `business_id`, and Postgres row-level security (enabled and forced) on every business-owned table blocks other businesses' rows. [built]
- The API connects as the non-superuser `app_user` and sets `app.user_id` and `app.business_id` at the start of each request transaction (`db/client.ts`); policies read them through helper functions, so Phase 2 swaps the source without rewriting policies. Migrations, seeds and pgAdmin run as superuser. [built]
- The API role reads only `id` and `full_name` from `users`; only an owner sees names, only of their own members; emails stay unreadable. [built]
- Policies never read the login provider (no `auth.uid()`): whatever verifies the user sets the same transaction-local settings, so third-party auth can replace the lean login later (BACKLOG AUTH-03). [built]
- No platform admin before validation (BACKLOG ADM-01). [not planned]
- On Supabase the Data API is off and `anon` and `authenticated` have no rights on `public` tables; secrets live in Cloudflare (`SESSION_SECRET`, the Hyperdrive connection) and GitHub (the deploy token), never in the repo. [built]
- `.env`, `*.csv`, `*.xlsx` and `*.jsonl` are gitignored. [built]
