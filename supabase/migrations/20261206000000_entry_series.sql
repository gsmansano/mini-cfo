CREATE TABLE entry_series (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES businesses(id),
  kind varchar NOT NULL CHECK (kind IN ('recurring', 'installments')),
  template jsonb NOT NULL,
  frequency varchar CHECK (frequency IN ('day', 'week', 'month', 'year')),
  interval_count integer CHECK (interval_count >= 1),
  start_date date NOT NULL,
  end_date date,
  occurrence_count integer CHECK (occurrence_count >= 1),
  generated_through date,
  ended_on date,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by_user_id uuid NOT NULL REFERENCES users(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by_user_id uuid REFERENCES users(id),
  deleted_at timestamptz,
  deleted_by_user_id uuid REFERENCES users(id),
  CONSTRAINT uq_entry_series_business_id UNIQUE (business_id, id),
  CONSTRAINT chk_entry_series_rule CHECK (
    (kind = 'recurring' AND frequency IS NOT NULL AND interval_count IS NOT NULL
      AND (end_date IS NULL OR occurrence_count IS NULL))
    OR (kind = 'installments' AND frequency IS NULL AND interval_count IS NULL
      AND end_date IS NULL AND occurrence_count IS NOT NULL)
  ),
  CONSTRAINT chk_entry_series_end CHECK (end_date IS NULL OR end_date >= start_date)
);
CREATE INDEX idx_entry_series_business ON entry_series(business_id);

CREATE TABLE entry_series_occurrences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  series_id uuid NOT NULL,
  occurrence_index integer NOT NULL CHECK (occurrence_index >= 0),
  entry_group_id uuid NOT NULL,
  edited boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_entry_series_occurrences_series
    FOREIGN KEY (business_id, series_id) REFERENCES entry_series(business_id, id),
  CONSTRAINT uq_entry_series_occurrences_index UNIQUE (series_id, occurrence_index),
  CONSTRAINT uq_entry_series_occurrences_group UNIQUE (entry_group_id)
);
CREATE INDEX idx_entry_series_occurrences_business_series ON entry_series_occurrences(business_id, series_id);

CREATE FUNCTION app.owns_installment_series(target_business_id uuid, target_series_id uuid) RETURNS boolean
LANGUAGE sql STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.entry_series s
    WHERE s.business_id = target_business_id
      AND s.id = target_series_id
      AND s.kind = 'installments'
      AND s.created_by_user_id = app.current_user_id()
  )
$$;

ALTER TABLE entry_series ENABLE ROW LEVEL SECURITY;
ALTER TABLE entry_series FORCE ROW LEVEL SECURITY;
ALTER TABLE entry_series_occurrences ENABLE ROW LEVEL SECURITY;
ALTER TABLE entry_series_occurrences FORCE ROW LEVEL SECURITY;

CREATE POLICY series_read ON entry_series FOR SELECT
USING (
  business_id = app.current_business_id()
  AND (
    app.member_role() IN ('owner', 'viewer')
    OR (app.member_role() = 'staff' AND created_by_user_id = app.current_user_id())
  )
);
CREATE POLICY series_insert ON entry_series FOR INSERT
WITH CHECK (
  business_id = app.current_business_id()
  AND created_by_user_id = app.current_user_id()
  AND (
    app.member_role() = 'owner'
    OR (app.member_role() = 'staff' AND kind = 'installments')
  )
);
CREATE POLICY series_update ON entry_series FOR UPDATE
USING (business_id = app.current_business_id() AND app.member_role() = 'owner')
WITH CHECK (business_id = app.current_business_id() AND app.member_role() = 'owner');

CREATE POLICY occurrences_read ON entry_series_occurrences FOR SELECT
USING (
  business_id = app.current_business_id()
  AND (
    app.member_role() IN ('owner', 'viewer')
    OR (app.member_role() = 'staff' AND app.owns_installment_series(business_id, series_id))
  )
);
CREATE POLICY occurrences_insert ON entry_series_occurrences FOR INSERT
WITH CHECK (
  business_id = app.current_business_id()
  AND (
    app.member_role() = 'owner'
    OR (app.member_role() = 'staff' AND app.owns_installment_series(business_id, series_id))
  )
);
CREATE POLICY occurrences_update ON entry_series_occurrences FOR UPDATE
USING (business_id = app.current_business_id() AND app.member_role() = 'owner')
WITH CHECK (business_id = app.current_business_id() AND app.member_role() = 'owner');

GRANT SELECT, INSERT, UPDATE ON entry_series, entry_series_occurrences TO app_user;
GRANT EXECUTE ON FUNCTION app.owns_installment_series(uuid, uuid) TO app_user;
