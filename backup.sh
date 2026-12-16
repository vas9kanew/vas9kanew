#!/bin/sh
set -eu
cd "$(dirname "$0")"
umask 077
mkdir -p backups
target="backups/room-$(date -u +%Y%m%dT%H%M%SZ)-$$.dump"
docker compose exec -T db sh -c 'pg_dump -U game -Fc "$GAME_DB"' > "$target.partial"
docker compose exec -T db pg_restore --list < "$target.partial" >/dev/null
mv "$target.partial" "$target"
echo "$target"
