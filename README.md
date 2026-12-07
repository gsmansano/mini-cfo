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
