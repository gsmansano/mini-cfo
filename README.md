# Personal CFO Assistant (name tbc)

An automated ledger notebook for very small businesses: type an entry, and quick dashboards answer questions about the money. Staff enter data on a fast quick-entry screen; the owner approves entries, browses a calendar and a ledger, and reads a dashboard. Work in progress; see `.docs/product_scope.md` for what is built and planned.

## 🏗️ Architecture

- **Frontend:** Next.js 14, Tailwind CSS, TypeScript
- **Backend:** Hono API, Node.js, TypeScript
- **Database:** PostgreSQL (local container mapping to Supabase architecture)
- **Infrastructure:** Docker Compose

The project uses **npm workspaces** to manage dependencies in a unified monorepo.

## 🚀 Getting Started

### 1. Environment Setup
Copy the example environment file to configure your local settings:
```bash
cp .env.example .env
```

### 2. Install Dependencies
From the root directory, install dependencies across all workspaces.
```bash
make install
```

### 3. Start the Docker Stack
Launch the development ecosystem (PostgreSQL, Backend API, Frontend Web). The local database will automatically run the initial schema migrations on boot. `make help` lists every target.
```bash
make dev
```

### 4. Seed the Database
We provide a Python seeding pipeline to populate the database with realistic mock transactions, categories, and user identities (admin, owner, staff).
```bash
make db-reset
```
*Note: This command purges the database, runs migrations, and executes `scripts/seed_historical_data.py`.*

## 📂 Core Features

Built vs. planned status per feature is tracked in `.docs/ARCHITECTURE.md` (`[built]` / `[target]`); the frontend pages are still partly mock.

- **Core Financial Engine:** Pure typescript functions calculating Daily Average, Fixed Burn Rate, Cash Flow Runway, and Productive Average (excluding Sundays/exceptions) using safe integer logic.
- **Dual-Layer Action Engine:** Ledger entries support "pending" vs "approved" states. Staff entries remain pending until an Owner approves them.
- **Session Middleware:** Role-based access control protecting API routes securely resolving tenancy sessions.
- **Dynamic Dashboard:** A dark-mode frontend featuring a Metrics Grid and an Owner Review Panel, with reactive data polling upon entry approvals.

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
