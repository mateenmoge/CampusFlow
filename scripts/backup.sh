#!/usr/bin/env bash
# Dumps the CampusFlow public schema to a timestamped file in .backups/ (gitignored).
#
#   bash scripts/backup.sh
#
# Uses the session pooler (port 5432) because the direct host (db.<ref>.supabase.co)
# is IPv6-only and unreachable from IPv4 networks. Read the password from
# .secrets/db-password.txt unless PGPASSWORD is already set.
#
# This is a manual backup. Supabase free plan has no automated backups — see
# SUBMISSION_CHECKLIST.md. Take one before every demo rehearsal.
set -euo pipefail

REF="bwxvbvgqhrpjauxtafhm"
POOLER="aws-0-ap-south-1.pooler.supabase.com"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SECRET_FILE="$ROOT/.secrets/db-password.txt"
OUT_DIR="$ROOT/.backups"

mkdir -p "$OUT_DIR"

if [ -z "${PGPASSWORD:-}" ]; then
  [ -f "$SECRET_FILE" ] || { echo "No PGPASSWORD and no $SECRET_FILE" >&2; exit 2; }
  PGPASSWORD=$(grep -v '^\s*#' "$SECRET_FILE" | grep -v '^\s*$' | tail -1)
  export PGPASSWORD
fi

STAMP=$(date -u +%Y%m%dT%H%M%SZ)
OUT="$OUT_DIR/campusflow-$STAMP.sql"

echo "Dumping public schema to $OUT ..."
# pg_dump has no --sslmode flag; TLS is requested via PGSSLMODE.
export PGSSLMODE=require

pg_dump \
  --host="$POOLER" \
  --port=5432 \
  --username="postgres.$REF" \
  --dbname=postgres \
  --schema=public \
  --no-owner \
  --no-privileges \
  --clean --if-exists \
  --file="$OUT"

SIZE=$(du -h "$OUT" | cut -f1)
echo "Done: $OUT ($SIZE)"
echo "Restore with:  psql 'host=$POOLER port=5432 user=postgres.$REF dbname=postgres sslmode=require' -f $OUT"
