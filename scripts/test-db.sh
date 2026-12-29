#!/usr/bin/env bash
# Roda os testes do banco num Postgres local (podman/docker), nunca no Supabase.
#   npm run test:db
# Recria o banco `gymchecker_test`, carrega a réplica do schema de produção,
# aplica as migrações de supabase/migrations e roda supabase/tests/*.test.sql.
set -euo pipefail

cd "$(dirname "$0")/.."
ENGINE="${CONTAINER_ENGINE:-$(command -v podman || command -v docker)}"
CONTAINER="${PG_CONTAINER:-gymchecker-pg}"
DB=gymchecker_test

if ! "$ENGINE" container inspect "$CONTAINER" >/dev/null 2>&1; then
  echo "Subindo Postgres 17 local ($CONTAINER)..."
  "$ENGINE" run -d --name "$CONTAINER" -e POSTGRES_PASSWORD=local docker.io/library/postgres:17 >/dev/null
fi
"$ENGINE" start "$CONTAINER" >/dev/null
until "$ENGINE" exec "$CONTAINER" pg_isready -U postgres -q; do sleep 1; done

psql_run() { "$ENGINE" exec -i "$CONTAINER" psql -U postgres -v ON_ERROR_STOP=1 -q "$@"; }

psql_run -d postgres -c "drop database if exists $DB with (force)" -c "create database $DB"
# Roles são globais no cluster: recria do zero para o stub não falhar.
psql_run -d postgres -c "drop role if exists anon; drop role if exists authenticated; drop role if exists service_role" 2>/dev/null || true

for f in supabase/tests/bootstrap/*.sql supabase/migrations/*.sql; do
  psql_run -d "$DB" < "$f" >/dev/null || { echo "ERRO ao carregar $f"; exit 1; }
done

fail=0
for t in supabase/tests/*.test.sql; do
  if out=$(psql_run -d "$DB" < "$t" 2>&1); then
    echo "PASSOU  $t ($(grep -c 'NOTICE:  ok:' <<<"$out") asserções)"
  else
    echo "FALHOU  $t"
    grep -E 'ERROR|FALHOU' <<<"$out" | head -5 | sed 's/^/        /'
    fail=1
  fi
done
exit $fail
