# Product Scope

Approved by the owner 2026-12-01. Scope boundary contract. `[not built]` marks planned work; everything else is either built or described in `ARCHITECTURE.md`.

## Mission
An automated ledger notebook for very small businesses, with no nonsense: people type entries, and quick dashboards answer questions about the money. First real user: the owner's mother's clinic. The project is also a portfolio piece, so the foundation must be solid and modular even though the product is simple. Likely long-term shape: a handful (around ten) of small local businesses on free-tier hosting, so tenant isolation is required, but nothing needs to scale beyond that.

## Principles
- **One line is one row.** An entry may hold several lines (several categories, a split payment), as one row of the clinic's revenue sheet does, and each line is stored as its own row. No fixed row limits, no layouts that a typo or an extra line can break (the failure of the spreadsheet this replaces).
- **Fast, hard-to-break entry.** See "Entry quality" below.
- **Simple product, non-hardcoded foundation.** Dashboard numbers, categories and roles are data and settings, not code. Adding a metric or a locale must not be a refactor.
- **Domain-agnostic core.** No vertical vocabulary in schema, `core/` or generic API; business words live in user data.
- **Staff save the owner time; the owner stays in control.** Staff entries wait for approval.

## Roles
Two roles in the MVP. A read-only accountant (viewer) role is deferred.
- **Staff (operador):** quick entry only. Sees no other screen. Edits or deletes only their own entries while they are still pending.
- **Owner (dono):** everything in their own business. Reviews pending entries. Owner entries are approved on creation. Edits and deletes any entry of their business.
- **No platform admin before validation.** The developer fixes problems through pgAdmin or an owner account. A cross-business admin console is built only if the project becomes a business.

## Data boundaries
- Every user sees and changes only their own business's data. This is enforced by the API and by row-level security in the database.
- Review is final: a pending entry becomes approved or rejected once, and the owner approves exactly the version they saw.
- Every staff entry is reviewed (no auto-approve), and staff can never change an entry after it is approved. Only the owner can.
- Every change to an entry keeps the old values, who changed them and when.
- Deleting an entry hides it everywhere (ledger, calendar, dashboard) but keeps it in the database with who deleted it and when.

## Screens
1. **Quick entry** (owner and staff; the only staff screen): add an entry very fast. Defaults to today, category picker, amount and date validation.
2. **Calendar** (owner): a day's page of the notebook, to check what happened on any day (for example, last year's March) and add to it; month and year totals belong to the dashboard. A small month calendar with month and year dropdowns moves between days and marks days with entries or open items. A day's entries show as notebook-style lines, and the quick entry form at the bottom of the page has the date set. Designed for a PC screen first; it works on a phone but is not optimized for it. Staff have no calendar; they change the date on quick entry. [built: ROADMAP step 12b]
3. **Dashboard** (owner): the money of a chosen period at a glance: what came in and went out, what is still open or overdue, daily averages, fixed costs, one in-and-out chart, best and worst month, and where the money came from and went (by category, group, type and payment method). Starts from a fixed list of presets shared by everyone; user-built numbers come later. [built: ROADMAP step 16; card list in `spec_frontend.md`]
4. **Ledger** (owner): every entry as notebook-style text lines. Searchable and filterable. The owner edits and deletes entries here.
5. **Review** (owner): staff entries awaiting approval, with approve, edit and reject. The navigation shows a red alert icon while anything is pending. [open: owner to confirm this flow with real business owners]

## Dashboard model
A dashboard number is a small setting: measure (total, average per day, average per day with activity, count), flow (inflow, outflow, net), an optional grouping (day, week, month, year, weekday, category, category group, expense type, payment method) and an optional filter (paid or open, expense type, category), evaluated over a period (this week, month, quarter, year to date, last year, a given month or year, or a custom range). One generic `core/` function evaluates any setting over approved entries. [built: ROADMAP step 15]

Preset examples: revenue YTD, revenue this month, week or quarter, revenue last year, expenses in a given month of last year, average per day YTD, average per day this month, total YTD.

Built presets (step 15) follow the clinic's summary sheets: totals, daily and weekday averages, series, best and worst month, breakdowns by category, group, type and payment method, money to pay and to receive, overdue, and fixed costs. Runway is deferred until the app knows a starting balance; a calendar-based trend view is still planned.

Dropped: the closed-day and Sunday logic of the old productive average. "Average per day" is total divided by days in the period. A "productive" variant (days with revenue above zero) is optional.

## Future-dated and recurring entries
Entries can be dated in the future and unpaid, for revenue and spending alike, which powers upcoming bills, expected income and runway. Recurring entries (define once, generate the expected entries) and installments (one total paid in dated parts) come from one "Repete ou é pago em várias datas?" option on quick entry (named "parcelado" until 2026-12-06; "parcela" now means card installments only); each occurrence is a real open entry, and the ledger lists and ends them. [built 2026-12-05: recurring is owner only; staff may sell in installments, reviewed as one plan]

## Entry quality
Preventing bad input is a core requirement, not polish.
- Category chosen from a picker, never free text.
- Validated amount, date and entry type on every write (Zod on every route).
- One entry may hold several items and a split payment; the payment lines must add up to the items' total before saving. [not built: ROADMAP step 10b]
- Quick-add defaults (today's date, last-used category and payment method).
- Visible confirmation, and an easy undo or edit for just-entered rows (for staff, only while the entry is still pending). The recent-entries list on quick entry starts collapsed and opens with one tap: the screen is for entry first.
- No row limits per day, month or year.

## Phases
- **Phase 1, core MVP (local; fake identity until the lean login):** five screens (quick entry, review, ledger, calendar, dashboard), approval, preset dashboard, entry validation, tenant isolation (scoped queries plus row-level security). Quick entry is designed for phones first; the owner's analysis screens (dashboard, calendar, ledger) for a PC first. Category management (pulled forward 2026-12-05): each business creates, edits, deletes and restores its own categories and groups on the "Configurações" screen. Step-by-step plan: `ROADMAP.md`.
- **Phase 2, handover-ready (before the clinic uses it):** the hosting stack was chosen in Phase 1 (Supabase Postgres and Cloudflare, `DECISIONS.md`) and Phase 1 ends with a lean username-and-password login (third-party auth waits for validation); then backups, hosting on a free tier that can scale later, a manual import of the clinic's spreadsheet history.
- **After handover:** trial businesses: a few other small businesses try the app (category management was pulled into Phase 1 on 2026-12-05).

## Not now
- Automated spreadsheet or CSV import. First imports are done by hand; a script is written later from real samples. Keep `source` and `external_id` columns for it.
- Bank sync or open finance connections.
- Multi-wallet or multi-bank balances (single unified cash pool).
- Receipt, invoice or PDF attachments.
- Inventory or stock control.
- Automatic card fee calculation; fees are entered as an expense for now (BACKLOG FEE-01).
- Native mobile apps (the web UI must work on mobile browsers; `core/` stays portable).
- Viewer (accountant) role: read-only access. The `viewer` value stays valid in `memberships.role`.
- Platform admin console across businesses (only if the project becomes a business).
- User-built dashboard numbers and saved layouts (presets first).
- Per-day calendar notes or tags. [open: relation to categories undecided]

## Open questions
- Final product name.
- Approval flow: ask real business owners before locking it.
- Calendar day notes: tag, category or plain note, and what happens to `business_calendar_context`.
