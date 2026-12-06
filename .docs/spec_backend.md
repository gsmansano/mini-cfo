# Backend Spec: RBAC and CFO Computations

Rules for tenancy headers, staging and pagination live in `ARCHITECTURE.md`. This file keeps only the formulas and the role matrix. Status in brackets compares each item to the code.

## 1. Role-Based Access Control

| Role | Create entries | Edit or delete entries | Review entries | Analytics, calendar, ledger list |
|---|---|---|---|---|
| owner (dono) | yes, starts `approved` | any entry of the business; edits stay `approved` | yes | yes |
| staff (operador) | yes, starts `pending`; installments yes, recurring entries no (`403`) | only their own `pending` entries | no | `403` [built: `/metrics`, `/calendar/totals`, `GET /ledgers`, `GET /ledgers/pending`, review, `/series`, category writes, `/categories/manage` and `/category-groups`] |
| viewer (deferred) | no | no | no | read only |

Every permission applies only inside the caller's business. Review moves `pending` to `approved` or `rejected`, once, and only for the version the owner saw (the request carries `updated_at`; a mismatch returns 409). Staff never change an approved entry; there is no auto-approve. Deletes are soft (`deleted_at`, `deleted_by_user_id`). Every update writes the old values to `ledger_entry_history` through a trigger. Edit (`PATCH /ledgers/:id`) and soft delete (`DELETE /ledgers/:id`) carry `updated_at` like review. [built]

The `admin` role is retired: no platform admin before validation; neither the seed nor `permissions.ts` uses it. [built]

## 1b. Row-Level Security [built]
- RLS is enabled and forced on `businesses`, `memberships`, `users`, `financial_categories`, `ledger_entries`, `ledger_entry_payments`, `ledger_entry_history`, `entry_series`, `entry_series_occurrences` and `business_calendar_context`.
- The API connects as a non-superuser `app` role with no `DELETE` grant on business data, and sets `app.user_id` and `app.business_id` at the start of each request transaction. Policies read them through helper functions.
- Policies mirror the table above: members read only their business; staff insert and read only their own entries and change only their own `pending` ones; owners read and change everything in their business; viewers read only.
- `ledger_entry_history` is written only by the `UPDATE` trigger on `ledger_entries`; the owner can read it, nobody can change it through the API.
- Migrations, the seed and pgAdmin run as superuser and bypass RLS.

## 2. Dashboard Computation
All calculations are pure functions in `core/finance/` with no database or HTTP dependencies.

### Model [built]
One generic function, `evaluateMetric` in `metric_engine.ts`, takes item and payment facts in integer cents, a setting and a period:
- **measure:** `total`, `average_per_day`, `average_per_active_day`, `count` (entry groups, not lines)
- **flow:** `inflow`, `outflow`, `net`
- **groupBy (optional):** `day`, `week` (starts Monday), `month`, `year`, `weekday`, `category`, `category_group`, `expense_type`, `payment_method` (read from the payment lines, so split payments count right)
- **filter (optional):** `payment` (`paid` by default, or `open`), `expenseTypes`, `categoryIds`
- **period** (`periods.ts`, `resolvePeriod`): this week, this month, this quarter, year to date, last year, a given month, a given year, or a range up to 366 days.

Paid lines count on `payment_date`; open lines (`payment_date IS NULL`) count on their due date (`competence_date`) and only when the filter asks for `open`. Average per day is the total divided by the days of the period up to today (per bucket for time groupings); average per active day divides by the days that had a matching line; averages round to the nearest cent and are 0 when there is no day to divide by. Empty buckets are left out; time buckets sort by date, the others largest first.

Presets (`presets.ts`, `buildDashboard`), all for the chosen period: revenue, expenses and net totals; revenue per day and per day with revenue; revenue per weekday (divided by that weekday's days with revenue); series per day, week, month and year (inflow, outflow, net); best and worst month for revenue and expenses among the elapsed months, an empty month included (none with fewer than two months); revenue and expenses by category, expenses by group and by type; revenue and expenses by payment method; open expenses (to pay) and open revenue (to receive) due in the period; overdue open lines due before today, whatever the period; fixed costs and their average per elapsed month.

Not built: runway (needs a starting balance), average per hour (BACKLOG HRS-01). The Sunday and closed-day logic of the old productive average was dropped.

## 2b. Recurring and installment entries [built: API]
- A series (`entry_series`) creates real entries ahead of time: each occurrence is a normal entry group linked through `entry_series_occurrences`, so mark as paid, "Em aberto", the calendar and the dashboard need nothing new. Only the first occurrence takes the form's paid state; the rest are open on their own dates.
- **Recurring** (owner only): every N days, weeks, months or years from the entry date; open-ended, until a date, or a number of times. Monthly and yearly keep the start day, clamped to the last day of shorter months (31 → 30 or 28, 29 Feb → 28 Feb). A rule with an end is created in full; an open-ended one is created 12 months ahead and topped up on the owner's next read (any owner `GET`), never filling gaps, so a deleted occurrence never comes back.
- **Installments** (staff and owner): one entry total split into at least 2 parts with free dates (in order) and amounts that add up to the total; v1 needs one item and one payment method. Staff installments start `pending` and are reviewed as one plan: reviewing any of them reviews all its pending installments, version-checked against the latest `updated_at` among them.
- At most 360 occurrences per plan or finite rule; dates up to 2099. Pure rules in `core/finance/schedule.ts`.
- `PATCH /series/:id` (owner, recurring only, version-checked) changes the template and rewrites future open occurrences (dated today or later) that were not edited by hand; paid, past and hand-edited ones stay. An owner edit of an occurrence (`PATCH /ledgers/:id`) marks it edited.
- `POST /series/:id/end` (owner, `end_date`, version-checked) stops generation and soft-deletes the open occurrences after that date; an ended series cannot change again (409).
- `GET /series` lists the business's series with paid and open counts, the next open date and the open total; entry lists carry `series: { id, kind, index, count }` (`count` only for installments).

## 2c. Categories and groups [built 2026-12-05]
- Groups live in `category_groups` (one kind per group, `direction`); every category has a required `group_id`. A composite foreign key on `(business_id, group_id, direction)` keeps a category in a group of its own business and kind. Live names are unique per business and kind, ignoring case, accents and extra spaces (`app.normalize_name`, an immutable twin of `app.normalize_description`). Migration `20261207000000_category_groups.sql`.
- `GET /categories` (any role) returns live, approved categories with `group_id` and `group_name`. Owner only: `GET /categories/manage` (groups with their live categories, plus deleted categories with `group_deleted`), `POST /categories`, `PATCH /categories/:id`, `DELETE /categories/:id`, `POST /categories/:id/restore`, `POST /category-groups`, `PATCH /category-groups/:id` (rename), `DELETE /category-groups/:id`. Changes carry `updated_at` (409 `changed` on a mismatch); a taken name is 409 `name_taken`.
- A category's kind never changes; it moves only to a group of the same kind (400 `group_kind`). Expense categories need a type; income categories refuse one (`core/finance/categories.ts`). Owner-created categories start `approved`.
- Delete is soft. A category is refused (409 `in_use`, with `recurring_count`, `open_count`, `pending_count`) while an open-ended recurring entry that is not ended, an unpaid non-rejected entry, or a paid pending entry uses it; past paid entries never block. A group is deleted only when it has no live categories (409 `not_empty`). Restore puts a category back in its group, or asks for another (409 `group_deleted`) when that group was deleted.
- Edits of an entry or recurring template may keep a deleted category already on it; new items may pick only live categories (`checkCategories` with the kept ids).
- Dashboard "by group" groups by `group_id` and shows the name.

## 2d. Card fees and saved cards [built 2026-12-06: API, dashboard numbers and screens]
- Tables `card_fee_settings` (mode `off`, `simple` or `full`; no row means off), `card_fee_tables` (one live `simple` table at most, any number of named `full` tables), `card_fee_rates` (credit 1x to 12x, `is_estimate`), `card_fee_changes` (audit, written by trigger, owner reads only) and `saved_cards`; payment lines gain `card_installments`, `card_fee_table_id`, `card_fee_rate`, `card_fee_amount`, `card_fee_estimated` and `saved_card_id`. Migrations `20261208000000_card_fees.sql` and `20261209000000_saved_cards.sql`. `app.card_fee_mode_at(at)` (`SECURITY DEFINER`) tells any member which mode was on at a time, without opening the audit log.
- Rules live in `core/finance/card_fees.ts`: simple mode fills 2x to 11x on a straight line between 1x and 12x (marked estimates, rounded to 3 decimals); rates go from 0 to 30%; a fee is `round(amount × rate / 100)` in cents and never more than the line. Fees apply only to sale lines paid by "Cartão de débito" (debit rate) or "Cartão de crédito" (rate for `card_installments`, 1x when missing); in full mode the line's `card_fee_table_id`, or the default table. Installments only pick the rate; the sale stays one entry.
- When a fee applies: a new sale gets one when the mode is on now. On an edit, a payment line that keeps its method and installments (and table, when one is sent) reuses its stored rate, even if the mode is off now; any other card line takes today's rate, but only if the mode was on when the sale was typed (`created_at`) and is on now. Payment lines that did not change at all are left alone. When an owner edit would change the total fee, `PATCH /ledgers/:id` answers 409 `fee_change` with `old_fee` and `new_fee` until it is sent again with `confirm_fee_change: true`; staff get no warning.
- Series keep the card choice in the template; each generated sale is priced when it is generated with that moment's rates, falling back to the default table if the chosen one was deleted. A template edit reprices the future open sales it rewrites; when that changes any of their fees, `PATCH /series/:id` answers 409 `fee_change` with `old_fee` and `new_fee` (totals over the sales whose fee changes) and `count` until it is sent again with `confirm_fee_change: true`. The calendar totals stay at the full sale value (owner decision 2026-12-06).
- Staff never receive `card_fee_rate`, `card_fee_amount` or `card_fee_estimated` (stripped in the routes); they do get `card_installments` and the table id and name.
- Saved cards go only on expense lines, and the card's kind must match the method (`card_method_mismatch`); a deleted card stays on the lines that already had it but cannot be picked again. Bad card choices return 400 with `field: 'payments'`, `index` and a `reason` (`fee_on_expense`, `card_on_income`, `not_a_card`, `installments_need_credit`, `card_not_found`, `card_method_mismatch`, `table_not_found`).
- Dashboard (`GET /metrics`): each stored fee becomes a negative fact on the sale's date and paid state, split across the sale's items in proportion to their amounts (`applyCardFees`, largest remainder), so totals, net, averages, series, best and worst month, the income breakdown and "A receber" are all after card fees; inflow "Formas de pagamento" subtract each line's own fee. `card_fees` returns `total` (paid fees in the period), `estimated` (any of them from a simple-mode estimate, for the "≈") and `turned_on` (the latest day a mode went from off to on after the period's first day, for the note; else `null`). Spending lines with a saved card group under `card:<id>` with the nickname as label. The calendar totals and the ledger keep the sale's full value.
- Routes: `GET /card-fees` (any role; owner gets tables with rates, staff get the mode and, in full mode, table ids and names only), owner only: `PUT /card-fees/simple` (`debit_rate`, `credit_1x_rate`, `credit_12x_rate`), `POST /card-fees/tables`, `PATCH /card-fees/tables/:id`, `DELETE /card-fees/tables/:id` (409 `last_table` while full mode is on), `PUT /card-fees/mode` (409 `no_rates` without rates; switching to full soft-deletes the simple table and, when there is no full table, starts from a copy named "Padrão"), `GET /card-fees/changes`. `GET /saved-cards` (any role; `deleted` only for the owner), owner only: `POST /saved-cards`, `PATCH /saved-cards/:id` (kind never changes), `DELETE /saved-cards/:id`, `POST /saved-cards/:id/restore`. Every write is version-checked (409 `changed`): `PUT /card-fees/mode` sends the settings' `updated_at` and `PUT /card-fees/simple` the simple table's (`null` when none exists yet); tables and cards send their own. A table's `updated_at` moves when only its credit rates change too.

## 3. Counting Rule
Only rows with `approval_status = 'approved'` and `deleted_at IS NULL` count. [built in `db/metrics.ts`]

## 4. Service Pattern
Core functions take plain data and return plain data; the route fetches rows, maps them and calls the core. Example: `routes/metrics.ts` reads item and payment facts with `fetchMetricItems` and `fetchMetricPayments` (`db/metrics.ts`), maps them to integer cents and calls `buildDashboard` (`core/finance/presets.ts`); `routes/scheduled_entries.ts` takes the occurrence dates from `core/finance/schedule.ts` and writes them through `db/series.ts`. [built]
