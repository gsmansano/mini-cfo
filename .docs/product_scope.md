# Product Scope

Approved by the owner 2026-12-01. Scope boundary contract. `[not built]` marks planned work; everything else is either built or described in `ARCHITECTURE.md`.

## Mission
An automated ledger notebook for very small businesses, with no nonsense: people type entries, and quick dashboards answer questions about the money. First real user: the owner's mother's clinic. The project is also a portfolio piece, so the foundation must be solid and modular even though the product is simple.

## Principles
- **One entry is one row.** No fixed row limits, no layouts that a typo or an extra line can break (the failure of the spreadsheet this replaces).
- **Fast, hard-to-break entry.** See "Entry quality" below.
- **Simple product, non-hardcoded foundation.** Dashboard numbers, categories and roles are data and settings, not code. Adding a metric or a locale must not be a refactor.
- **Domain-agnostic core.** No vertical vocabulary in schema, `core/` or generic API; business words live in user data.
- **Staff save the owner time; the owner stays in control.** Staff entries wait for approval.

## Roles
Three roles. A read-only accountant (viewer) role is deferred.
- **Staff (operador):** quick entry only. Sees no other screen.
- **Owner (dono):** everything. Reviews pending entries. Owner entries are approved on creation.
- **Admin (the developer):** everything, across businesses where needed. Dev and support role. [open: confirm whether `admin` becomes a stored role or stays a mock]

## Screens
1. **Quick entry** (owner and staff; the only staff screen): add an entry very fast. Defaults to today, category picker, amount and date validation.
2. **Calendar** (owner): all entries of a calendar day; switch between day, week, month and year views.
3. **Dashboard** (owner): customizable numbers. Starts from a fixed list of presets shared by everyone; user-built numbers come later.
4. **Ledger** (owner): every entry as notebook-style text lines. Searchable and filterable.
5. **Review** (owner): staff entries awaiting approval, with approve, edit and reject. The navigation shows a red `(!)` while anything is pending. [open: owner to confirm this flow with real business owners]

## Dashboard model
A dashboard number is a small setting: measure (total, average per day, count), flow (inflow, outflow, net), period (this week, month, quarter, year to date, last year, a specific month and year) and an optional category filter. One generic `core/` function evaluates any setting over approved entries.

Preset examples: revenue YTD, revenue this month, week or quarter, revenue last year, expenses in a given month of last year, average per day YTD, average per day this month, total YTD.

Also planned as presets: upcoming unpaid (next 7 days), fixed burn and runway (needs a fixed-expense flag on categories, not a hardcoded group name), a calendar-based trend view.

Dropped: the closed-day and Sunday logic of the old productive average. "Average per day" is total divided by days in the period. A "productive" variant (days with revenue above zero) is optional.

## Future-dated and recurring entries
Entries can be dated in the future and unpaid, which powers upcoming bills and runway. Recurring expenses (define once, generate the expected entries) are a planned time-saver. [not built, BACKLOG LED-REC]

## Entry quality
Preventing bad input is a core requirement, not polish.
- Category chosen from a picker, never free text.
- Validated amount, date and entry type on every write (Zod on every route). [not built]
- Quick-add defaults (today's date, last-used category and payment method).
- Visible confirmation, and an easy undo or edit window for just-entered rows.
- No row limits per day, month or year.

## Phases
- **Phase 1, core MVP (local, fake identity):** the five screens, approval, preset dashboard, calendar, entry validation, tenant-scoped queries.
- **Phase 2, handover-ready (before the clinic uses it):** real authentication, strict tenant isolation, backups, hosting on a free tier that can scale later, a manual import of the clinic's spreadsheet history.

## Not now
- Automated spreadsheet or CSV import. First imports are done by hand; a script is written later from real samples. Keep `source` and `external_id` columns for it.
- Bank sync or open finance connections.
- Multi-wallet or multi-bank balances (single unified cash pool).
- Receipt, invoice or PDF attachments.
- Inventory or stock control.
- Native mobile apps (the web UI must work on mobile browsers; `core/` stays portable).
- Viewer (accountant) role: read-only access. The `viewer` value stays valid in `memberships.role`.
- User-built dashboard numbers and saved layouts (presets first).
- Per-day calendar notes or tags. [open: relation to categories undecided]

## Open questions
- Final product name.
- Whether `admin` becomes a stored role or stays a dev-only mock.
- Approval flow: ask real business owners before locking it.
- Calendar day notes: tag, category or plain note, and what happens to `business_calendar_context`.
- Hosting stack for Phase 2.
