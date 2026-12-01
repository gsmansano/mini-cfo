# In development

Updated: 2026-12-01. Work in flight only; loaded every session, keep it short.
Plan: `ROADMAP.md` (17 steps to MVP, then handover). Backlog: `BACKLOG.md` (read only when asked).

## In progress
- Stage A steps 1 to 4 done; one PR from `feat/api-tenancy-roles` to `main`, merged when the owner chooses.

## Next up (max 3)
- Step 5: choose the handover stack (hosting and auth, docs only; the owner approves a one-page choice).
- Step 6: row-level security (ask: migration, `auth.ts`, `docker-compose.yml`).
- Step 7: frontend plumbing (API client, role state, input primitives).

## Blocked
- None.

## Done recently
- 2026-12-01: step 4, queries filtered by business, `admin` retired in code, staff 403 on `/metrics`, final version-checked review (404/409), one error format (`89cfd26`).
- 2026-12-01: step 3, strict Zod validation and a fixed column list for `POST /ledgers` (`b142e4b`); "tests when relevant" rule added to CLAUDE.md.
- 2026-12-01: steps 1 and 2, clean-clone local setup with seed fixes, Vitest wired (`56e3b8d`, `f61eddb`); docs PR #1 merged to `main` (`caa3ea3`).

## Repo state
- `main` at `caa3ea3` (PR #1 merged with a merge commit, not squash). Current branch `feat/api-tenancy-roles` holds steps 1 to 4 and this wrap; the intermediate step branches were deleted.
- This wrap's files are committed on the same branch.
- Latest log: `.agents/logs/2026-12-01-6.md`.

## Active risks
- The API connects to Postgres as superuser and there is no RLS yet; isolation relies only on the query filters until step 6.
- Identity is header-based and spoofable until Phase 2.
- Nothing loads `.env`; the code defaults apply (BACKLOG DEV-ENV).
