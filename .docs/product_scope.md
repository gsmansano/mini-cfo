# Product Scope & Boundary Contract

## 🎯 The Core Mission
To give a micro-business owner absolute, unclouded visual control over their daily active cash flow yield and upcoming fixed expenditures, while isolating operational staff entries within an approval buffer staging layer.

## 🟩 INSIDE SCOPE (The Core System Scope)
### 1. Minimalist Core Dashboard (Owner/Viewer Mode)
- **Unified Summary Metrics:** Four massive layout cards tracking Caixa Líquido Atual, Média Diária, Média Produtiva, and Contas Próximas (7-day unpaid runway).
- **The Runway Projection Graph:** One primary center line chart rendering past realized balance trends alongside forward-looking cash forecasting lines.
- **Context Filters:** Global top bar filters enabling localized date scoping (e.g., "Este Mês", "Últimos 30 dias").

### 2. Dual-Layer Action Engine
- **Centralized Ledger Insertion:** A permanent right-hand side input layout component enabling instant, fast record creation.
- **Automated Recurring Billing:** Native core engine support for recurring bills logic to automate expected fixed expenditures. [not built]
- **The Staging Verification Loop:** Staff entries automatically default to an unapproved state (`approval_status = 'pending'`). They populate a review card stream inside the owner's side column view for one-click validation, editing, or deletion.
- **Timeline Feed Layout:** Vertical ledger lists styled with semantic colors: Bold Green text for positive items (`+R$`), Bold Red text for negative items (`-R$`), and muted gray indicators for items missing a completed settlement date.

### 3. Architecture & Code Isolation
- Single-workspace environment containing independent Hono (Backend) and Next.js (Frontend) systems.
- PT-BR localized presentation strings; 100% English naming conventions throughout the codebase.
- "Dumb", functional calculation utilities inside `src/core/` to ensure total code portability for a future native mobile application sprint.

## 🟥 OUTSIDE SCOPE (Strictly Forbidden Boundaries)
- Multi-app automated bank synchronization or open finance API connections.
- Multi-wallet or distinct multi-bank account balance tracking (unified single-pool cash structure only).
- Receipt, invoice, or PDF file upload attachments.
- Document file ingestion engines (CSV or PDF parsing layers).
- Real inventory catalog tracking or warehouse product shelf stock control.
- Full identity authentication routers (Bypassed by hardcoded `.env` UUID tracking configurations).
- Native cross-platform mobile engine implementations (Flutter / React Native).