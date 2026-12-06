CREATE TABLE card_fee_tables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES businesses(id),
  name varchar NOT NULL CHECK (btrim(name) <> ''),
  kind varchar NOT NULL CHECK (kind IN ('simple', 'full')),
  debit_rate numeric(5,3) NOT NULL CHECK (debit_rate >= 0 AND debit_rate <= 30),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by_user_id uuid NOT NULL REFERENCES users(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by_user_id uuid REFERENCES users(id),
  deleted_at timestamptz,
  deleted_by_user_id uuid REFERENCES users(id),
  CONSTRAINT uq_card_fee_tables_business_id UNIQUE (business_id, id)
);
CREATE UNIQUE INDEX uq_card_fee_tables_live_name
  ON card_fee_tables (business_id, app.normalize_name(name))
  WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX uq_card_fee_tables_one_live_simple
  ON card_fee_tables (business_id)
  WHERE kind = 'simple' AND deleted_at IS NULL;

CREATE TABLE card_fee_rates (
  business_id uuid NOT NULL,
  table_id uuid NOT NULL,
  installments smallint NOT NULL CHECK (installments BETWEEN 1 AND 12),
  rate numeric(5,3) NOT NULL CHECK (rate >= 0 AND rate <= 30),
  is_estimate boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by_user_id uuid NOT NULL REFERENCES users(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by_user_id uuid REFERENCES users(id),
  PRIMARY KEY (table_id, installments),
  CONSTRAINT fk_card_fee_rates_table
    FOREIGN KEY (business_id, table_id) REFERENCES card_fee_tables(business_id, id),
  CONSTRAINT chk_card_fee_rates_estimate CHECK (NOT (is_estimate AND installments IN (1, 12)))
);
CREATE INDEX idx_card_fee_rates_business ON card_fee_rates(business_id);

CREATE TABLE card_fee_settings (
  business_id uuid PRIMARY KEY REFERENCES businesses(id),
  mode varchar NOT NULL DEFAULT 'off' CHECK (mode IN ('off', 'simple', 'full')),
  default_fee_table_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by_user_id uuid NOT NULL REFERENCES users(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by_user_id uuid REFERENCES users(id),
  CONSTRAINT fk_card_fee_settings_default_table
    FOREIGN KEY (business_id, default_fee_table_id) REFERENCES card_fee_tables(business_id, id)
);

CREATE TABLE card_fee_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES businesses(id),
  subject varchar NOT NULL CHECK (subject IN ('settings', 'table', 'rate')),
  table_id uuid,
  old_values jsonb,
  new_values jsonb NOT NULL,
  changed_by_user_id uuid REFERENCES users(id),
  changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_card_fee_changes_business_changed ON card_fee_changes(business_id, subject, changed_at);

CREATE FUNCTION app.record_card_fee_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  change_subject varchar;
  change_table_id uuid;
BEGIN
  IF TG_TABLE_NAME = 'card_fee_settings' THEN
    change_subject := 'settings';
    change_table_id := NULL;
  ELSIF TG_TABLE_NAME = 'card_fee_tables' THEN
    change_subject := 'table';
    change_table_id := NEW.id;
  ELSE
    change_subject := 'rate';
    change_table_id := NEW.table_id;
  END IF;

  INSERT INTO public.card_fee_changes (business_id, subject, table_id, old_values, new_values, changed_by_user_id)
  VALUES (
    NEW.business_id,
    change_subject,
    change_table_id,
    CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) END,
    to_jsonb(NEW),
    app.current_user_id()
  );
  RETURN NEW;
END
$$;

CREATE FUNCTION app.card_fee_mode_at(at timestamptz) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT CASE WHEN app.member_role() IS NULL THEN NULL ELSE coalesce((
    SELECT c.new_values->>'mode'
    FROM public.card_fee_changes c
    WHERE c.business_id = app.current_business_id()
      AND c.subject = 'settings'
      AND c.changed_at <= at
    ORDER BY c.changed_at DESC
    LIMIT 1
  ), 'off') END
$$;

GRANT EXECUTE ON FUNCTION app.card_fee_mode_at(timestamptz) TO app_user;

CREATE TRIGGER trg_card_fee_settings_changes
AFTER INSERT OR UPDATE ON card_fee_settings
FOR EACH ROW EXECUTE FUNCTION app.record_card_fee_change();
CREATE TRIGGER trg_card_fee_tables_changes
AFTER INSERT OR UPDATE ON card_fee_tables
FOR EACH ROW EXECUTE FUNCTION app.record_card_fee_change();
CREATE TRIGGER trg_card_fee_rates_changes
AFTER INSERT OR UPDATE ON card_fee_rates
FOR EACH ROW EXECUTE FUNCTION app.record_card_fee_change();

ALTER TABLE ledger_entry_payments
  ADD COLUMN card_installments smallint CHECK (card_installments BETWEEN 1 AND 12),
  ADD COLUMN card_fee_table_id uuid,
  ADD COLUMN card_fee_rate numeric(5,3) CHECK (card_fee_rate >= 0 AND card_fee_rate <= 30),
  ADD COLUMN card_fee_amount decimal(15,2) CHECK (card_fee_amount >= 0),
  ADD COLUMN card_fee_estimated boolean NOT NULL DEFAULT false,
  ADD CONSTRAINT fk_ledger_entry_payments_card_fee_table
    FOREIGN KEY (business_id, card_fee_table_id) REFERENCES card_fee_tables(business_id, id),
  ADD CONSTRAINT chk_ledger_entry_payments_card_fee CHECK (
    (card_fee_table_id IS NULL AND card_fee_rate IS NULL AND card_fee_amount IS NULL
      AND card_installments IS NULL AND NOT card_fee_estimated)
    OR (card_fee_table_id IS NOT NULL AND card_fee_rate IS NOT NULL AND card_fee_amount IS NOT NULL
      AND card_fee_amount <= amount)
  );

ALTER TABLE card_fee_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE card_fee_tables FORCE ROW LEVEL SECURITY;
ALTER TABLE card_fee_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE card_fee_rates FORCE ROW LEVEL SECURITY;
ALTER TABLE card_fee_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE card_fee_settings FORCE ROW LEVEL SECURITY;
ALTER TABLE card_fee_changes ENABLE ROW LEVEL SECURITY;
ALTER TABLE card_fee_changes FORCE ROW LEVEL SECURITY;

CREATE POLICY card_fee_tables_member_read ON card_fee_tables FOR SELECT
USING (business_id = app.current_business_id() AND app.member_role() IS NOT NULL);
CREATE POLICY card_fee_tables_owner_insert ON card_fee_tables FOR INSERT
WITH CHECK (business_id = app.current_business_id() AND app.member_role() = 'owner');
CREATE POLICY card_fee_tables_owner_update ON card_fee_tables FOR UPDATE
USING (business_id = app.current_business_id() AND app.member_role() = 'owner')
WITH CHECK (business_id = app.current_business_id() AND app.member_role() = 'owner');

CREATE POLICY card_fee_rates_member_read ON card_fee_rates FOR SELECT
USING (business_id = app.current_business_id() AND app.member_role() IS NOT NULL);
CREATE POLICY card_fee_rates_owner_insert ON card_fee_rates FOR INSERT
WITH CHECK (business_id = app.current_business_id() AND app.member_role() = 'owner');
CREATE POLICY card_fee_rates_owner_update ON card_fee_rates FOR UPDATE
USING (business_id = app.current_business_id() AND app.member_role() = 'owner')
WITH CHECK (business_id = app.current_business_id() AND app.member_role() = 'owner');

CREATE POLICY card_fee_settings_member_read ON card_fee_settings FOR SELECT
USING (business_id = app.current_business_id() AND app.member_role() IS NOT NULL);
CREATE POLICY card_fee_settings_owner_insert ON card_fee_settings FOR INSERT
WITH CHECK (business_id = app.current_business_id() AND app.member_role() = 'owner');
CREATE POLICY card_fee_settings_owner_update ON card_fee_settings FOR UPDATE
USING (business_id = app.current_business_id() AND app.member_role() = 'owner')
WITH CHECK (business_id = app.current_business_id() AND app.member_role() = 'owner');

CREATE POLICY card_fee_changes_owner_read ON card_fee_changes FOR SELECT
USING (business_id = app.current_business_id() AND app.member_role() = 'owner');

GRANT SELECT, INSERT, UPDATE ON card_fee_tables, card_fee_rates, card_fee_settings TO app_user;
GRANT SELECT ON card_fee_changes TO app_user;
