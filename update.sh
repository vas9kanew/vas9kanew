#!/bin/sh
set -eu
cd "$(dirname "$0")"
test -f .env
test -z "$(git status --porcelain)" || { echo 'Commit local changes first'; exit 1; }
echo "Current commit: $(git rev-parse HEAD)"
./backup.sh
git pull --ff-only
./install.sh
