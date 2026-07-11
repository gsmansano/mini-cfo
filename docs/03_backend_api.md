# Backend API Logic & CFO Computations

## 1. Authentication Bypass & Multitenancy (Core Stage)
- All requests must parse context parameters mimicking a logged-in ecosystem using placeholder headers:
  - `x-business-id`: Tied to the mock target organization.
  - `x-user-id`: Tied to the operator emitting transactions.
- Middleware must automatically fetch the user's role execution context out of the `memberships` join dataset.

## 2. Role-Based Access Control Boundaries
- **Owner (dono) & Viewer (contador):** Full structural access to analytic payloads, ledger history streams, and settings configurations.
- **Staff (operador):** Explicitly restricted. Can execute data creations (`POST` requests) and stream a simplified daily activity list. Any try to query executive summary analytics endpoints must immediately return an HTTP `403 Forbidden` response.

## 3. Financial Computation Engines (`src/core/finance/metrics.ts`)
All math calculations must run as pure functions independent from database connections or HTTP frameworks.

### A. Média Diária (Daily Average Velocity)
- **Formula:** Total calendar month inflows divided directly by total day count within that target month space.

### B. Média Produtiva (True Operational Asset Yield)
- **Formula:** Total calendar month inflows divided explicitly by counted Productive Days.
- **Productive Days Rule:** Calculate the entire day count of the specific calendar month, then subtract:
  1. Every Sunday occurrence in that timeline.
  2. Every matching date coordinate populated within the `business_calendar_context` table tagged as `closed_holiday` or `closed_travel`.

### C. Fixed Burn Rate
- **Formula:** Aggregate sum of active ledger items matching `entry_type = 'outflow'` where the mapped category `macro_group` equals `'Despesas Fixas'`.

### D. Cash Flow Runway Model
- **Formula:** Compare absolute liquid cash allocations (`ledger_entries` sum total of realized entries) against expected ledger rows where `payment_date IS NULL` to project operational sustainability trends.

## 4. Financial Transaction Lifecycle & Staging
- **The Staging Engine Rule:** Any ledger entry initiated by a user with a `staff` role context must automatically initialize with `approval_status = 'pending'`.
- **Metrics Constraint:** The computation functions inside `src/core/finance/metrics.ts` must explicitly filter calculations to include only rows where `approval_status = 'approved'` and `deleted_at IS NULL`. Pending or rejected transactions must never skew calculations.
- **The Management Verification Portal:** Users with an `owner` role privilege possess exclusive access to an execution endpoint (`PATCH /ledgers/:id/review`) allowing them to alter statuses to `'approved'` or `'rejected'`. If approved, the backend binds the reviewing owner's identity to `approved_by_user_id`.
- **Pagination Requirement:** To prevent browser memory leaks on historical queries, the `GET /ledgers` stream API endpoint must enforce a strict offset/limit pagination model.

## 5. Mobile-Ready Dumb Service Pattern Template

To preserve total portability for future mobile application integration, the interaction between the Hono framework and the Core logic must follow this exact decoupled pipeline:

```typescript
// 1. THE BRAIN: src/core/finance/metrics.ts (Completely "Dumb" - Mobile Portable)
// Accepts raw primitives, performs calculations, throws no framework errors.
export function calculateDailyAverage(totalInflows: number, totalDays: number): number {
  if (totalDays <= 0) return 0;
  return totalInflows / totalDays;
}

// 2. THE SHELL: src/routes/ledgers.ts (Hono Controller - Web Specific)
// Handles the HTTP layer, calls DB, feeds raw data to the core brain, returns JSON.
app.get("/metrics/daily-average", async (c) => {
  const businessId = c.req.header("x-business-id");
  
  // Fetch raw transactional sums from database adapter layer
  const rawData = await db.getMonthlyInflowSum(businessId); 
  const totalDays = new Date().getDate(); 
  
  // Call the dumb, portable core calculation function
  const result = calculateDailyAverage(rawData.amount, totalDays);
  
  return c.json({ data: { daily_average: result } });
});