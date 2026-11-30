#!/usr/bin/env bash
# One-off: copy DATA (not schema) from the old Supabase Postgres into the VPS Postgres.
# The schema is created by Alembic when the backend starts.
#
#   SUPABASE_DATABASE_URL='postgresql://user:pass@host:5432/postgres' deploy/migrate-from-supabase.sh
#
# Uses a pg17 client container so it can dump older/newer Supabase versions.
set -euo pipefail
: "${SUPABASE_DATABASE_URL:?set SUPABASE_DATABASE_URL}"
DIR="${1:-$HOME/legalyst}"
cd "$DIR"
URL="${SUPABASE_DATABASE_URL/postgresql+psycopg:/postgresql:}"
DC="docker compose -f docker-compose.prod.yml --env-file .env.prod"

echo "Dumping public-schema data from Supabase..."
docker run --rm pgvector/pgvector:pg17 \
  pg_dump "$URL" --data-only --no-owner --no-acl --schema=public \
  --exclude-table=alembic_version --disable-triggers \
  | grep -v '^SET transaction_timeout' > /tmp/supabase-data.sql
# (the pg17 client emits a pg17-only SET that our pg16 server rejects)

echo "Restoring into VPS Postgres..."
$DC exec -T postgres psql -U legalyst -d legalyst -v ON_ERROR_STOP=1 < /tmp/supabase-data.sql
rm -f /tmp/supabase-data.sql

echo "Row counts:"
$DC exec -T postgres psql -U legalyst -d legalyst -c \
  "SELECT relname AS table, n_live_tup AS rows FROM pg_stat_user_tables ORDER BY relname;"
