-- Migration: Add staging fields to financial_categories

-- Add approval_status with a default of 'pending' to ensure any new rows
-- created without explicit owner context are staged by default.
ALTER TABLE financial_categories
ADD COLUMN approval_status varchar NOT NULL DEFAULT 'pending';

-- Add approval auditing fields
ALTER TABLE financial_categories
ADD COLUMN approved_by_user_id uuid REFERENCES users(id);

ALTER TABLE financial_categories
ADD COLUMN approved_at timestamptz;

-- Add soft-deletion / pending_deletion support
ALTER TABLE financial_categories
ADD COLUMN deleted_at timestamptz;

ALTER TABLE financial_categories
ADD COLUMN deleted_by_user_id uuid REFERENCES users(id);
