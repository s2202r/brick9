#!/usr/bin/env bash
# deploy/restore.sh <backup.tar.gz> — puts the database and all files back to a backup.
# What is there now is kept beside it as data.before-<time>, and .env stays as it is.

set -euo pipefail
source "$(dirname "$(readlink -f "$0")")/lib.sh"
FILE=$(readlink -f "${1:?Usage: restore.sh /opt/backups/${APP}_....tar.gz}")
tar -tzf "$FILE" db.tar data/vault.key generated.env >/dev/null || die "$FILE is not a backup of $APP."
[[ -f "$PROJECT_DIR/.env" ]] || die "$PROJECT_DIR/.env is missing. The backup holds a copy."
cd "$PROJECT_DIR"

echo "This puts $APP back to $(basename "$FILE"). Everything entered since then goes."
read -r -p "Type $APP to go on: " answer
[[ "$answer" == "$APP" ]] || die "Stopped. Nothing was changed."

NEW=$(mktemp -d "$PROJECT_DIR/.restore.XXXXXX")
trap 'rm -rf "$NEW"' EXIT
tar --xattrs --xattrs-include='*' -xzf "$FILE" -C "$NEW"
mkdir "$NEW/data/db"
tar -xpf "$NEW/db.tar" -C "$NEW/data/db"
chown -R 100:101 "$NEW/data/db" "$NEW/data/vault.key"
chmod 700 "$NEW/data" "$NEW/data/db"

OLD="data.before-$(date -u +%Y%m%dT%H%M%SZ)"
[[ ! -f generated.env ]] || "${COMPOSE[@]}" down
[[ ! -d data ]] || mv data "$OLD"
[[ ! -f generated.env ]] || cp -p generated.env "$OLD/generated.env"
mv "$NEW/data" data
mv "$NEW/generated.env" generated.env
"$REPO_DIR/deploy/deploy.sh"
echo ""
echo "Restored. When all is well: rm -rf $PROJECT_DIR/$OLD"
