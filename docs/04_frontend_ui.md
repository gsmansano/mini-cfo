# Frontend UI Design Specification

## 1. Interface Identity & Experience
- **Focus:** Complete elimination of chaotic software grids. Emphasize massive whitespace padding, strong typography weight scales, and clean visual structures readable from a distance.
- **Navigation Framework:** A sticky, unbordered left-hand vertical bar column container presenting four explicit operational pathways:
  - `Visão Geral` (Dashboard Analytic Core)
  - `Entradas` (Inflow Logging Stream)
  - `Saídas` (Outflow Logging Stream)
  - `Configurações` (System Parameters)

## 2. Dynamic Interface Role Masking
- When the authenticated user payload role resolves to `'staff'`, the frontend router must completely strip the `Visão Geral` options out of visibility frameworks and actively block dashboard endpoint access.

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