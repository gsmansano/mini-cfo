# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@.docs/IN_DEVELOPMENT.md
@.docs/ARCHITECTURE.md

<!-- Nota: IN_DEVELOPMENT.md e ARCHITECTURE.md são importados inteiros a cada sessão. Fique de olho no tamanho; se crescerem demais, troque o @import por um caminho simples e deixe o /catchup fazer a leitura. BACKLOG.md e DECISIONS.md NÃO são importados: leia só quando pedido. -->

## Start of every session

Work from the project root. The project commands `/catchup` and `/wrap` live in `.claude/commands/`. `IN_DEVELOPMENT.md` (work in flight, repo state, active risks) and `ARCHITECTURE.md` (project-wide architecture and rules) are imported above; run `/catchup` for a report. Order of work: `.docs/ROADMAP.md` (the only plan; read when picking the next task). Read only when asked: `.docs/BACKLOG.md` (items outside the roadmap) and `.docs/DECISIONS.md` (reasons and history). Other docs, read when the task touches them: `.docs/product_scope.md` (scope boundary contract), `.docs/spec_frontend.md` (UI spec and design tokens), `.docs/spec_backend.md` (metric formulas and RBAC), `.docs/schema.dbml` (DBML schema). Session history: `.agents/logs/`.

## Project

Ellie (named 2026-12-06; the repo keeps `personal-cfo`): a minimalist web app for micro-business owners to see daily cash flow yield and upcoming fixed expenses, with a staff-entry approval layer ("Dual-Layer Action Engine"). npm workspaces monorepo, single git repo: `backend/` (Hono, Node, TypeScript), `frontend/` (Next.js 14, Tailwind, TypeScript), `supabase/` (migrations), `scripts/` (Python seed). PostgreSQL via local Docker, Supabase-compatible.

## Hard rules

- **Never commit to `main`.** Check the branch first and switch to a feature branch if needed. Do not `git add` or commit until I have reviewed; after an approved commit, run `/wrap` (or note it for the end-of-session `/wrap`). `/wrap` is the only place that writes `.agents/logs/` entries; never edit existing entries.
- **Work one coherent task at a time** (it can span several files), then stop and wait for review before any commit.
- **Tests when relevant, not everywhere.** Write tests where they earn their place: user input and output (validation, API responses), security (tenancy, roles, injection) and performance. Skip tests for wiring, styling and trivial code. `npm test` and `npm run build -w backend` must pass before stopping for review.
- **Ask before touching:** `supabase/migrations/`, `backend/src/middleware/auth.ts` (session cookie, role resolution and the demo switch), `scripts/seed_historical_data.py` and `db:reset` (purges the database), `docker-compose.yml`, and anything that changes the approval (`pending`/`approved`/`rejected`) lifecycle.
- **Secrets and data:** never read, print or commit `.env` values, secrets or tokens. Never put real financial or personal data in logs, commits, docs, tests or chat; the gitignore already blocks `*.csv`, `*.xlsx` and `*.jsonl` for this reason. Production data writes are manual and need my explicit approval.
- When docs and code disagree, the code is the truth; flag the contradiction instead of silently fixing it.

## Git

- Commits: Conventional Commits, English, lowercase, concise (`feat(api): add rate limiting`).
- Git flow: feature branch → PR → squash merge to `main`; hotfixes use the same flow. Keep branches few: work continues on one feature branch across tasks, and the owner opens or merges the PR when they choose. The PR description says what changed and why.

## Commands

Run from the repo root. `make help` lists everything.

- Install: `make install` (`npm install`, all workspaces). Env: `cp .env.example .env`.
- Dev stack (Docker, hot reload): `make dev` (db + api + web). Parts: `make dev-db`, `make dev-api`, `make dev-web`, `make dev+` (api + web). Stop: `make down`.
- Reset and seed DB: `make db-reset` (purges the database, runs migrations, runs the Python seed using `.venv`).
- Fake demo data: `make demo-seed` adds about 15 months of fake entries (plus two months ahead) to the dev business, tagged `source = 'demo'`; `make demo-clear` removes only those. `BUSINESS=<id>` targets another demo business (it refuses a non-demo business and needs an owner and a staff login); running it on the live database needs my approval.
- Logins: `.venv/bin/python3 scripts/manage_users.py` (`add-business`, `add-user`, `reset-password`, `list` (`--ids`), `set-demo`; superuser, local database unless `DB_*` says otherwise). Fake dev logins: `dono` / `dono-local`, `equipe` / `equipe-local`.
- Logs: `make logs`.
- Build: `npm run build -w backend` (`tsc`), `npm run build -w frontend` (`next build`).
- Lint: `npm run lint -w frontend` (`next lint`). No backend lint.
- Tests: `npm test` (Vitest, `vitest run` in `backend/` then `frontend/`), no database needed. `npm run test:db` runs the database tests (`*.db.test.ts`) against the local database; start it first with `make dev-db`. Test files sit next to the code and are excluded from the `tsc` build.
- API runs on port 8000.

## Architecture

See `.docs/ARCHITECTURE.md` (imported above).

## Conventions

- Code, identifiers, DB columns, routes: 100% English. UI copy: PT-BR, warm and professional.
- No comments inside source code files. Explain changes in the chat summary, not in the code.
- Keep modules, components and route controllers small, decoupled and reusable.
- Domain-agnostic core: never hardcode vertical jargon ("vet", "clinic", "consultation") into schema, core or generic API.
- Frontend styling goes only through the `TOKENS` dictionary and the `<Card>` / `<Button>` primitives in `frontend/src/design-system/`. No raw Tailwind strings in page layouts.
- API errors always use `{ "error": { "code", "message", "details" } }` (`backend/src/utils/errors.ts`).

## Known debt

See `.docs/BACKLOG.md` (read only when asked). Active risks are listed in `.docs/IN_DEVELOPMENT.md`.
