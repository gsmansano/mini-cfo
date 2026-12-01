# Decisions

Reasons and history. Newest last. Not imported at startup; read when asked.

## Decided
Dates marked "before 2026-08-26" are reconstructed from the old rules files; the original dates are in `.agents/logs/`.

- before 2026-08-26 **Pure `core/` domain layer.** Finance logic takes plain data and does no I/O, so it can be reused in a future mobile app and tested in isolation.
- before 2026-08-26 **Code in English, UI in PT-BR.** Keeps the codebase consistent while the product serves Brazilian owners.
- before 2026-08-26 **No comments in source files.** Explanations go in chat summaries and logs.
- before 2026-08-26 **Domain-agnostic schema and API.** No vertical jargon, so the engine can serve any micro-business.
- before 2026-08-26 **Fake identity through headers and `.env` UUIDs.** Real auth is out of scope for the MVP and would block early work.
- before 2026-08-26 **Staff entries start `pending`; only owners approve.** Protects the numbers from unreviewed data; only approved, non-deleted rows count in metrics.
- before 2026-08-26 **Single unified cash pool.** Multi-wallet and bank sync are out of scope (see `product_scope.md`).
- before 2026-08-26 **Design tokens and primitives only.** Pages use `TOKENS`, `<Card>` and `<Button>` so styling cannot leak into layouts.
- before 2026-08-26 **Local Docker stack, Supabase-compatible Postgres.** Isolated dev in WSL2, easy to move to Supabase later.
- 2026-08-26 **Documentation and logs are tracked in git.** Rules, docs and history stay in sync across environments.
- 2026-12-01 **Adopted the `_starter` structure.** The owner wants one documentation standard across projects: `CLAUDE.md`, `.docs/`, `.agents/logs/`, `/catchup` and `/wrap`. Feature branch → PR → squash merge replaces committing on `main`; `.docs/`, `.agents/` and `.claude/` stay tracked.
- 2026-12-01 **Old logs kept as history, renamed only.** `.logs/*_changelog.md` became `.agents/logs/YYYY-MM-DD.md`; contents keep the old format and are never edited.
- 2026-12-01 **Removed `00-workflow.md` and `milestones.md`.** The workflow now lives in `CLAUDE.md` and `/wrap`; the roadmap was migrated into `BACKLOG.md`.
- 2026-12-01 **Moved the old rules 02 to 04 into `.docs/`.** `02-frontend.md`, `03-backend.md` and `04-database.md` became `spec_frontend.md`, `spec_backend.md` and `schema.dbml`; `.agents/rules/` no longer exists. Duplicated rules were dropped from the specs, which now carry `[built]`/`[target]`-style notes where the code differs. Navigation target is the five-item sidebar (Visão Geral, Lançamentos, Categorias, Calendário, Configurações).
- 2026-12-01 **Removed `01-architecture.md`.** Its rules are already in `CLAUDE.md` and `ARCHITECTURE.md`; its directory map was stale and the tree is discoverable from the code.
- 2026-12-01 **Product direction.** Goals in order: portfolio project, the owner's mother's clinic, then maybe a business. The product is an automated ledger notebook with five screens (quick entry, calendar, dashboard, ledger, review). Staff see only quick entry. This supersedes the five-item sidebar entry above. Approval is day-1 with three roles (staff, owner, admin).
- 2026-12-01 **Dashboard numbers are settings, not formulas.** Measure, flow, period and optional category filter feed one generic `core/` function. Presets are fixed for everyone first; user-built numbers later. The old average formulas (Sunday and closed-day logic) are dropped.
- 2026-12-01 **Auth is a Phase 2 requirement.** Header identity stays until the core works; real auth, tenant isolation and backups come before the clinic uses it.
- 2026-12-01 **Three roles: staff, owner, admin.** Viewer (accountant) deferred; `viewer` stays valid in `memberships.role`. Staff see only quick entry; the owner has a fifth Review screen with a red `(!)` for pending entries.
- 2026-12-01 **Spreadsheet import deferred.** First imports are manual; the script is written from real samples if this becomes a business.

## Open
- Final product name ("name tbc").
- Calendar day notes or tags, and the future of `business_calendar_context`.
- Whether `admin` is a stored role.
- Approval flow validation with real business owners.

## Ideas (not decided)
From the old schema roadmap:
- Soft delete for `businesses` (tenant-level).
- Multi-currency (`base_currency`, default BRL).
- Extract `payment_method` into its own dimension table.
- Table for Open Finance sync statuses and tokens (outside current scope).
