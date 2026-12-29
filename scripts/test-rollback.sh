#!/usr/bin/env bash
# Prova que a migração é aditiva e reversível, num Postgres local:
#   schema antes  ==  schema depois de (migração + reversão)
set -euo pipefail
cd "$(dirname "$0")/.."
ENGINE="${CONTAINER_ENGINE:-$(command -v podman || command -v docker)}"
C="${PG_CONTAINER:-gymchecker-pg}"
DB=gymchecker_rollback
ANTES=$(mktemp); DEPOIS=$(mktemp)
run() { "$ENGINE" exec -i "$C" psql -U postgres -v ON_ERROR_STOP=1 -q "$@"; }
dump() { "$ENGINE" exec "$C" pg_dump -U postgres --schema-only --no-owner -d "$DB" | grep -v '^--' | grep -v '^$' | grep -v '^\\\(un\)\?restrict'; }

run -d postgres -c "drop database if exists $DB with (force)" -c "create database $DB"
for f in supabase/tests/bootstrap/0[01]_*.sql; do run -d "$DB" < "$f" >/dev/null; done
dump > "$ANTES"
for f in supabase/migrations/*.sql; do run -d "$DB" < "$f" >/dev/null; done
for f in $(ls -r supabase/rollback/*.down.sql); do run -d "$DB" < "$f" >/dev/null; done
dump > "$DEPOIS"
if diff -u "$ANTES" "$DEPOIS"; then
  echo "OK: reversão devolve o schema idêntico ao original"
else
  echo "FALHOU: schema difere após reversão"; exit 1
fi
run -d postgres -c "drop database $DB with (force)"
rm -f "$ANTES" "$DEPOIS"
