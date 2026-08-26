# Architectural Rules & Guardrails

## 1. Core Stack & Infrastructure
- **Frontend Client:** Next.js (TypeScript) browser-first web application, optimized for wide screens.
- **Backend API Engine:** Hono (TypeScript) lightweight server.
- **Database Layer:** PostgreSQL (Supabase) relational storage.

## 2. Localization & Clean Code Rules
- **User Interface:** Clean, warm, professional, but highly accessible Portuguese (PT-BR).
- **Codebase:** 100% English (Variables, database columns, schemas, internal functions, and routes).
- **In-Code Commentary:** Strict NO commentary policy inside the source code files. Explain code changes and technical structures strictly within terminal outputs or summary messages.

## 3. Dev Rules & Guardrails (STRICT)
- **Autonomous Logging Requirement:** Before ending any response or holding for user approval, the agent MUST write or update a markdown ledger entry inside the `logs/` folder using the filename convention `logs/YYYY-MM-DD_changelog.md`.
- **Log Constraints:** If a log file for the current day already exists, append the new technical modifications to the bottom of that file. If no file exists, initialize it using the layout specified in `logs/template_log.md`.
- **Component Design:** Keep all functional modules, UI blocks, and route controllers small, decoupled, and highly reusable.
- **Domain Independence:** The stack must remain entirely agnostic of industry-specific jargon. Do not hardcode vertical business definitions (such as "vet", "clinic", "consultation") into the core database engines, schema layouts, or generalized API structures.
- **Local Session Isolation:** Use a hardcoded fake user and business UUID configuration within the environment (`.env`) variables to preserve multi-tenant tracking layout arrays without early authentication setup blockages.
- **Automated Atomic Commits:** After successfully implementing or refactoring a functional block, and *immediately before* writing the daily changelog entry, the agent MUST automatically stage and commit the verified file changes using Git.
- **Commit Message Convention:** Commit messages must be written in English, concise, lowercase, and structured using the Conventional Commits format (e.g., `feat: setup root repository boilerplate`, `fix: correct typo in tailwind config`). Do not include conversational prose or commentary in the commit message body.

## 4. Decoupled Core Architecture
- **Automated Unit Testing:** Strict mandate for automated testing using Vitest specifically targeting the standalone `src/core/` domain calculations directory to verify absolute mathematical purity.
- **The Dependency Rule:** Dependencies flow strictly inward. The `core/` folder represents the pure domain layer. It must remain 100% framework-agnostic and driver-agnostic. 
- **Zero Shell Imports:** Files inside `backend/src/core/` are forbidden from importing any modules from `routes/`, `db/`, or `hono`. They handle pure mathematical computations and rule validations.
- **The Tenancy Anchor:** Every data transaction must explicitly tie back to a structural `business_id` and an auditing `user_id`.
- **Mobile-Ready Dumb Services:** Every core business calculation, ledger processing handler, or validation check must be written as a "dumb", pure functional utility. 
- **Isolation of Side-Effects:** Core domain functions inside `backend/src/core/` are strictly prohibited from performing I/O operations (no direct database queries, no HTTP status manipulations, no framework specific typing). They must accept raw, structured data inputs (arrays, objects, primitives) and return plain JavaScript/TypeScript data structures. This ensures the entire core domain can be lifted and dropped into a future Mobile App ecosystem without modification.

## 5. Optimized Workspace Directory Map

```
personal-cfo/
├── docs/                        # System instructions and markdown guardrails
│   ├── 01_architecture.md
│   ├── 02_database_schema.md
│   ├── 03_backend_api.md
│   └── 04_frontend_ui.md
│
├── logs/                        # THE AGENT'S ACTIVITY LOGS (No code here)
│   ├── 2026-06-02_changelog.md  # Example: Today's active engineering entry
│   └── template_log.md          # The blueprint layout for the agent's log
│
├── backend/                     # Core API Server (Hono)
│   ├── src/
│   │   ├── core/                # THE BRAIN: Pure framework-less business logic
│   │   │   └── finance/
│   │   │       ├── metrics.ts   # Pure formulas (Média Produtiva, Daily Avg)
│   │   │       └── permissions.ts # Role boundary rules (Owner vs Staff)
│   │   ├── db/                  # Data Access Layer (SQL / Driver queries)
│   │   │   └── client.ts
│   │   ├── routes/              # Outer Shell: HTTP controllers & route validation
│   │   │   ├── ledgers.ts
│   │   │   └── business.ts
│   │   └── index.ts             # Server entry point & DB initialization
│   ├── package.json
│   └── tsconfig.json
│
frontend/                    # Web Client (Next.js)
│   ├── src/
│   │   ├── app/                 # Next.js App Router (Pages, layouts, routing)
│   │   │   ├── layout.tsx       # Global layout (Sidebar wrapping shell)
│   │   │   ├── page.tsx         # Root redirect to dashboard
│   │   │   ├── dashboard/       # Visão Geral (Analytic Cards & Runway Graph)
│   │   │   │   └── page.tsx
│   │   │   ├── ledgers/         # Lançamentos (Chronological Transaction Feed)
│   │   │   │   └── page.tsx
│   │   │   ├── categories/      # Categorias (Dynamic Classification Setup Matrix)
│   │   │   │   └── page.tsx
│   │   │   └── calendar/        # Calendário (Contextual Context Hub & Heatmap)
│   │   │       └── page.tsx
│   │   ├── components/          # Reusable UI elements (Sidebar, MetricCards, Feed)
│   │   ├── services/            # API clients connecting to Hono (RPC/fetch)
│   │   ├── styles/              # Global Tailwind styles
│   │   └── types/               # Frontend-specific TypeScript interfaces
│   ├── next.config.ts
│   ├── tailwind.config.ts
│   └── package.json
│
├── scripts/                     # Administrative & Data Engineering Pipeline
│   ├── requirements.txt
│   └── seed_historical_data.py  # Python/Pandas spreadsheet ETL migration tool
│
├── .env                         # Environment variables (Local secrets - NEVER COMMIT)
├── .env.example                 # Template for environment variables
├── package.json                 # Root monorepo/workspace manager (optional)
└── README.md
```
## 6. Standardized API Error Contract

- Every HTTP error returned by the Hono API must strictly adhere to a standardized JSON payload structure: `{ "error": { "code": "STRING_CODE", "message": "Human readable description", "details": {} } }` to ensure predictable frontend parsing.

## 7. Local Development Infrastructure (Docker Compose)

The local development environment is fully containerized to ensure isolation within WSL2. It mirrors the 'Amelia' stack philosophy using Docker profiles:

- **Local Database Layer:** Managed via the Supabase CLI, spinning up local Docker containers for PostgreSQL.
- **Service Orchestration:** A root-level `docker-compose.yml` manages the `dev` profile to build and run the Hono API and Next.js web application simultaneously with hot-reloading active.
- **Service Connectivity:**
  - The Hono backend connects to the local Supabase PostgreSQL container using the internal Docker host network loop.
  - The Next.js frontend interacts directly with the Hono API over local ports.