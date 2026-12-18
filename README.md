# Ellie

An automated ledger notebook for very small businesses: type an entry, and quick dashboards answer questions about the money. Staff enter data on a fast quick-entry screen; the owner approves entries, browses a calendar and a ledger, and reads a dashboard. Work in progress; see `.docs/product_scope.md` for what is built and planned.

## 🏗️ Architecture

- **Frontend:** Next.js 14, Tailwind CSS, TypeScript
- **Backend:** Hono API, Node.js, TypeScript
- **Database:** PostgreSQL (local container mapping to Supabase architecture)
- **Infrastructure:** Docker Compose

The project uses **npm workspaces** to manage dependencies in a unified monorepo.

## 🚀 Getting Started

Needs Docker, Node 24 (CI runs on 24; Vitest 5 needs 22.12 or newer), Python 3 and `make`. Run everything from the repo root; `make help` lists every target.

### 1. Install dependencies
```bash
make install
cp .env.example .env
python3 -m venv .venv && .venv/bin/pip install -r scripts/requirements.txt
```
`.env.example` documents the variables the code reads; its values match the code defaults and the seed.

### 2. Reset and seed the database
```bash
make db-reset
```
This purges the database volume, starts PostgreSQL (port 5432), runs the migrations in `supabase/migrations/` on the fresh volume, and runs `scripts/seed_historical_data.py`, which loads mock categories, entries and users (owner and staff).

### 3. Start the stack
```bash
make dev
```
API on `http://localhost:8000`, web app on `http://localhost:3000`, pgAdmin on `http://localhost:5050`. Stop with `make down`.

Log in with a fake dev login: `dono` / `dono-local` (owner) or `equipe` / `equipe-local` (staff). The dev business is a demo business, so an owner can switch to the staff view in the sidebar. Create businesses and logins, or reset a password, with `.venv/bin/python3 scripts/manage_users.py --help`.

## ☁️ Deploy (live app)

The live app is one Cloudflare Worker, `ellie`, on its `workers.dev` address (GitHub variable `APP_URL`). It serves the static web pages and the API under `/api`, and reaches the Supabase database (São Paulo) through Hyperdrive as `app_user`.

- **Every merge to `main` deploys.** The Deploy workflow runs CI, builds the pages with `NEXT_PUBLIC_API_URL=/api`, deploys the Worker (`npm run deploy`) and checks the live site: pages 200, `/api/` running, `/api/auth/me` 401.
- **Migrations are pushed by hand.** A merge that changes `supabase/migrations/` stops at the migration guard. Push them with `npx supabase db push --remote` (the CLI is linked to the project), then run Deploy by hand in GitHub Actions with "New migrations are already pushed to Supabase" ticked. Pushing a migration before its code is merged can break the live app if the change is not backward compatible.
- **By hand from the PC:** `npm run deploy` from the root (needs `npx wrangler login`).
- **Live logins:** `scripts/manage_users.py` with `DB_HOST`, `DB_PORT`, `DB_USER` and `DB_PASSWORD` set to Supabase's session pooler and the `postgres` admin. Fake data for the demo business: `make demo-seed BUSINESS=<id>` with the same settings; it refuses a business that is not a demo business.

Where the secrets live (never in the repo):

| Where | What |
| --- | --- |
| Cloudflare, Worker secrets | `SESSION_SECRET` (changing it logs everyone out), `KEEPALIVE_BUSINESS_ID`, `KEEPALIVE_USER_ID` (`npx wrangler secret put <name>` from `backend/`) |
| Cloudflare, Hyperdrive | the database connection as `app_user` (its id in `wrangler.toml` is not a secret) |
| GitHub, repository secrets and variables | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`; variable `APP_URL` |
| Supabase | the `postgres` and `app_user` passwords; the CLI link lives in the gitignored `supabase/.temp/` |
| The developer's PC | `~/.pg_service.conf`, `~/.pgpass` and the GPG key for backups (below) |

## 🛟 Backups and keep-alive (live database)

Free Supabase projects pause after a week without database activity and have no backups, so two safety nets run outside the app:

- **Daily keep-alive (Cloudflare cron, 12:00 UTC):** the Worker adds one R$ 1,00 paid sale, "Venda automática diária" in the category "Teste automático" (`source = 'keepalive'`), to the developer's demo business. It refuses any business that is not a demo business, and any user who is not its owner. It reads the Worker secrets `KEEPALIVE_BUSINESS_ID` and `KEEPALIVE_USER_ID`; get the ids with `manage_users.py list --ids` (with `DB_*` pointing at Supabase) and set them from `backend/` with `npx wrangler secret put KEEPALIVE_BUSINESS_ID` (and `KEEPALIVE_USER_ID`). Past runs show under the Worker's "Cron events" in the Cloudflare dashboard.
- **Encrypted backup on the developer's PC (WSL):** `scripts/backup_db.sh` runs `pg_dump` 17 on the `public`, `app` and `supabase_migrations` schemas, encrypts the dump to a GPG public key and keeps the newest 30 in `~/ellie-backups` (log in `backup.log`). Copy that folder off the PC now and then (BACKLOG BKP-01).

One-time setup on the PC, nothing of it in the repo:

1. `pg_dump` 17: `sudo apt install -y postgresql-common && sudo /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh`, then `sudo apt install -y postgresql-client-17`.
2. A key pair: `gpg --quick-gen-key "Ellie backups" default default never`. Keep a copy of the private key off the PC (`gpg --export-secret-keys --armor "Ellie backups"`), or no backup can be opened.
3. The connection, as the `postgres` admin through Supabase's session pooler: `~/.pg_service.conf` with a `[ellie-prod]` section (`host`, `port=5432`, `dbname=postgres`, `user=postgres.<project-ref>`, `sslmode=require`) and the password in `~/.pgpass` (`chmod 600`).
4. Try it: `BACKUP_GPG_RECIPIENT="Ellie backups" scripts/backup_db.sh`.
5. Windows Task Scheduler, triggered at log on and daily, action `wsl.exe -d <distro> -e bash -lc 'BACKUP_GPG_RECIPIENT="Ellie backups" ~/projects/personal-cfo/scripts/backup_db.sh'`.

Check a backup with `scripts/restore_test.sh ~/ellie-backups/<file>.dump.gpg`: it decrypts the file (asks for the key's passphrase), restores it into a throwaway Postgres 17 container and prints the rows per table; the container is removed afterwards.

## 📂 Status

The full plan is `.docs/ROADMAP.md`; built vs. planned per rule is in `.docs/ARCHITECTURE.md` (`[built]` / `[target]`).

- **Built (MVP, merged 2026-12-06):** quick entry (phone first, grouped items and split payments, unpaid and future entries, recurring and installment plans, card fees and saved cards), owner review of staff entries, ledger with an audit view, calendar, preset dashboard, categories and card settings; tenant isolation through scoped queries and Postgres row-level security; tests and CI on pull requests.
- **Login:** username and password handed out by the developer (no sign-up, no email), a signed session cookie, and a demo business whose owner can switch to the staff view.
- **Next:** the MVP dry run, then hosting, backups and the clinic's history import.

## 🎨 Styling System

- **Design System Isolation:** All styles are strictly governed by a centralized `TOKENS` dictionary mapped to custom dynamic hex configurations (`tailwind.config.ts`). Raw Tailwind strings are prohibited in view layouts.
- **Atomic Primitives:** UI layouts exclusively consume strictly-typed `<Card>` and `<Button>` components located in `frontend/src/design-system/`.
- **Hydration Safety:** Zero FOUC (Flash of Unstyled Content) guarantee via an injected blocking local storage theme-resolution script before React hydration.

## 📚 Documentation & AI Engineering Rules

This project follows the shared documentation structure from `_starter`. Everything below is tracked by Git so rules, state and history stay in sync across environments.

- **`CLAUDE.md`**: Entry point. Hard rules, git flow, commands, conventions.
- **`.docs/IN_DEVELOPMENT.md`**: Work in flight, repo state, active risks (loaded every session).
- **`.docs/ARCHITECTURE.md`**: Stable rules, one line each, tagged `[built]` / `[target]` (loaded every session).
- **`.docs/ROADMAP.md`**: The step-by-step plan to MVP and handover (the only plan).
- **`.docs/BACKLOG.md`**: Items outside the roadmap (read on demand).
- **`.docs/DECISIONS.md`**: Reasons and history (read on demand).
- **`.docs/product_scope.md`**: Scope boundary contract.
- **`.docs/spec_frontend.md`, `.docs/spec_backend.md`, `.docs/schema.dbml`**: Detailed UI spec, backend formulas and DBML schema.
- **`.agents/logs/`**: One append-only entry per session (`YYYY-MM-DD.md`).
- **`.claude/commands/`**: `/catchup` (read-only start-of-session report) and `/wrap` (end-of-session log and doc updates).
