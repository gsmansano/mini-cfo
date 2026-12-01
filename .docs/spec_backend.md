# Backend Spec: RBAC and CFO Computations

Rules for tenancy headers, staging and pagination live in `ARCHITECTURE.md`. This file keeps only the formulas and the role matrix. Status in brackets compares each item to the code.

## 1. Role-Based Access Control

| Role | Create entries | Review entries | Analytics (`/metrics`) | Ledger list |
|---|---|---|---|---|
| owner (dono) | yes, starts `approved` | yes | yes | yes |
| admin (dev only) | yes, starts `approved` | yes | yes | yes |
| viewer (contador) | no | no | yes | yes |
| staff (operador) | yes, starts `pending` | no | `403` [target: no check in `metrics.ts`] | `403` today on `GET /ledgers` |

`admin` is a mock role used by the dev header fallback (`X-User-Role`); it is not stored in `memberships.role`.

## 2. Financial Computation Engines (`core/finance/`)
All calculations are pure functions with no database or HTTP dependencies.

### A. Média Diária (Daily Average)
- Target formula: inflows of the window divided by the number of days in the window.
- [Code differs: `calculateDailyAverage` receives net daily totals (inflow minus outflow) and divides by the window length.]

### B. Média Produtiva (Productive Average)
- Formula: inflows of the window divided by productive days (`productive_average.ts`).
- Productive days: all days in the window minus every Sunday minus every date in `business_calendar_context` with status `closed_holiday` or `closed_travel`.
- [Code: the route passes all inflows of the window; confirm month vs custom window behavior.]

### C. Fixed Burn Rate
- Formula: sum of approved outflows whose category `macro_group` is `'Despesas Fixas'`.
- [Code differs: `routes/metrics.ts` marks every outflow as fixed and does not join categories.]

### D. Cash Flow Runway
- Formula: available liquidity divided by daily net burn; `Infinity` when burn is zero or negative.
- Target: compare realized cash against expected rows (`payment_date IS NULL`) to project sustainability.
- [Code differs: liquidity sums every approved entry in the window and ignores `payment_date`; burn is the fixed burn rate over the window.]

### E. Contas da Semana (7-day unpaid runway)
- Target: sum of approved outflows with `payment_date IS NULL` due in the next 7 days. [target: not built]

## 3. Metrics Filter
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
