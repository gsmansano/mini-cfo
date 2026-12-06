ALTER TABLE ledger_entries ADD COLUMN entry_group_id uuid NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE ledger_entries ALTER COLUMN payment_method DROP NOT NULL;
CREATE INDEX idx_ledger_entries_business_group ON ledger_entries(business_id, entry_group_id);

ALTER TABLE financial_categories
  ADD CONSTRAINT uq_financial_categories_business_id UNIQUE (business_id, id);
ALTER TABLE ledger_entries
  ADD CONSTRAINT fk_ledger_entries_business_category
  FOREIGN KEY (business_id, category_id) REFERENCES financial_categories(business_id, id);

CREATE TABLE ledger_entry_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES businesses(id),
  entry_group_id uuid NOT NULL,
  payment_method varchar NOT NULL,
  amount decimal(15,2) NOT NULL CHECK (amount > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by_user_id uuid NOT NULL REFERENCES users(id),
  deleted_at timestamptz,
  deleted_by_user_id uuid REFERENCES users(id)
);
CREATE INDEX idx_ledger_entry_payments_business_group ON ledger_entry_payments(business_id, entry_group_id);

INSERT INTO ledger_entry_payments (
  business_id, entry_group_id, payment_method, amount, created_at, created_by_user_id, deleted_at, deleted_by_user_id
)
SELECT business_id, entry_group_id, payment_method, amount, coalesce(created_at, now()), created_by_user_id,
  deleted_at, deleted_by_user_id
FROM ledger_entries;

CREATE FUNCTION app.can_change_entry_group(target_business_id uuid, target_group_id uuid) RETURNS boolean
LANGUAGE sql STABLE
AS $$
  SELECT target_business_id = app.current_business_id()
    AND (
      app.member_role() = 'owner'
      OR (
        app.member_role() = 'staff'
        AND EXISTS (
          SELECT 1 FROM public.ledger_entries le
          WHERE le.business_id = target_business_id
            AND le.entry_group_id = target_group_id
            AND le.created_by_user_id = app.current_user_id()
            AND le.approval_status = 'pending'
        )
      )
    )
$$;

ALTER TABLE ledger_entry_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE ledger_entry_payments FORCE ROW LEVEL SECURITY;

CREATE POLICY payments_read ON ledger_entry_payments FOR SELECT
USING (
  business_id = app.current_business_id()
  AND (
    app.member_role() IN ('owner', 'viewer')
    OR (
      app.member_role() = 'staff'
      AND EXISTS (
        SELECT 1 FROM ledger_entries le
        WHERE le.business_id = ledger_entry_payments.business_id
          AND le.entry_group_id = ledger_entry_payments.entry_group_id
          AND le.created_by_user_id = app.current_user_id()
      )
    )
  )
);
CREATE POLICY payments_insert ON ledger_entry_payments FOR INSERT
WITH CHECK (
  created_by_user_id = app.current_user_id()
  AND app.can_change_entry_group(business_id, entry_group_id)
);
CREATE POLICY payments_update ON ledger_entry_payments FOR UPDATE
USING (app.can_change_entry_group(business_id, entry_group_id))
WITH CHECK (app.can_change_entry_group(business_id, entry_group_id));

GRANT SELECT, INSERT, UPDATE ON ledger_entry_payments TO app_user;
GRANT EXECUTE ON FUNCTION app.can_change_entry_group(uuid, uuid) TO app_user;
