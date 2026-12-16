#!/bin/sh
# Run a previous revision without changing the active checkout.
set -eu
cd "$(dirname "$0")"
rev=$(git rev-parse --verify --end-of-options "${1:?Pass a trusted commit}^{commit}")
./backup.sh
work=$(mktemp -d)
git archive "$rev" | tar -x -C "$work"
docker compose --project-directory "$work" --env-file "$PWD/.env" -f "$work/compose.yaml" -p first-light up -d --build --wait
echo "Source: $work"
