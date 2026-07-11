# Project Milestones & Roadmap

## Milestone 0: Foundation & Core Rules (Completed)

**Goal:** Establish the strict ground rules, architectural boundaries, and boilerplate scaffolding.

- [x] Document the product scope, architecture, UI rules, and database schema.
- [x] Initialize the Supabase PostgreSQL database and apply the initial schema migration.
- [x] Scaffold the Hono backend API and establish the `src/core` pure domain layer.
- [x] Write the pure financial calculation utilities (`metrics.ts`, `productive_average.ts`).
- [x] Initialize Next.js frontend with Tailwind CSS and define global UI design tokens.
- [x] Build core UI primitive components (`Button.tsx`, `Card.tsx`, `Sidebar.tsx`).

## Milestone 1: Backend Wiring & Data Integrity

**Goal:** Connect the pure logic to the database and expose functional, secure HTTP endpoints.

- [ ] **Auth Middleware:** Implement Hono middleware to parse `x-business-id` and `x-user-id` headers and inject the user's role context into the request.
- [ ] **Validation Layer:** Add strict schema validation (e.g., Zod) to all incoming API requests.
- [ ] **Category Engine:** Build database queries and full CRUD routes for `financial_categories`.
- [ ] **Ledger Engine:** Build database queries and CRUD routes for `ledger_entries`, strictly enforcing the rule that staff entries default to `approval_status = 'pending'`.
- [ ] **Metrics Integration:** Wire the pure functions in `src/core/finance/` to real Supabase data aggregations to power the `/metrics` endpoints.

## Milestone 2: Frontend Infrastructure & Global State

**Goal:** Solidify the visual shell, layout behavior, and data-fetching hooks.

- [ ] **FOUC Prevention:** Implement the inline synchronous `<head>` script to prevent light/dark theme flickering on page reload.
- [ ] **Navigation & Layout:** Finalize the global `layout.tsx` behavior, ensuring the sticky `Sidebar.tsx` functions correctly across all routes.
- [ ] **Role Masking Utilities:** Build the logic that conditionally hides routes and components based on the user's role (e.g., blocking `Visão Geral` for staff).
- [ ] **Temporary Role Switcher:** Build the development-only navbar toggle allowing the user to seamlessly swap between `admin`, `owner`, and `staff` contexts to test the dynamic interface masking and API responses.
- [ ] **API Client Hooks:** Build reusable React hooks (e.g., `useLedgers`, `useMetrics`) to cleanly fetch data from the Hono API.

## Milestone 3: The Dashboard Module (Visão Geral)

**Goal:** Build the owner's primary control center and runway visualization.

- [ ] **Executive Cards:** Implement the large UI cards displaying the 4 core metrics (Caixa Disponível, Média Diária, Média Produtiva, Contas Próximas).
- [ ] **Runway Chart:** Integrate a charting library (like Recharts) to render the forward-looking cash flow projection line graph.
- [ ] **Context Filters:** Implement the global top-bar filter component for date scoping (e.g., "Este Mês") and wire it to refetch the dashboard metrics.
- [ ] **Security Lock:** Ensure a hard block/redirect is in place to prevent staff roles from accessing this page.

## Milestone 4: The Ledger Stream Module (Lançamentos)

**Goal:** Build the daily operational workhorse for financial data entry and review.

- [ ] **Chronological Feed:** Build the linear list view for transactions, applying the semantic color rules (Emerald for inflow, Rose for outflow, Slate for unpaid).
- [ ] **Quick Input Form:** Implement the permanent right-hand side form component for fast, frictionless ledger creation.
- [ ] **Staging Verification UI:** Create the review stream specifically for owners to see pending staff entries.
- [ ] **Verification Actions:** Wire up the 1-click Approve, Edit, and Reject mutation buttons to the backend.

## Milestone 5: Classification & Context Modules (Categorias & Calendário)

**Goal:** Provide the tools to classify transactions and measure operational density.

- [ ] **Categories Split-View:** Build the dual-column settings layout to manage the Inflow and Outflow tag trees.
- [ ] **Calendar Heatmap:** Implement the responsive monthly grid view, applying dynamic color gradients based on daily revenue vs. cost ratios.
- [ ] **Heatmap Details Sheet:** Build the slide-out side sheet that displays detailed transactional line items when a specific date is clicked on the calendar.

## Milestone 6: Final Polish & Launch Readiness

**Goal:** Harden the application for real-world production usage.

- [ ] **Global Error Handling:** Add global toast notifications for success states and graceful error fallbacks for failed API requests.
- [ ] **Responsive Refinements:** Ensure the UI scales down gracefully on smaller laptops and tablets without breaking the wide-screen focus.
- [ ] **Full System Audit:** Perform a comprehensive end-to-end dry run simulating both Staff data entry and Owner approval workflows.
- [ ] **Load Testing:** Execute `seed_historical_data.py` to populate the database and ensure the UI and backend metrics functions remain performant under a large data load.
