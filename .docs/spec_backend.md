# Backend Spec: RBAC and CFO Computations

Rules for tenancy headers, staging and pagination live in `ARCHITECTURE.md`. This file keeps only the formulas and the role matrix. Status in brackets compares each item to the code.

## 1. Role-Based Access Control

| Role | Create entries | Review entries | Analytics, calendar, ledger list |
|---|---|---|---|
| owner (dono) | yes, starts `approved` | yes | yes |
| admin (dev) | yes, starts `approved` | yes | yes |
| staff (operador) | yes, starts `pending` | no | `403` [target: only `GET /ledgers` and review check it today] |

`admin` is a mock role from the dev header fallback (`X-User-Role`), not stored in `memberships.role`. The `viewer` value is valid in the schema but unused (role deferred).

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
