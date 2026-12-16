#!/bin/sh
# Restore into a fresh database only. Never replace a running world.
set -eu
cd "$(dirname "$0")"
file=${1:?Pass a backup path}
test -r "$file"
database="recovery_$(date -u +%Y%m%d_%H%M%S)"
docker compose exec -T db createdb -U game "$database"
docker compose exec -T db pg_restore --single-transaction --no-owner -U game -d "$database" < "$file"
docker compose exec -T db psql -U game -d "$database" -c "SELECT count(*) AS rooms FROM rooms"
echo "$database"
