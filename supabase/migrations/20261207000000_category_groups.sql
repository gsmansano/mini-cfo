CREATE FUNCTION app.normalize_name(value text) RETURNS text
LANGUAGE sql IMMUTABLE
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT regexp_replace(
    lower(extensions.unaccent('extensions.unaccent'::regdictionary, btrim(coalesce(value, '')))),
    '\s+', ' ', 'g'
  )
$$;

GRANT EXECUTE ON FUNCTION app.normalize_name(text) TO app_user;

CREATE TABLE category_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES businesses(id),
  name varchar NOT NULL CHECK (btrim(name) <> ''),
  direction varchar NOT NULL CHECK (direction IN ('inflow', 'outflow')),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by_user_id uuid NOT NULL REFERENCES users(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by_user_id uuid REFERENCES users(id),
  deleted_at timestamptz,
  deleted_by_user_id uuid REFERENCES users(id),
  CONSTRAINT uq_category_groups_business_id_direction UNIQUE (business_id, id, direction)
);
CREATE UNIQUE INDEX uq_category_groups_live_name
  ON category_groups (business_id, direction, app.normalize_name(name))
  WHERE deleted_at IS NULL;

INSERT INTO category_groups (business_id, name, direction, created_by_user_id)
SELECT business_id,
  min(regexp_replace(btrim(macro_group), '\s+', ' ', 'g')),
  direction,
  (array_agg(created_by_user_id ORDER BY created_at, id))[1]
FROM financial_categories
GROUP BY business_id, direction, app.normalize_name(macro_group);

ALTER TABLE financial_categories ADD COLUMN group_id uuid;

UPDATE financial_categories c
SET group_id = g.id
FROM category_groups g
WHERE g.business_id = c.business_id
  AND g.direction = c.direction
  AND app.normalize_name(g.name) = app.normalize_name(c.macro_group);

ALTER TABLE financial_categories
  ALTER COLUMN group_id SET NOT NULL,
  ADD CONSTRAINT fk_financial_categories_group
    FOREIGN KEY (business_id, group_id, direction) REFERENCES category_groups(business_id, id, direction),
  ADD CONSTRAINT financial_categories_name_check CHECK (btrim(name) <> ''),
  DROP COLUMN macro_group;

CREATE INDEX idx_financial_categories_business_group ON financial_categories(business_id, group_id);
CREATE UNIQUE INDEX uq_financial_categories_live_name
  ON financial_categories (business_id, direction, app.normalize_name(name))
  WHERE deleted_at IS NULL;

ALTER TABLE category_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE category_groups FORCE ROW LEVEL SECURITY;

CREATE POLICY category_groups_member_read ON category_groups FOR SELECT
USING (business_id = app.current_business_id() AND app.member_role() IS NOT NULL);
CREATE POLICY category_groups_owner_insert ON category_groups FOR INSERT
WITH CHECK (business_id = app.current_business_id() AND app.member_role() = 'owner');
CREATE POLICY category_groups_owner_update ON category_groups FOR UPDATE
USING (business_id = app.current_business_id() AND app.member_role() = 'owner')
WITH CHECK (business_id = app.current_business_id() AND app.member_role() = 'owner');

GRANT SELECT, INSERT, UPDATE ON category_groups TO app_user;
