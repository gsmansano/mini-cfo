# Ellie

An automated ledger notebook for very small businesses: type an entry, and quick dashboards answer questions about the money. Staff enter data on a fast quick-entry screen; the owner approves entries, browses a calendar and a ledger, and reads a dashboard. Work in progress; see `.docs/product_scope.md` for what is built and planned.

## 🏗️ Architecture

- **Frontend:** Next.js 14 (static export), Tailwind CSS, TypeScript
- **Backend:** Hono API, TypeScript; runs on Node locally and as a Cloudflare Worker live
- **Database:** PostgreSQL with row-level security; a local Docker container in development, Supabase (São Paulo) live
- **Local stack:** Docker Compose (database, API, web app, pgAdmin)

One git repo with **npm workspaces**: `backend/`, `frontend/`, `supabase/migrations/` (the schema) and `scripts/` (Python seeds, logins and backups). The rules behind the design are in `.docs/ARCHITECTURE.md`.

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

Log in with a fake dev login: `dono` / `dono-local` (owner) or `equipe` / `equipe-local` (staff). The dev business is a demo business, so an owner can switch to the staff view in the sidebar. Create businesses and logins, or reset a password, with `.venv/bin/python3 scripts/manage_users.py --help`. `make demo-seed` adds about 15 months of fake entries to the dev business; `make demo-clear` removes them. A new business starts with no categories: `make categories BUSINESS=<id> FILE=<json>` adds groups and categories from a file (`scripts/categories/starter.json` is a generic set); it is a dry run unless `APPLY=1`. Every business has a fixed "Pessoal" expense group for the owner's personal spending, which the dashboard can hide; an owner login creates it, and `manage_users.py ensure-personal --business <id>` adds it to an older business.

### 4. Run the checks
```bash
npm test                  # unit tests, backend then frontend, no database needed
npm run test:db           # database tests; start the database first with make dev-db
npm run build -w backend
npm run lint -w frontend
```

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
5. One Windows task, "Ellie backup", weekly on Monday at 12:00. "Run as soon as possible after a missed start" is set, so the backup runs at the next log on when the PC was off. Create it from PowerShell, because `schtasks.exe` cannot set the catch-up:
   ```powershell
   $action = New-ScheduledTaskAction -Execute 'wsl.exe' -Argument "-d <distro> -e bash -lc 'BACKUP_GPG_RECIPIENT=""Ellie backups"" ~/projects/personal-cfo/scripts/backup_db.sh'"
   $trigger = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Monday -At 12:00
   $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
   Register-ScheduledTask -TaskName 'Ellie backup' -Action $action -Trigger $trigger -Settings $settings
   ```
   Test it with `Start-ScheduledTask 'Ellie backup'`; a new file appears in `~/ellie-backups`. Weekly is enough while the live database holds only test data; switch the trigger to daily (`New-ScheduledTaskTrigger -Daily -At 12:00`, then `Set-ScheduledTask -TaskName 'Ellie backup' -Trigger $trigger`) before real data goes in.

Check a backup with `scripts/restore_test.sh ~/ellie-backups/<file>.dump.gpg`: it decrypts the file (asks for the key's passphrase), restores it into a throwaway Postgres 17 container and prints the rows per table; the container is removed afterwards.

## 📂 Status

The full plan is `.docs/ROADMAP.md`; built vs. planned per rule is in `.docs/ARCHITECTURE.md` (`[built]` / `[target]`).

- **Built (MVP, merged 2026-12-06):** quick entry (phone first, grouped items and split payments, unpaid and future entries, recurring and installment plans, card fees and saved cards), owner review of staff entries, ledger with an audit view, calendar, preset dashboard, categories and card settings; tenant isolation through scoped queries and Postgres row-level security; tests and CI on pull requests.
- **Login:** username and password handed out by the developer (no sign-up, no email), a signed session cookie, and a demo business whose owner can switch to the staff view.
- **Live (2026-12-17):** the Cloudflare Worker and the Supabase database, deployed on every merge to `main`, with a daily keep-alive and weekly encrypted backups on the developer's PC.
- **Next:** the clinic's business and logins, the MVP dry run on the live app, the handover walkthrough, then the import of the clinic's history.

## 🎨 Styling

- **Tokens only:** pages take every style from the `TOKENS` dictionary (`frontend/src/design-system/tokens.ts`) and the primitives next to it (`Card`, `Button`, `Input`, `Select`, `Field` and others). No raw Tailwind strings in page layouts.
- **Colour roles:** colours are roles (`bg-page`, `bg-panel`, `text-muted`…) defined as CSS variables per theme in `frontend/src/app/globals.css`; `contrast.test.ts` keeps text at 4.5:1 and control borders at 3:1 in both themes.
- **No theme flash:** a blocking script in `<head>` reads the saved theme from `localStorage` before React hydrates.

## 📚 Documentation & AI Engineering Rules

Everything below is tracked by Git, so rules, state and history stay in sync across machines.

- **`CLAUDE.md`**: Entry point. Hard rules, git flow, commands, conventions.
- **`.docs/IN_DEVELOPMENT.md`**: Work in flight, repo state, active risks (loaded every session).
- **`.docs/ARCHITECTURE.md`**: Stable rules, one line each, tagged `[built]` / `[target]` (loaded every session).
- **`.docs/ROADMAP.md`**: The step-by-step plan to MVP and handover (the only plan).
- **`.docs/BACKLOG.md`**: Items outside the roadmap (read on demand).
- **`.docs/DECISIONS.md`**: Reasons and history (read on demand).
- **`.docs/product_scope.md`**: Scope boundary contract.
- **`.docs/spec_frontend.md`, `.docs/spec_backend.md`, `.docs/schema.dbml`**: Detailed UI spec, backend formulas and DBML schema.
- **`.agents/logs/`**: One append-only entry per session (`YYYY-MM-DD.md`, then `YYYY-MM-DD-2.md` and so on for later sessions that day).
- **`.claude/commands/`**: `/catchup` (read-only start-of-session report) and `/wrap` (end-of-session log and doc updates).
