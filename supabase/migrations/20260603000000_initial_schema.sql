CREATE TABLE businesses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email varchar UNIQUE NOT NULL,
  full_name varchar NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id),
  business_id uuid NOT NULL REFERENCES businesses(id),
  role varchar NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
CREATE UNIQUE INDEX idx_memberships_user_business ON memberships(user_id, business_id);

CREATE TABLE financial_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES businesses(id),
  name varchar NOT NULL,
  direction varchar NOT NULL,
  macro_group varchar NOT NULL,
  created_at timestamptz DEFAULT now(),
  created_by_user_id uuid NOT NULL REFERENCES users(id),
  updated_at timestamptz DEFAULT now(),
  updated_by_user_id uuid REFERENCES users(id)
);

CREATE TABLE ledger_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES businesses(id),
  category_id uuid NOT NULL REFERENCES financial_categories(id),
  description varchar NOT NULL,
  amount decimal(15,2) NOT NULL,
  entry_type varchar NOT NULL,
  payment_method varchar NOT NULL,
  competence_date date NOT NULL,
  payment_date date,
  source varchar DEFAULT 'manual',
  external_id varchar,
  approval_status varchar NOT NULL DEFAULT 'pending',
  approved_by_user_id uuid REFERENCES users(id),
  approved_at timestamptz,
  created_at timestamptz DEFAULT now(),
  created_by_user_id uuid NOT NULL REFERENCES users(id),
  updated_at timestamptz DEFAULT now(),
  updated_by_user_id uuid REFERENCES users(id),
  deleted_at timestamptz,
  deleted_by_user_id uuid REFERENCES users(id)
);
CREATE INDEX idx_ledger_entries_business_payment_date ON ledger_entries(business_id, payment_date);
CREATE INDEX idx_ledger_entries_business_competence_date ON ledger_entries(business_id, competence_date);
CREATE INDEX idx_ledger_entries_business_external_id ON ledger_entries(business_id, external_id);

CREATE TABLE business_calendar_context (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES businesses(id),
  context_date date NOT NULL,
  status varchar NOT NULL,
  notes text,
  created_at timestamptz DEFAULT now(),
  created_by_user_id uuid NOT NULL REFERENCES users(id),
  updated_at timestamptz DEFAULT now(),
  updated_by_user_id uuid REFERENCES users(id)
);
CREATE UNIQUE INDEX idx_business_calendar_context_date ON business_calendar_context(business_id, context_date);
