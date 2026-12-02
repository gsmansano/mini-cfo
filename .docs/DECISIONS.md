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
- 2026-12-01 **`ROADMAP.md` is the only plan.** A full code audit showed the backlog notes were unreliable and scattered; one ordered list of steps with "Done when" checks keeps work from drifting. `BACKLOG.md` holds only what is outside the roadmap, and `/wrap` marks steps done instead of scoring items. Supersedes the 1–4 scoring and the "roadmap migrated into BACKLOG" note above.
- 2026-12-01 **Expected scale: around ten small local businesses on free tiers.** The project may stay very small for a long time; this justifies strict tenant isolation but nothing beyond it.
- 2026-12-01 **Two roles in the MVP; `admin` retired.** Supersedes "three roles". Staff and owner; viewer deferred. A membership-level admin cannot cleanly span businesses, and the clinic stage does not need one: repairs go through pgAdmin or an owner account. A platform admin console is built only if it becomes a business.
- 2026-12-01 **Tenant isolation with Postgres RLS in the MVP.** Every query filters by `business_id`, and RLS (enabled and forced) blocks other businesses' rows even when a query forgets to. The API connects as a non-superuser `app` role without `DELETE` and sets the request identity per transaction; policies read it through helper functions so real auth can replace the source. Until real auth, identity is spoofable, so RLS guards against bugs first.
- 2026-12-01 **Hosting and auth stack chosen before RLS is built.** The stack decides where request identity comes from; choosing it first avoids rewriting the policies.
- 2026-12-01 **Review is final; edits and deletes have owners.** Review moves `pending` to `approved` or `rejected` once. Staff edit or delete only their own pending entries; the owner edits or deletes any entry of their business, and an owner edit stays approved. Deletes are soft, keeping who and when.
- 2026-12-01 **Smaller MVP: four screens.** Quick entry, review, ledger, dashboard. Calendar and category management move after handover; the ledger's date filter covers "what happened on day X", and categories are seeded by hand. Gets the clinic a usable app sooner. Supersedes "five screens" for the MVP (the product still has five).
- 2026-12-01 **Quick entry is mobile first.** Staff will most likely enter on a phone at the counter.
- 2026-12-01 **Staff never change approved entries; no auto-approve.** Letting staff edit after approval would let them enter something plausible, wait for approval, then change it and corrupt the numbers. Auto-approve removes review entirely, which is a different trust promise, so it is dropped for now (BACKLOG APR-01). Review is version-checked so the owner approves exactly what they saw, and a trigger-fed `ledger_entry_history` keeps the old values of every change, owner edits included.
- 2026-12-01 **Tests when relevant.** Tests cover user input and output, security (tenancy, roles, injection) and performance, not wiring, styling or trivial code. `npm test` and the backend build must pass before review. Route tests mock `db/client`, so they run without Docker.
- 2026-12-01 **IDs validated with `z.guid()`.** Zod 4's `z.uuid()` enforces RFC version bits and rejects the seed's IDs, which Postgres accepts.
- 2026-12-01 **Review version compared to the millisecond.** Postgres keeps microseconds but JSON dates carry milliseconds, so the review compares `date_trunc('milliseconds', updated_at)`. Two edits in the same millisecond would look like one version; accepted.
- 2026-12-01 **Few branches, PR when it suits.** One person works on the project, so work stays on one feature branch across roadmap steps and goes to `main` in a PR whenever the owner chooses. Steps 1 to 4 were first split into four stacked branches; they were folded into one PR from `feat/api-tenancy-roles`.
- 2026-12-01 **Handover stack: Supabase and Cloudflare.** Supabase free plan for Postgres and Auth (one vendor for data and login, migrations already compatible); Cloudflare Workers free plan for the API and web app (commercial use allowed, Hono runs natively). Rejected: Vercel Hobby (non-commercial only), Render free (sleeps, not for production), Neon with Clerk or Better Auth (pause-proof, but more vendors or more auth code than a possibly personal project needs). The request identity is a verified Supabase token turned into transaction-local `set_config`, so RLS policies stay provider-independent.
- 2026-12-01 **Living with free-plan pausing.** Free Supabase projects pause after a week without activity (data kept, warning email first, restorable), and the clinic may only use the app one to three times a month. A Worker cron and a startup script on the owner's PC each run a real query daily; the PC script also takes an encrypted `pg_dump` outside the repo, since the free plan has no backups. Supabase Pro ($25/month) is the upgrade when a business pays: no pausing and daily backups, no code change.
- 2026-12-01 **RLS identity through one transaction per request.** The auth middleware opens a transaction, sets `app.user_id` and `app.business_id` with transaction-local `set_config`, and carries the connection with `AsyncLocalStorage`, so query functions keep their signatures. Without an identity, the API role sees nothing.
- 2026-12-01 **Database tests run separately.** `npm test` needs no database; `npm run test:db` runs the RLS tests against the local database (owner's choice).
- 2026-12-02 **Dev identity by ID headers.** The frontend sends each mock role's fixed fake `X-Business-Id` and `X-User-Id`, and the API resolves the role from `memberships`, close to the Phase 2 shape (token plus business id). The `X-User-Role` fallback stays in the API but is unused.
- 2026-12-02 **Own-entry routes pulled into step 9.** Quick entry needs the user's recent entries with edit and undo, so `GET /ledgers/mine`, `PATCH /ledgers/:id` and soft `DELETE /ledgers/:id` were built then, with the rights of roadmap decision 4 and the same version check as review (owner's choice). Step 11 keeps only the owner's filtered list.
- 2026-12-02 **Quick entry defaults.** A fixed payment-method list (Pix, Dinheiro, Cartão de débito, Cartão de crédito, Boleto, Transferência; Pix by default) while the API keeps free text (owner's choice). Every entry is recorded as paid on its entry date until LED-FUT; a blank description falls back to the category name.
- 2026-12-02 **One to three users per business; entry authors not shown.** Most businesses will have a single user, and reception or sales staff may share one staff login, so the review screen does not show who made an entry and no migration is needed to expose `users`.
- 2026-12-02 **Future, unpaid and recurring entries are high priority after the MVP.** The owner sees them as an enormous time saver for bills; LED-FUT and LED-REC cover both revenue and spending and are tagged `next`. Timing relative to handover is TBD.
- 2026-12-02 **Roadmap additions approved.** Step 10a, a possible-duplicate warning on quick entry (warns, never blocks; no migration). Step 12a, future and unpaid entries, placed before Stage D because the metric engine must tell paid from unpaid. Recurring entries become after-MVP item 2, right after handover and ideally before the clinic relies on the app, because they need a migration and build on step 12a.
- 2026-12-02 **Quick entry is for entry first.** "Seus últimos lançamentos" starts collapsed and opens with one tap; the extra tap before an undo is accepted because minimalism comes first (owner's choice). Built with step 10a.
- 2026-12-02 **Calendar moved into the MVP (step 12b), owner only.** Supersedes roadmap decision 7 for the calendar. The owner wants to see a day's entries and add entries on any day, moving easily between days, months and years. A day's entries show as notebook-style lines (the "lines, not table grids" rule stands; the owner's "table" was only an illustration), with an add line that reuses the quick entry form and its rules with the date set. Day, month and year views; the week view is dropped. Placed after step 12a so future days can take unpaid entries. Staff get no calendar; they change the date on quick entry.
- 2026-12-02 **Phone for entry, PC for analysis.** Most entries will be made on a phone; the owner reviews the business's numbers (dashboard, graphs, calendar, ledger) on a PC. Those screens are designed for a PC first and only need to work on a phone. Roadmap items carry no time estimates (owner's choice).

## Open
- Final product name ("name tbc").
- Calendar day notes or tags, and the future of `business_calendar_context`.
- Approval flow validation with real business owners.

## Ideas (not decided)
From the old schema roadmap:
- Soft delete for `businesses` (tenant-level).
- Multi-currency (`base_currency`, default BRL).
- Extract `payment_method` into its own dimension table.
- Table for Open Finance sync statuses and tokens (outside current scope).
