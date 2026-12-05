# Frontend UI Design Specification

## 1. Interface Identity & Experience

- **Focus:** Complete elimination of chaotic software grids. Emphasize massive whitespace padding, strong typography weight scales, and clean visual structures readable from a distance.
- **Mobile Web Fallback:** A fully fluid mobile web fallback layout strategy must be strictly enforced. Avoid desktop-only blockers; the Next.js frontend must gracefully stack columns and shrink typography for iOS/Android browser accessibility.
- **Navigation Framework:** A sticky, unbordered left-hand vertical bar. The target screens are listed in section 4. It lists only the current role's screens (Lançar, Revisão, Livro-caixa, Painel for the owner; Lançar for staff) and marks the current one. On phones (below `md`) it becomes a drawer opened by a menu button in a top bar that shows the screen title; it closes on navigation, Escape or a tap outside. [built]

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
- **`<Card>` Component**: Modular container implementing standardized padding and surface colors. A collapsible card's whole header is one button (`aria-expanded`, rotating chevron); collapsed content is not rendered, so hidden controls cannot take focus.
- **`<Button>` Component**: Atomic action trigger mapping sizes and variants (`primary`, `danger`, `outline`) directly to unified `TOKENS`.
- **`<Field>`, `<Input>`, `<Select>`**: `Field` renders the label, hint and error and wires `id`, `aria-invalid` and `aria-describedby` into the control inside it. Controls are 48px tall with 16px text (touch targets, no iOS zoom on focus); styles live in `TOKENS.forms`.
- **FOUC Prevention**: An inline, synchronous `<head>` script instantly resolves local storage theme state before DOM hydration to eradicate light-to-dark flickering.

## 2. Role Masking
- [target] Staff reach only the quick entry screen. The router hides and blocks every other screen for them.
- Owner sees every screen (five in the MVP; category management after handover).
- Dev-only Role Switcher ("Perfil (dev)", sidebar footer) sets the mock role (`owner`, `staff`) in global state, saved in `localStorage`. API calls carry that role's fake `X-Business-Id` and `X-User-Id`; the API resolves the role from `memberships`. Hidden in production builds unless `NEXT_PUBLIC_DEV_TOOLS=true`.

## 3. Transaction Display Rules
- Inflow and outflow lists are spacious chronological lines, not table grids.
- Inflow: bold green (`+R$ 120,00`). Outflow: bold red (`-R$ 1.500,00`). Expected or unpaid: muted gray status tag.
- All styling goes through `TOKENS`, `<Card>` and `<Button>`.

## 4. Screens
Behavior and scope live in `product_scope.md`; this section holds layout intent.

1. **Quick entry** (staff and owner): mobile first. One focused single-column form designed for a phone at the counter, then widened for desktop; large touch targets; numeric keyboard for the amount; no horizontal scrolling. Date defaults to today; category picker; amount and type; immediate confirmation. "Seus últimos lançamentos" sits below the form, collapsed by default, and opens with one tap.
2. **Calendar** (owner, in the MVP, ROADMAP step 12b): a day's page of the notebook, for checking and adding to a day, not for analysis (month and year totals live on the dashboard). A big day title with previous and next day, "Hoje" and a date picker; the day's entries as notebook-style lines like the ledger (no table grid); the quick entry form always open at the bottom with the date set to that day; the day's in and out totals at the foot. A small month calendar beside the page (above it on a phone) with month and year dropdowns and markers only: the day has entries, the day has something open. Designed for a PC first; on a phone it works but is not optimized. [built]
3. **Dashboard** (owner, ROADMAP step 16): one call to `GET /metrics` for the chosen period. Top to bottom: a period row (Esta semana, Este mês by default, Este trimestre, Este ano até hoje, Ano passado, Escolher mês, Escolher ano, Intervalo up to 366 days) with the resolved dates; Entradas, Saídas and Saldo; "Em aberto" (to receive and to pay in the period, overdue whatever the period, with a link to the ledger's open view, `/ledger?view=open`); average per day, per day with revenue and fixed costs; one "Entradas e saídas" column chart (days for a week, a month or a range under 62 days, weeks for a quarter, months otherwise; empty buckets filled with zero; legend, a tooltip per bucket and a "Ver tabela" switch); best and worst month when the period covers two months or more; breakdown lists with share bars (revenue and expenses by category, expenses by group and by type, payment methods, average revenue per weekday), the top 8 plus "Outros" with "Ver todas". Chart colors are validated for colorblind readers and differ from the ledger's: emerald-500 for inflow, rose-700 (rose-600 in dark mode) for outflow, in `TOKENS.dashboard`. Hand-drawn SVG, no chart library. Runway is a later preset (BACKLOG RUN-01). [built]
4. **Ledger** (owner): notebook-style lines, newest first or by date, with search and filters and pagination. Minimal by default: the filters card starts collapsed (its title counts active filters); each entry is one flat line (date, description, category and payment method, status, amount) with Editar and Excluir in a three-dots menu after the amount (Excluir asks for a second click). A "Ver detalhes" switch (eye icon) to the right of the page title adds a small audit line under each entry (created, changed, approved or rejected, deleted: who and when) and shows deleted entries crossed out; off by default, remembered on the device.
5. **Review** (owner): pending staff entries, oldest first, with approve, edit (the quick entry form, inline; the entry stays pending) and reject (two taps, because a decision is final). The navigation shows a red alert icon on Revisão while any are pending, and the phone menu button shows a red dot. A pending entry that may duplicate another shows an amber "Possível duplicado" tag with the same alert icon; approving stays allowed. The entry's author is not shown, by decision: businesses have one to three users and staff may share a login. [built]

Categories management (create, edit and archive categories and groups, set the expense type) is reachable by the owner; it comes after the MVP (`ROADMAP.md`) and its place in the navigation is undecided; until then categories are seeded by hand. System fallback categories ("Entrada Geral", "Saída Geral") would render disabled; they are not in the schema or the seed yet. [target: undecided]
