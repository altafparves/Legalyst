#!/usr/bin/env bash
# Daily logical backup of the Legalyst database (run from cron on the VPS).
# Keeps the last 7 daily dumps. Usage: deploy/backup.sh [project_dir]
set -euo pipefail
DIR="${1:-$HOME/legalyst}"
OUT="${BACKUP_DIR:-$HOME/backups/legalyst}"
mkdir -p "$OUT"; chmod 700 "$OUT"
cd "$DIR"
STAMP="$(date +%Y%m%d-%H%M%S)"
docker compose -f docker-compose.prod.yml --env-file .env.prod exec -T postgres \
  pg_dump -U legalyst -d legalyst --no-owner | gzip > "$OUT/legalyst-$STAMP.sql.gz"
find "$OUT" -name 'legalyst-*.sql.gz' -mtime +7 -delete
echo "backup ok: $OUT/legalyst-$STAMP.sql.gz"
