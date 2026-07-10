# Personal CFO Assistant

A minimalist web application tailored for micro-business owners, providing unclouded visual control over daily active cash flow yield and upcoming fixed expenditures. It features a Dual-Layer Action Engine for managing ledger entries with role-based approvals.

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
From the root directory, run `npm install` to install dependencies across all workspaces.
```bash
npm install
```

### 3. Start the Docker Stack
Launch the development ecosystem (PostgreSQL, Backend API, Frontend Web). The local database will automatically run the initial schema migrations on boot.
```bash
docker-compose up -d
```

### 4. Seed the Database
We provide a Python seeding pipeline to populate the database with realistic mock transactions, categories, and user identities (admin, owner, staff).
```bash
npm run db:reset
```
*Note: This command purges the database, runs migrations, and executes `scripts/seed_historical_data.py`.*

## 📂 Core Features Implemented

- **Core Financial Engine:** Pure typescript functions calculating Daily Average, Fixed Burn Rate, Cash Flow Runway, and Productive Average (excluding Sundays/exceptions) using safe integer logic.
- **Dual-Layer Action Engine:** Ledger entries support "pending" vs "approved" states. Staff entries remain pending until an Owner approves them.
- **Session Middleware:** Role-based access control protecting API routes securely resolving tenancy sessions.
- **Dynamic Dashboard:** A dark-mode frontend featuring a Metrics Grid and an Owner Review Panel, with reactive data polling upon entry approvals.

## 🎨 Styling System

- **Design System Isolation:** All styles are strictly governed by a centralized `TOKENS` dictionary mapped to custom dynamic hex configurations (`tailwind.config.ts`). Raw Tailwind strings are prohibited in view layouts.
- **Atomic Primitives:** UI layouts exclusively consume strictly-typed `<Card>` and `<Button>` components located in `frontend/src/design-system/`.
- **Hydration Safety:** Zero FOUC (Flash of Unstyled Content) guarantee via an injected blocking local storage theme-resolution script before React hydration.

## 📚 Documentation

Full architectural rules and project scope are maintained in the `docs/` directory (ignored by git).
