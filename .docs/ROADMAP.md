# Roadmap to MVP

Drafted 2026-12-01 from a full read of the code against `product_scope.md`, `spec_backend.md`, `spec_frontend.md` and `schema.dbml`. Approved by the owner 2026-12-01. This is the only plan: work items live here as steps; `BACKLOG.md` holds only what is outside this roadmap.

## North star
Staff enter every transaction in seconds without breaking anything, the owner approves them, and the owner sees the numbers that matter. Each business sees only its own data.

**Expected scale:** the clinic first, then possibly around ten small local businesses on free-tier hosting for a long time. Multi-tenant isolation (RLS) is therefore required, but nothing needs to scale beyond that.

**MVP:** five screens (quick entry, review, ledger, calendar, dashboard), approval flow, preset dashboard, validated entry, tenant isolation enforced by the API and by Postgres row-level security, running locally on fake identity. It is the smallest app the clinic can use daily. **Handover** (real auth, hosting, backups) follows right after, then the post-MVP screens.

**Rules of the road**
- Work on the next step only. Anything else goes to `BACKLOG.md`, not into the branch.
- A step is done when its "Done when" works against the real API and database, not when the code exists. Mark finished steps `[done YYYY-MM-DD]`.
- Steps marked **(ask)** touch an area in CLAUDE.md "Ask before touching"; the owner approves the specific change before it is made.

## Decisions (2026-12-01)
1. Stage order below is approved.
2. Roles in the MVP: `owner` and `staff`; `viewer` stays valid in the schema but unused. The `admin` role is retired: no platform admin until after validation. Repairs go through pgAdmin (superuser, bypasses RLS) or an owner account. A dedicated admin console is built only if the project becomes a business.
3. Review: only `pending` → `approved` or `rejected`, and the decision is final.
4. Edit and delete: staff edit or delete only their own `pending` entries; the owner edits or deletes any entry of their business; an owner edit keeps the entry `approved`.
5. Deletes are soft (`deleted_at`, `deleted_by_user_id`); the API's database role has no `DELETE` grant on business data.
6. Tenant isolation is enforced twice: every query filters by `business_id`, and Postgres RLS (enabled and forced) blocks other businesses' rows even when a query forgets to. Until real auth, identity comes from spoofable headers, so RLS guards against our own bugs; with real auth it guards between businesses.
7. Category management moves after the MVP (the calendar moved back into the MVP on 2026-12-02, step 12b). Each business's categories are seeded by hand (pgAdmin or a seed) from its spreadsheet until the category screen exists.
8. The hosting and auth stack is chosen before RLS is built (step 5), because it decides where request identity comes from.
9. **Staff never change an approved entry**, under any setting; only the owner can. There is no auto-approve: every staff entry is reviewed. Approval is version-checked: the owner approves the exact version they saw, and the API refuses with 409 if the entry changed since. Every change to an entry keeps its old values in a history table filled by a database trigger.

## Where we are (audited)

| Area | Reality |
|---|---|
| Schema | Six tables and category staging. Sound. Missing: fixed-expense flag, RLS. |
| Core | `metrics.ts`, `productive_average.ts`, `permissions.ts`: small and pure, but the old formula set, to be replaced. No test runner. |
| API | `GET /categories`, `GET /ledgers` (pending queue only), `POST /ledgers`, `PATCH /ledgers/:id/review`, `GET /metrics`. Connects to Postgres as the `postgres` superuser. |
| Frontend | Design system, theme and sidebar are real. **No screen calls the API**: the three `mockpages/` use hardcoded arrays, and the three hooks are unused. No input primitives, no API client, no role state. |
| Build | Backend and frontend type-check cleanly. No ESLint config, so `next lint` would prompt on first run. |

### Defects to fix before building on top
1. **`POST /ledgers` builds SQL column names from the request body keys** (`insertLedgerEntry`). This is an injection risk, and a client can set any column. Amount, type, date and category are not validated, including that the category belongs to the same business.
2. **No tenant isolation:** no RLS anywhere, and no `business_id` filter on `fetchLedgerEntries`, `fetchPendingLedgers`, `fetchCalendarExceptions` or `updateLedgerApproval`. An owner can approve another business's entry by id.
3. **Review accepts any state change:** an unknown id returns 200 with an empty body, and an entry can flip from rejected to approved.
4. **`/metrics` has no role check** (staff can read it), and its numbers are wrong for the product. Every outflow counts as fixed burn, and "liquidity" is year-to-date net rather than cash.
5. **Categories:** `fetchCategories` ignores `deleted_at` and `approval_status`, and the seed inserts every category as `pending`. Once the filter is fixed, the picker will be empty unless the seed is fixed too.
6. **Local setup drift:** `.env.example` names variables the code doesn't read (`DATABASE_URL`, `OWNER_USER_ID`, `STAFF_USER_ID`, while the code reads `DB_*` and `MOCK_USER_*_ID`), and its user UUIDs are not valid UUIDs and don't match the seed. `db/client.ts` defaults to port 54322 outside Docker, but Docker exposes 5432.
7. Smaller items: ledger routes return bare `{ error }`; `auth.ts` has an inline comment; amounts are JS floats from Postgres `decimal`; pg `date` columns become JS `Date` and are re-stringified (a timezone trap); mock pages use raw Tailwind and vertical jargon.

### Docs vs code contradictions (flagged, not fixed; fix in step 1)
- `spec_frontend.md` mentions system fallback categories ("Entrada Geral", "Saída Geral"). They don't exist in the schema or the seed.
- `ARCHITECTURE.md` mentions Supabase CLI migrations. Locally, migrations run through Postgres `docker-entrypoint-initdb.d`.

## The path, step by step
No time estimates on steps (owner's choice, 2026-12-02).

### Stage A: Solid ground (backend only, nothing visible)
1. **Local setup that works from a clean clone** [done 2026-12-01]. Align `.env.example` with the variables the code reads and with the seed's UUIDs; fix the DB port default; add an ESLint config; fix the two docs contradictions above and the README (seed roles, "Core Features" that read as fully built). Seed: categories inserted as `approved`, the developer's membership becomes `owner` instead of `admin` **(ask: seed)**.
   *Done when:* `make db-reset && make dev` on a fresh checkout serves the API and the web app with no manual fixes.
2. **Test runner** [done 2026-12-01]. Vitest for `backend/src/core/`, `npm test` at the root, port `run_tests.ts` into real tests, delete it.
   *Done when:* `npm test` passes and fails on a broken formula.
3. **Safe ledger writes** [done 2026-12-01]. Zod schema for `POST /ledgers` with an explicit field list. `insertLedgerEntry` takes typed fields and a fixed column list. Amount > 0, valid dates, `entry_type` matches the category's `direction`, and the category belongs to the caller's business and is active.
   *Done when:* an unknown field, a negative amount or a foreign category returns 400 in the standard error format.
4. **Tenancy, roles and errors in the API** [done 2026-12-01]. Every query takes `businessId`. `permissions.ts` drops `admin`. Staff get 403 on `/metrics` and ledger reads. Review acts only on a `pending` entry of the same business, and only on the version the owner saw (the request carries the entry's `updated_at`); it returns 404 or 409 otherwise **(ask: approval lifecycle)**. All errors use `createError`. `fetchCategories` filters `deleted_at` and `approval_status`.
   *Done when:* a cross-business id returns 404, staff get 403 on `/metrics`, and reviewing a non-pending entry or a changed version returns 409.
5. **Choose the handover stack** (docs only) [done 2026-12-01: Supabase and Cloudflare, see DECISIONS]. Pick hosting for the database, API and web app on free tiers that fit about ten small businesses (check inactivity pausing and backup options), and the auth provider. Write down how a verified login becomes the request identity that RLS reads. Record it in `DECISIONS.md` and `ARCHITECTURE.md`.
   *Done when:* the owner approves a one-page choice, and step 6's identity design follows from it.
6. **Row-level security** [done 2026-12-01] **(ask: migration, `auth.ts`, `docker-compose.yml` if needed)**. One migration: a non-superuser `app` database role with no `DELETE` grant on business data; RLS enabled and forced on `businesses`, `memberships`, `financial_categories`, `ledger_entries` and `business_calendar_context`; helper functions that read the request identity in the way step 5 decided; a `ledger_entry_history` table filled by an `UPDATE` trigger with the old values, who changed them and when (readable by the owner, writable only by the trigger). Policies: members read only their business; staff insert and read only their own entries and change only their own `pending` ones; owners read and change everything in their business; viewers read only. The API runs each request in a transaction that sets the identity first, and connects as the `app` role. Integration tests run against the local database.
   *Done when:* with the identity of business A, a raw `SELECT * FROM ledger_entries` without any `WHERE` returns only business A's rows, a hard `DELETE` fails, a staff `UPDATE` of an approved entry fails, any update leaves a history row, and these checks run in `npm test`.

### Stage B: The entry loop (first real slice)
7. **Frontend plumbing** [done 2026-12-02]. An API client with the base URL from env, identity headers and error-contract parsing. Role state plus the dev Role Switcher (`owner`, `staff`). pt-BR money and date formatting. `Input`, `Select` and `Field` primitives in `design-system/`.
8. **App shell** [done 2026-12-02]. Real English routes (`/entry`, `/review`, `/ledger`, `/dashboard`), sidebar filtered by role, staff redirected to `/entry`, `mockpages/` deleted (including Analítico). On a phone, navigation collapses so `/entry` fills the screen.
9. **Quick entry screen, mobile first** [done 2026-12-02; pulled forward from step 11: `GET /ledgers/mine`, `PATCH /ledgers/:id`, `DELETE /ledgers/:id` (soft)]. Designed for a phone at the counter first, then widened for desktop: one column, large touch targets, numeric keyboard for the amount, no horizontal scrolling. Today's date by default, category picker filtered by type, amount in BRL, validation messages, visible confirmation, the user's last few entries shown below with edit or undo while still `pending`.
10. **Review screen** [done 2026-12-02; includes inline edit]. Real pending queue with approve and reject, and a red `(!)` in the sidebar while anything is pending.
    *Stage B done when:* on a phone browser as staff, add three entries; switch to owner, approve one and reject one; reload and the state persists. [checked by the owner 2026-12-02]
10a. **Possible-duplicate warning** [done 2026-12-02; the owner saw the quick entry warning live; the review flag is covered by database tests and a live API check] (added 2026-12-02; reworked the same day with the owner) **(ask: migration, approved)**. One matcher, two places. A match is another live, non-rejected entry with the same amount, type, date and category; for inflows the description must also match, compared without case, accents or extra spaces and with typo tolerance (Levenshtein distance up to 1 for short texts and up to 2 for longer ones; texts of 3 characters or fewer must be equal), because sales repeat at the same price; outflows ignore the description, because one bill is often worded two ways. Quick entry checks new entries against what the caller may read (staff their own, owner the whole business) and asks "Salvar mesmo assim?" with the true count, never blocking. The review queue flags each pending entry that matches any entry of the business, so the owner catches staff duplicates of the owner's or others' entries; RLS is unchanged. Migration: `unaccent` and `fuzzystrmatch` in an `extensions` schema, plus `app.normalize_description` and `app.descriptions_match`. Also on quick entry: "Seus últimos lançamentos" starts collapsed and opens with one tap (minimalism over the extra tap for undo; owner decision 2026-12-02).
    *Done when:* entering the same amount, type, date and category twice (and, for an inflow, the same description give or take case, accents or a typo) shows the warning and confirming saves; a staff entry that repeats an owner entry shows the amber flag on Revisão; the recent list is closed on load and opens on tap.

### Stage C: Ledger and calendar (find and fix mistakes, see the days)
11. **Ledger API** [done 2026-12-02; the review queue moved to `GET /ledgers/pending`; the optional restore was not built]. `GET /ledgers` with pagination and filters (date range, text, category, type, status); `PATCH /ledgers/:id` to edit; `DELETE /ledgers/:id` as a soft delete that sets `deleted_at` and `deleted_by_user_id`. Edit and delete rights per decision 4. Optional: owner restore of a deleted entry.
12. **Ledger screen** [built 2026-12-02, awaiting the owner's review and live check] (audit view added 2026-12-02) **(ask: migration, approved)**. The full list of every entry, owner only, designed for a PC first: notebook-style lines with the basic info, search and filters (including a single day), pagination, edit and delete with a confirmation. "Edit" in the review screen reuses this. At the top, a "Ver detalhes" switch (eye icon, remembered on the device) turns on a simple audit view so the owner can work out what happened in a past month and why numbers do not match: each line gains a small second line with when it was created and last changed, who created it, who last changed it, and who approved or rejected it and when; deleted entries appear too, crossed out, with who deleted them and when. Off, the screen shows only the basic info and no deleted entries. The API returns the audit fields with every owner list row; deleted rows come only with an `include_deleted` option. Names need the API role to read `users` (today it cannot): a column-limited grant (`id`, `full_name`) and an RLS policy limited to members of the caller's business. Staff sharing a login show as that login's name. The calendar (12b) shows the simple lines only. Not in this step: per-entry change history and restoring a deleted entry (BACKLOG AUD-01, AUD-02).
    *Done when:* find an entry by text and date range, correct its amount, delete another; the deleted one disappears from the ledger and the dashboard; with "Ver detalhes" on, the deleted one shows crossed out with who deleted it, and the corrected one shows who changed it and when.
12a. **Future and unpaid entries** (added 2026-12-02; before Stage D so the metric engine knows paid from unpaid). Revenue and spending alike: a "not paid yet" option in quick entry (unpaid as an empty `payment_date`, to be confirmed before building), future dates allowed, an upcoming list (bills due, money expected) and a one-tap "mark as paid". Decide whether cash numbers count only paid entries. The owner sees this as an enormous time saver for bills.
    *Done when:* a bill entered for next week as unpaid shows in the upcoming list, does not count as paid cash, and "mark as paid" moves it.
12b. **Calendar screen** (added 2026-12-02, moved into the MVP from after-MVP; owner only; one of the biggest steps, designed for a PC screen first). Month grid by default with each day's in and out totals, plus day and year views (no week view); previous and next buttons, a "today" button and a quick jump to any day, month or year. Selecting a day shows its entries as notebook-style lines like the ledger (no table grid), with an add line at the bottom that reuses the quick entry form and its rules (`lib/entryForm.ts`), with the date set to that day; past and future days alike, unpaid on future days through step 12a. Edit and delete reuse the ledger's. Data comes from step 11's date-range filter; a per-day totals route only if the month grid needs it. Staff get no calendar: they change the date on quick entry. The future of `business_calendar_context` stays in BACKLOG CAL-01.
    *Done when:* as owner, jump to a past month, open a day, see its entries, add one from that day's add line, and see it in the day's totals and in the ledger; a future day accepts an unpaid entry.

### Stage D: Dashboard (the owner's payoff)
13. **Clinic spreadsheet session** (input, not code). Real categories (to seed by hand), which ones are fixed, and which numbers the owner actually checks.
14. **Fixed-expense flag** **(ask: migration)**. Boolean on `financial_categories`, backfilled from `macro_group = 'Despesas Fixas'`; the seed updated to match.
15. **Metric engine**. One pure `core/` function (measure × flow × period × optional filter) working in integer cents, plus the preset list, fully tested. `/metrics` serves the presets by period. Delete the old formulas and `productive_average.ts`.
16. **Dashboard screen**. Preset cards and a period selector; reconcile the card list in `product_scope.md` and `spec_frontend.md`.
    *Done when:* every preset matches a hand calculation on the seed data.

### Stage E: MVP check
17. **MVP dry run**. A full staff and owner day on a seeded dataset with two businesses (isolation check included), on desktop and a phone browser; fix only what blocks.

**MVP reached after step 17.**

## After the MVP, in order
1. **Handover** (makes the clinic pilot real): real auth wired into the RLS identity helpers (ask: `auth.ts`), hosting on the stack from step 5 (Supabase, Cloudflare), keep-alive (a Worker cron and a startup script on the owner's PC, each running a real query daily), an encrypted `pg_dump` backup from the PC script, the clinic's categories and a manual import of its spreadsheet history.
2. **Recurring entries** (added 2026-12-02; ideally before the clinic relies on the app) **(ask: migration)**. Revenue and spending alike (rent, salaries, subscriptions, monthly plans): define once (amount, category, day of month, start and optional end) and get the expected future entries as unpaid, built on step 12a. Decide generate-ahead vs generate-on-read, and how editing a template affects entries already generated.
3. **Category management**: the owner creates, edits and archives categories and sets the fixed flag.
4. The rest lives in `BACKLOG.md` (polish, viewer role, admin console).
