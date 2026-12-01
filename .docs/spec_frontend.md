# Frontend UI Design Specification

## 1. Interface Identity & Experience

- **Focus:** Complete elimination of chaotic software grids. Emphasize massive whitespace padding, strong typography weight scales, and clean visual structures readable from a distance.
- **Mobile Web Fallback:** A fully fluid mobile web fallback layout strategy must be strictly enforced. Avoid desktop-only blockers; the Next.js frontend must gracefully stack columns and shrink typography for iOS/Android browser accessibility.
- **Navigation Framework:** A sticky, unbordered left-hand vertical bar. The target items are listed in section 4A. [built: `Sidebar.tsx` still links to three `mockpages/` routes: Dashboard, Fila de Revisão, Analítico.]

### Design Token Color Matrix

- **Light Mode Constants:**
  - `text`: `#061e1e` (Deep Mint Slate)
  - `background`: `#effbfb` (Clean Icy White Mint)
  - `primary`: `#61afb3` (Soft Brand Teal)
  - `secondary`: `#a4cacc` (Muted Structural Teal)
  - `accent`: `#c39783` (Terracotta Accent Amber)
- **Dark Mode Constants:**
  - `text`: `#e1f9f9` (Bright Translucent Ice)
  - `background`: `#041010` (Deep Absolute Obsidian Teal)
  - `primary`: `#4c9a9e` (Vibrant Dark Teal)
  - `secondary`: `#33595b` (Deep Muted Structural Teal)
  - `accent`: `#7c503c` (Muted Accent Terracotta)

### Semantic & Architectural Tokens

- **Inflow**: Emerald metrics (`TOKENS.colors.inflow`) for positive asset yields.
- **Outflow**: Rose metrics (`TOKENS.colors.outflow`) for expenses and negative balances.
- **Warning**: Slate metrics (`TOKENS.colors.warning`) for pending review states or unpaid liabilities.

### Design System Primitives
All layout wrappers exclusively consume the isolated design system to prevent styling leakage:
- **`<Card>` Component**: Modular container implementing standardized padding, surface colors, and a CSS Grid `grid-template-rows` transition for buttery-smooth collapse interactions.
- **`<Button>` Component**: Atomic action trigger mapping sizes and variants (`primary`, `danger`, `outline`) directly to unified `TOKENS`.
- **FOUC Prevention**: An inline, synchronous `<head>` script instantly resolves local storage theme state before DOM hydration to eradicate light-to-dark flickering.

## 2. Dynamic Interface Role Masking

- [target] When the authenticated user payload role resolves to `'staff'`, the frontend router must completely strip the `Visão Geral` options out of visibility frameworks and actively block dashboard endpoint access.
- **Development/Testing Tooling:** [target: not in the frontend yet; the API accepts an `X-User-Role` header fallback] To quickly validate interface masking during the core stage, the navigation bar must include a temporary **Role Switcher** toggle (functioning similarly to a light/dark mode switch). This switch must seamlessly inject mock roles (`admin`, `owner`, `staff`) into the global state and API headers for rapid UX validation.

## 3. Strategic Visual Interface Components

### A. Executive Analytical Headings (Owner/Viewer Only)

- Located prominently at the top layout grid:
  - **Caixa Disponível:** Large, bold current liquid asset balances.
  - **Média Produtiva:** The specialized asset yield metric calculation.
  - **Contas da Semana:** Aggregated calculation sum of unpaid invoices coming due over the immediate forward-looking 7 calendar days.

### B. Single-Action Transaction Timeline

- Inflow and outflow lists must compile into spacious chronological streams.
- Avoid table grid boxes. Display records as linear rows with stylized semantic text highlighting tracking colors:
  - Inflow metrics: Bold Green values (`+R$ 120,00`).
  - Outflow metrics: Bold Red values (`-R$ 1.500,00`).
  - Expected / Unpaid labels must visually project a distinct muted gray warning status layout tag.

## 4. Expanded Navigation & View Ecosystem

### A. Core Navigation Anchors

- `Visão Geral` (Dashboard Analytic Core & Runway Graph)
- `Lançamentos` (Chronological Transaction Feed Layer)
- `Categorias` (Dynamic Classification Setup Matrix)
- `Calendário` (Operational Context Hub & Productivity Heatmap)
- `Configurações` (System Parameters)

### B. Categories Layout Structure

- Present an organized split screen. Left side: Inflow categories tree. Right side: Outflow categories tree grouped by Macro-Group.
- System fallback rows ("Entrada Geral" and "Saída Geral") must render with disabled interaction states to prevent editing or structural deletions.

### C. Calendário Heatmap Layout

- Render a standard responsive grid system tracking the current month.
- Apply a dynamic semantic CSS gradient color-weight scale to each cell representing revenue velocity relative to daily operational costs.
- Clicking any active cell triggers a side slide-out sheet compiling the detailed line-item breakdown registry from the "Faturamento Diário Detalhado" data engine for that single date target.
