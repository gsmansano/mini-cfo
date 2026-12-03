# Backend Spec: RBAC and CFO Computations

Rules for tenancy headers, staging and pagination live in `ARCHITECTURE.md`. This file keeps only the formulas and the role matrix. Status in brackets compares each item to the code.

## 1. Role-Based Access Control

| Role | Create entries | Edit or delete entries | Review entries | Analytics, calendar, ledger list |
|---|---|---|---|---|
| owner (dono) | yes, starts `approved` | any entry of the business; edits stay `approved` | yes | yes |
| staff (operador) | yes, starts `pending` | only their own `pending` entries | no | `403` [target: only `/metrics`, `GET /ledgers`, `GET /ledgers/pending` and review check it today] |
| viewer (deferred) | no | no | no | read only |

Every permission applies only inside the caller's business. Review moves `pending` to `approved` or `rejected`, once, and only for the version the owner saw (the request carries `updated_at`; a mismatch returns 409). Staff never change an approved entry; there is no auto-approve. Deletes are soft (`deleted_at`, `deleted_by_user_id`). Every update writes the old values to `ledger_entry_history` through a trigger. Edit (`PATCH /ledgers/:id`) and soft delete (`DELETE /ledgers/:id`) carry `updated_at` like review. [built]

The `admin` role is retired: no platform admin before validation. The seed and `permissions.ts` still contain it (ROADMAP steps 1 and 4).

## 1b. Row-Level Security [target]
- RLS is enabled and forced on `businesses`, `memberships`, `financial_categories`, `ledger_entries` and `business_calendar_context`.
- The API connects as a non-superuser `app` role with no `DELETE` grant on business data, and sets `app.user_id` and `app.business_id` at the start of each request transaction. Policies read them through helper functions.
- Policies mirror the table above: members read only their business; staff insert and read only their own entries and change only their own `pending` ones; owners read and change everything in their business; viewers read only.
- `ledger_entry_history` is written only by the `UPDATE` trigger on `ledger_entries`; the owner can read it, nobody can change it through the API.
- Migrations, the seed and pgAdmin run as superuser and bypass RLS.

## 2. Dashboard Computation
All calculations are pure functions in `core/finance/` with no database or HTTP dependencies.

### Target model
One generic function takes approved entries plus a setting and returns a number:
- **measure:** `total`, `average_per_day`, `count`
- **flow:** `inflow`, `outflow`, `net`
- **period:** this week, this month, this quarter, year to date, last year, or a specific month and year
- **filter (optional):** category, or fixed-expense categories only

Average per day is the total divided by the days of the period (to date for an open period).

Presets (a fixed list for everyone first): revenue YTD, month, week, quarter and last year; expenses of a given month; average per day YTD and this month; total YTD; upcoming unpaid (next 7 days, outflow with `payment_date IS NULL`); fixed burn (outflow filtered to fixed categories); runway (available liquidity divided by daily fixed burn, `Infinity` when burn is zero).

### Code today [differs]
- `calculateDailyAverage` takes net daily totals and divides by the window length.
- `calculateFixedBurnRate` sums all outflows because the route marks every one as fixed.
- `calculateCashFlowRunway` divides liquidity by daily burn; it ignores `payment_date`.
- `productive_average.ts` excludes Sundays and calendar-closed days; the target drops that logic.

## 3. Counting Rule
Only rows with `approval_status = 'approved'` and `deleted_at IS NULL` count. [built in `fetchLedgerEntries`]

## 4. Service Pattern
Core functions take plain data and return plain data; the route fetches rows, maps them and calls the core.

```typescript
export function calculateCashFlowRunway(availableLiquidity: number, dailyNetBurn: number): number {
  if (dailyNetBurn <= 0) return Infinity;
  return availableLiquidity / dailyNetBurn;
}

metricsRoute.get('/', async (c) => {
  const entries = await fetchLedgerEntries(startDate, endDate);
  const runway = calculateCashFlowRunway(liquidity(entries), dailyBurn);
  return c.json({ runway });
});
```
