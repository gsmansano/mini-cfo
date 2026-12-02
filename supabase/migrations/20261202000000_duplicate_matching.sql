CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS fuzzystrmatch WITH SCHEMA extensions;

GRANT USAGE ON SCHEMA extensions TO app_user;

CREATE FUNCTION app.normalize_description(value text) RETURNS text
LANGUAGE sql STABLE
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT regexp_replace(
    lower(extensions.unaccent('extensions.unaccent'::regdictionary, btrim(coalesce(value, '')))),
    '\s+', ' ', 'g'
  )
$$;

CREATE FUNCTION app.descriptions_match(a text, b text) RETURNS boolean
LANGUAGE sql STABLE
SET search_path = pg_catalog, pg_temp
AS $$
  WITH normalized AS (
    SELECT app.normalize_description(a) AS x, app.normalize_description(b) AS y
  )
  SELECT CASE
    WHEN x = y THEN true
    WHEN greatest(length(x), length(y)) <= 3 OR greatest(length(x), length(y)) > 255 THEN false
    ELSE extensions.levenshtein(x, y)
      <= CASE WHEN greatest(length(x), length(y)) <= 10 THEN 1 ELSE 2 END
  END
  FROM normalized
$$;

GRANT EXECUTE ON FUNCTION app.normalize_description(text), app.descriptions_match(text, text) TO app_user;
