#!/usr/bin/env bash
set -euo pipefail

file="${1:?usage: scripts/restore_test.sh <backup.dump.gpg>}"
name="ellie-restore-test-$$"

trap 'docker rm -f "$name" >/dev/null 2>&1 || true' EXIT

docker run -d --name "$name" -e POSTGRES_PASSWORD=restore-test postgres:17 >/dev/null
until docker exec "$name" pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1; do sleep 1; done

docker exec -i "$name" psql -v ON_ERROR_STOP=1 -q -U postgres -d postgres <<'SQL'
DROP SCHEMA public;
CREATE ROLE app_user NOLOGIN;
CREATE SCHEMA extensions;
CREATE EXTENSION unaccent WITH SCHEMA extensions;
CREATE EXTENSION fuzzystrmatch WITH SCHEMA extensions;
SQL

gpg --decrypt --quiet "$file" \
  | docker exec -i "$name" pg_restore --exit-on-error --no-owner --no-privileges -U postgres -d postgres

echo "Restored $(basename "$file") into a throwaway Postgres 17. Rows per table:"
docker exec -i "$name" psql -v ON_ERROR_STOP=1 -At -F ' ' -U postgres -d postgres <<'SQL'
SELECT table_schema || '.' || table_name,
       (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM %I.%I', table_schema, table_name), false, true, '')))[1]::text
FROM information_schema.tables
WHERE table_schema IN ('public', 'app', 'supabase_migrations') AND table_type = 'BASE TABLE'
ORDER BY 1;
SQL
