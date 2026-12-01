DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    CREATE ROLE app_user NOLOGIN;
  END IF;
END
$$;

CREATE SCHEMA IF NOT EXISTS app;

CREATE FUNCTION app.current_user_id() RETURNS uuid
LANGUAGE sql STABLE
AS $$ SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;

CREATE FUNCTION app.current_business_id() RETURNS uuid
LANGUAGE sql STABLE
AS $$ SELECT nullif(current_setting('app.business_id', true), '')::uuid $$;

CREATE FUNCTION app.member_role() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT role FROM public.memberships
  WHERE user_id = app.current_user_id()
  AND business_id = app.current_business_id()
$$;

CREATE TABLE ledger_entry_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ledger_entry_id uuid NOT NULL REFERENCES ledger_entries(id),
  business_id uuid NOT NULL REFERENCES businesses(id),
  old_values jsonb NOT NULL,
  changed_by_user_id uuid REFERENCES users(id),
  changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_ledger_entry_history_entry ON ledger_entry_history(ledger_entry_id, changed_at);

CREATE FUNCTION app.record_ledger_history() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.ledger_entry_history (ledger_entry_id, business_id, old_values, changed_by_user_id)
  VALUES (OLD.id, OLD.business_id, to_jsonb(OLD), app.current_user_id());
  RETURN NEW;
END
$$;

CREATE TRIGGER trg_ledger_entries_history
AFTER UPDATE ON ledger_entries
FOR EACH ROW EXECUTE FUNCTION app.record_ledger_history();

ALTER TABLE businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE businesses FORCE ROW LEVEL SECURITY;
ALTER TABLE memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE memberships FORCE ROW LEVEL SECURITY;
ALTER TABLE financial_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE financial_categories FORCE ROW LEVEL SECURITY;
ALTER TABLE ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE ledger_entries FORCE ROW LEVEL SECURITY;
ALTER TABLE business_calendar_context ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_calendar_context FORCE ROW LEVEL SECURITY;
ALTER TABLE ledger_entry_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE ledger_entry_history FORCE ROW LEVEL SECURITY;

CREATE POLICY businesses_member_read ON businesses FOR SELECT
USING (id = app.current_business_id() AND app.member_role() IS NOT NULL);

CREATE POLICY memberships_own_read ON memberships FOR SELECT
USING (user_id = app.current_user_id() AND business_id = app.current_business_id());

CREATE POLICY categories_member_read ON financial_categories FOR SELECT
USING (business_id = app.current_business_id() AND app.member_role() IS NOT NULL);
CREATE POLICY categories_owner_insert ON financial_categories FOR INSERT
WITH CHECK (business_id = app.current_business_id() AND app.member_role() = 'owner');
CREATE POLICY categories_owner_update ON financial_categories FOR UPDATE
USING (business_id = app.current_business_id() AND app.member_role() = 'owner')
WITH CHECK (business_id = app.current_business_id() AND app.member_role() = 'owner');

CREATE POLICY calendar_member_read ON business_calendar_context FOR SELECT
USING (business_id = app.current_business_id() AND app.member_role() IS NOT NULL);
CREATE POLICY calendar_owner_insert ON business_calendar_context FOR INSERT
WITH CHECK (business_id = app.current_business_id() AND app.member_role() = 'owner');
CREATE POLICY calendar_owner_update ON business_calendar_context FOR UPDATE
USING (business_id = app.current_business_id() AND app.member_role() = 'owner')
WITH CHECK (business_id = app.current_business_id() AND app.member_role() = 'owner');

CREATE POLICY ledger_read ON ledger_entries FOR SELECT
USING (
  business_id = app.current_business_id()
  AND (
    app.member_role() IN ('owner', 'viewer')
    OR (app.member_role() = 'staff' AND created_by_user_id = app.current_user_id())
  )
);
CREATE POLICY ledger_insert ON ledger_entries FOR INSERT
WITH CHECK (
  business_id = app.current_business_id()
  AND created_by_user_id = app.current_user_id()
  AND (
    app.member_role() = 'owner'
    OR (app.member_role() = 'staff' AND approval_status = 'pending')
  )
);
CREATE POLICY ledger_update ON ledger_entries FOR UPDATE
USING (
  business_id = app.current_business_id()
  AND (
    app.member_role() = 'owner'
    OR (app.member_role() = 'staff' AND created_by_user_id = app.current_user_id() AND approval_status = 'pending')
  )
)
WITH CHECK (
  business_id = app.current_business_id()
  AND (
    app.member_role() = 'owner'
    OR (app.member_role() = 'staff' AND created_by_user_id = app.current_user_id() AND approval_status = 'pending')
  )
);

CREATE POLICY history_owner_read ON ledger_entry_history FOR SELECT
USING (business_id = app.current_business_id() AND app.member_role() = 'owner');
CREATE POLICY history_trigger_insert ON ledger_entry_history FOR INSERT
WITH CHECK (true);

GRANT USAGE ON SCHEMA public, app TO app_user;
GRANT SELECT ON businesses, memberships TO app_user;
GRANT SELECT, INSERT, UPDATE ON financial_categories, ledger_entries, business_calendar_context TO app_user;
GRANT SELECT ON ledger_entry_history TO app_user;
