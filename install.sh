#!/bin/sh
set -eu
cd "$(dirname "$0")"
umask 077
if [ ! -f .env ]; then
  url=${1:-http://localhost:3000}
  port=${2:-3000}
  printf '%s\n' "$url" | grep -Eq '^https?://[a-zA-Z0-9.-]+(:[0-9]+)?$' || exit 2
  case "$port" in *[!0-9]*|'') exit 2;; esac
  password=$(openssl rand -hex 32)
  printf 'DB_PASSWORD=%s\nORIGIN=%s\nGAME_PORT=%s\n' "$password" "$url" "$port" > .env
fi
docker compose up -d --build --wait --wait-timeout 100
