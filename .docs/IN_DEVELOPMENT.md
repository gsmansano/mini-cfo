# In development

Updated: 2026-12-01. Work in flight only; loaded every session, keep it short.
Plan: `ROADMAP.md` (17 steps to MVP, then handover). Backlog: `BACKLOG.md` (read only when asked).

## In progress
- Roadmap to MVP approved (`ROADMAP.md`). Docs aligned to its decisions: roles owner and staff, `admin` retired until after validation, final review, soft deletes, RLS in the MVP, calendar and category management after handover, stack chosen before RLS, quick entry mobile first, staff never change approved entries (no auto-approve), version-checked review, entry history. Backlog trimmed to items outside the roadmap. Docs reviewed for consistency; ready to start step 1. Work stays on `docs/adopt-starter-structure`; no PR for now.

## Next up (max 3)
- Step 1: local setup from a clean clone (`.env.example`, DB port, ESLint; seed changes need approval).
- Step 2: Vitest for `backend/src/core/`.
- Step 3: safe ledger writes (Zod, fixed column list).

## Blocked
- None.

## Done recently
- 2026-12-01: auto-approve dropped; staff-edit lock, version-checked review and `ledger_entry_history` added to the roadmap (steps 4 and 6); final docs consistency pass.
- 2026-12-01: full code audit (`bbd0c04`); `ROADMAP.md` written and approved; backlog trimmed to items outside the roadmap; ARCHITECTURE, product scope, specs, DECISIONS and `/wrap` updated (RLS, delete rights, admin retired, four-screen MVP, stack before RLS, mobile-first entry).
- 2026-12-01: docs reviewed against the code; rules 02-04 moved to `.docs/spec_*.md` and `schema.dbml`; product direction defined (`939102e`, `e70eb14`).

## Repo state
- Branch `docs/adopt-starter-structure`, pushed to `origin`, based on `main` at `854adda`; `main` is untouched. This wrap's changes and log `-5` are committed together on top of `bbd0c04`.
- Latest log: `.agents/logs/2026-12-01-5.md`.

## Active risks
- `POST /ledgers` builds column names from the request body (injection risk), and nothing isolates tenants (no RLS, unscoped queries). Fixed in steps 3, 4 and 6; do not build screens on the ledger API before then.
- The API connects to Postgres as superuser, which bypasses RLS; step 6 switches it to an `app` role.
- No tests are wired (only an ad hoc `core/run_tests.ts`), and identity is header-based until Phase 2.
