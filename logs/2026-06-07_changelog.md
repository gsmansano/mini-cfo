# Engineering Changelog: 2026-06-07

## 🎯 Current Objective
Execute the final step of Milestone 3 by moving the database layer to adhere strictly to the architectural design and implementing the orchestrating Hono API route for financial metrics calculation.

## 🛠️ Modifications Executed
### Backend
- `backend/src/db/client.ts`: Moved the PostgreSQL connection pool and query utility (`database.service.ts`) from `services/` into `db/` to honor the Data Access Layer boundary, and deleted the empty `services/` directory. Kept the raw ANSI SQL queries intact.
- `backend/src/routes/metrics.ts`: Created the `metricsRoute` controller for the Hono API. It accepts `startDate` and `endDate` query parameters (defaulting to Year-To-Date), fetches raw records via `db/client.ts`, orchestrates data transformation, passes arrays into the pure domain functions (`calculateDailyAverage`, `calculateFixedBurnRate`, `calculateCashFlowRunway`, and `calculateProductiveAverage`), and returns the finalized JSON payload. The file is completely devoid of inline comments.

## 🐛 Technical Challenges & Resolving Actions
No significant challenges encountered. Data transformations were handled strictly within the route controller before handing off to the framework-agnostic `core/` functions, preserving the architectural integrity of the system.

## 🏁 Current State & Next Steps
- **Current State:** The backend is now capable of computing the fundamental financial metrics directly from the database entries via the `/metrics` API route endpoint.
  Additionally, the Dual-Layer Action Engine is implemented via `/ledgers`. Staff entries default to pending status, and only owners can review and approve them via `/ledgers/:id/review`. The metrics engine correctly filters for only approved realized cash flow.
- **Pending Instructions:** Await manual confirmation from the user to verify the implemented logic and decide on the next steps for integration or frontend alignment.

### Update 2: Staging Verification Loop
- `backend/src/core/finance/permissions.ts`: Created pure logic boundary rules for determining entry initial approval state and review authority.
- `backend/src/db/client.ts`: Added `insertLedgerEntry`, `updateLedgerApproval`, and `fetchPendingLedgers` queries. Modified `fetchLedgerEntries` to strictly enforce `approval_status = 'approved'` filtering.
- `backend/src/routes/ledgers.ts`: Created the `POST /ledgers` and `PATCH /ledgers/:id/review` endpoints applying the mocked `X-User-Role` verification. Added `GET /ledgers` for fetching pending entries.
- `backend/src/index.ts`: Registered the new ledgers route to the app server and enabled CORS.

### Update 3: Frontend Data Hooks & Dashboard Integration
- `frontend/src/hooks/useFinancialMetrics.ts`: Built a strictly typed hook to fetch the core metrics (`mediaDiaria`, `burnRate`, etc.) from the Hono API, passing the mock `X-User-Role` header.
- `frontend/src/hooks/useStagingQueue.ts`: Built a stateful hook to manage fetching pending ledgers, submitting new entries, and reviewing entries via PATCH.
- `frontend/src/app/page.tsx`: Implemented a clean, dark-mode Tailwind UI layout featuring a dual-section split: The Metrics Grid and The Owner Review Panel. Included a role toggle dropdown to mock the tenancy session instantly. The state reactively refetches metrics whenever an owner approves an item.

### Update 4: Integration Hotfixes
- `backend/src/db/client.ts`: Normalized the database connection to dynamically detect the Docker environment via `fs.existsSync('/.dockerenv')`. It falls back to `127.0.0.1:54322` for host scripts (like the Python ETL tool) but natively routes to the `db` hostname on port `5432` when operating inside the Docker Compose cluster.
- `frontend/src/app/page.tsx`: Added a "Novo Lançamento" form UI to supply the required interactive inputs (Description, Amount, Date, Category, and Type) to invoke the `submitEntry` hook function.

### Update 5: Unified Integration Baseline
- `backend/src/db/client.ts`: Hardened the `Pool` configuration by retaining explicit `user`, `password`, and `database` payload credentials (alongside the dynamic host/port bindings), successfully preventing `pg` from pushing blank packets to the cluster.
- `frontend/src/app/page.tsx`: Refactored the dashboard root to securely coordinate the `activeRole` React state. Mapped the form submission handler to not only push data to the backend via `submitEntry()`, but to automatically execute `refetchMetrics()` if the role implies an automatic approval (owner/admin), providing instant UI feedback without needing manual reloads.

### Update 6: UI Form Interaction Fix
- `frontend/src/app/page.tsx`: Resolved a silent interaction bug in `handleSubmit` where attempting to construct an ISO date string from an empty field threw an unhandled Javascript `RangeError`, terminating execution before the network request could fire. Reordered validation checks, safely extracted React state parameters, and temporarily injected visual `console.log()` statements to aid client-side debugging.

### Update 7: Production-Grade Session Middleware
- `scripts/seed_historical_data.py`: Refactored database seeding to dynamically generate three absolute, explicit user identities mapping to `admin`, `owner`, and `staff` roles.
- `backend/src/middleware/auth.ts`: Implemented a type-safe `authMiddleware` that resolves an immutable `session` context parameter containing `{ userId, role, businessId }`. This securely translates the mock frontend headers via our environment configuration without the underlying route layer knowing.
- `backend/src/routes/ledgers.ts`: Refactored all endpoints to discard generic header parsing in favor of extracting the `c.get('user')` session context object, pushing the `userId` directly into our database mutations to strictly satisfy `created_by_user_id` auditing.

### Update 8: Payload Decoupling & Category Dropdown UI
- `backend/src/routes/ledgers.ts`: Decoupled `business_id` from the incoming client payload. The backend now securely forces the `business_id` parameter directly from the resolved `user` session to satisfy database referential integrity, ignoring arbitrary client values.
- `backend/src/routes/categories.ts`: Created a new endpoint to serve financial categories attached to the user's business context.
- `frontend/src/hooks/useCategories.ts`: Implemented a React hook to synchronously pull category configurations from the backend.
- `frontend/src/app/page.tsx`: Upgraded the manual text input for Category ID into a dynamic `<select>` dropdown menu, populated natively via `useCategories()`. The dropdown intelligently filters categories based on whether the transaction is an `inflow` or `outflow`.
