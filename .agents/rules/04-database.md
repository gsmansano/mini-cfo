// =====================================================
// 0. USER & TENANCY CORE
// =====================================================

Table businesses {
  id uuid [pk, default: `gen_random_uuid()`]
  name varchar [not null]
  is_active boolean [default: true]
  
  // Auditing
  created_at timestamptz [default: `now()`]
  updated_at timestamptz [default: `now()`]
}

Table users {
  id uuid [pk, default: `gen_random_uuid()`]
  email varchar [unique, not null]
  full_name varchar [not null]
  
  // Auditing
  created_at timestamptz [default: `now()`]
  updated_at timestamptz [default: `now()`]
}

Table memberships {
  id uuid [pk, default: `gen_random_uuid()`]
  user_id uuid [not null, ref: > users.id]
  business_id uuid [not null, ref: > businesses.id]
  role varchar [not null, note: 'owner, staff, viewer']
  
  // Auditing
  created_at timestamptz [default: `now()`]
  updated_at timestamptz [default: `now()`]

  indexes {
    (user_id, business_id) [unique]
  }
}

// =====================================================
// 1. FINANCIAL CORE (The Unified Ledger)
// =====================================================

Table ledger_entries {
  id uuid [pk, default: `gen_random_uuid()`]
  business_id uuid [not null, ref: > businesses.id]
  category_id uuid [not null, ref: > financial_categories.id]
  
  description varchar [not null]
  amount decimal(15,2) [not null]
  entry_type varchar [not null] // 'inflow', 'outflow'
  payment_method varchar [not null] // 'Pix', 'Dinheiro', 'Cartão Crédito', 'Cartão Débito'
  
  competence_date date [not null]
  payment_date date // Null means Unpaid/Expected
  
  source varchar [default: 'manual'] // 'manual', 'csv_import', 'open_finance'
  external_id varchar // Unique transaction hash to prevent duplicates later

  approval_status varchar [not null, default: 'pending', note: 'pending, approved, rejected']
  approved_by_user_id uuid [ref: > users.id]
  approved_at timestamptz

  // Granular Operational Auditing
  created_at timestamptz [default: `now()`]
  created_by_user_id uuid [not null, ref: > users.id]
  
  updated_at timestamptz [default: `now()`]
  updated_by_user_id uuid [ref: > users.id]
  
  deleted_at timestamptz // Soft-deletes block record from calculation views without purging data
  deleted_by_user_id uuid [ref: > users.id]

  indexes {
    (business_id, payment_date)
    (business_id, competence_date)
    (business_id, external_id)
  }
}

// =====================================================
// 2. DIMENSIONS & SATELLITES (Agnostic Tree)
// =====================================================

Table financial_categories {
  id uuid [pk, default: `gen_random_uuid()`]
  business_id uuid [not null, ref: > businesses.id]
  name varchar [not null] // 'Vacinas', 'Medicamentos', 'Salários', 'Aluguel'
  direction varchar [not null] // 'inflow', 'outflow'
  macro_group varchar [not null] // 'Faturamento', 'Custos Variáveis', 'Despesas Fixas', 'Deduções'
  
  // Auditing
  created_at timestamptz [default: `now()`]
  created_by_user_id uuid [not null, ref: > users.id]
  updated_at timestamptz [default: `now()`]
  updated_by_user_id uuid [ref: > users.id]
  
  // Staging & Lifecycle Validation
  approval_status varchar [not null, default: 'pending', note: 'pending, approved, rejected']
  approved_by_user_id uuid [ref: > users.id]
  approved_at timestamptz
  
  // Soft Delete
  deleted_at timestamptz // Supports pending_deletion for staff or soft-delete for owners
  deleted_by_user_id uuid [ref: > users.id]
}

// =====================================================
// 3. CONTEXTUAL INTELLIGENCE (The CFO Brain)
// =====================================================

Table business_calendar_context {
  id uuid [pk, default: `gen_random_uuid()`]
  business_id uuid [not null, ref: > businesses.id]
  context_date date [not null]
  status varchar [not null] // 'closed_holiday', 'closed_travel', 'weekend_active'
  notes text
  
  // Auditing
  created_at timestamptz [default: `now()`]
  created_by_user_id uuid [not null, ref: > users.id]
  updated_at timestamptz [default: `now()`]
  updated_by_user_id uuid [ref: > users.id]
  
  indexes {
    (business_id, context_date) [unique]
  }
}

// =====================================================
// 4. FUTURE SCHEMA IMPROVEMENTS (Roadmap)
// =====================================================
// - Global Tenant Soft Delete: Add `deleted_at` to `businesses` to gracefully soft-delete a tenant.
// - Multi-Currency: Add `base_currency` (default 'BRL') to `businesses`.
// - Normalization: Extract `payment_method` from `ledger_entries` into its own dimension table (`payment_methods`).
// - Webhooks/Integrations: Table for tracking Open Finance sync statuses and tokens.