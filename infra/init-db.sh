#!/bin/sh
set -eu
# Password passed to psql as a quoted literal; not interpolated into SQL.
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -v app_password="$BR_APP_PASSWORD" <<'SQL'
CREATE ROLE briefready_app LOGIN NOSUPERUSER NOINHERIT NOBYPASSRLS PASSWORD :'app_password';
SQL
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -f /opt/briefready/db/schema.sql -f /opt/briefready/db/postgres.sql
