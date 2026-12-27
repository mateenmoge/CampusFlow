#!/usr/bin/env bash
# Checks the CampusFlow database password against the live pooler.
#
#   bash scripts/check-db-connection.sh            # uses .secrets/db-password.txt
#   PGPASSWORD=... bash scripts/check-db-connection.sh
#
# Exits non-zero if the password in the file is not the one currently active,
# which is exactly what happens until the dashboard password reset is done.
set -uo pipefail

REF="bwxvbvgqhrpjauxtafhm"
POOLER="aws-0-ap-south-1.pooler.supabase.com"
SECRET_FILE="$(dirname "$0")/../.secrets/db-password.txt"

if [ -z "${PGPASSWORD:-}" ]; then
  if [ ! -f "$SECRET_FILE" ]; then
    echo "No PGPASSWORD set and $SECRET_FILE not found." >&2
    exit 2
  fi
  # last non-comment, non-empty line
  PGPASSWORD=$(grep -v '^\s*#' "$SECRET_FILE" | grep -v '^\s*$' | tail -1)
  export PGPASSWORD
fi

fail=0
for port in 5432 6543; do
  if out=$(psql "host=$POOLER port=$port user=postgres.$REF dbname=postgres sslmode=require connect_timeout=15" \
        -tAc "select 'ok', current_user" 2>&1); then
    echo "port $port: OK ($out)"
  else
    echo "port $port: FAILED — $(echo "$out" | tail -1)"
    fail=1
  fi
done

if [ "$fail" -eq 0 ]; then
  echo "Password in $(basename "$SECRET_FILE") is active."
else
  echo "Password not active yet. Apply it in Supabase: Project Settings -> Database -> Reset database password."
fi
exit "$fail"
