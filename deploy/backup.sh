#!/usr/bin/env bash
# deploy/backup.sh — everything that cannot be made again, in one file:
# the database, all photos and papers, the key of the vault and both env files.
# cron runs it every night; run it by hand before anything risky.
#
# The file opens everything, so treat it like a password. Kept for 14 days.
# A backup on the same disk does not help when the disk is gone: set
# BACKUP_REMOTE in .env (an rclone remote such as offsite:brick9) for a copy elsewhere.

set -euo pipefail
source "$(dirname "$(readlink -f "$0")")/lib.sh"
umask 077
mkdir -p "$BACKUP_DIR"
cd "$PROJECT_DIR"
OUT="$BACKUP_DIR/${APP}_$(date -u +%Y%m%dT%H%M%SZ).tar.gz"
TMP=$(mktemp -d "$BACKUP_DIR/.$APP.XXXXXX")
trap 'rm -rf "$TMP"' EXIT

# A copy of the running database as it is on disk, complete in itself.
docker exec "$APP-db" pg_basebackup -U supabase_admin -D - -Ft -X fetch -c fast > "$TMP/db.tar"
tar -tf "$TMP/db.tar" backup_label >/dev/null
# The storage service notes the kind of each file (photo, PDF) in its extended attributes; without them nothing opens.
tar --xattrs --xattrs-include='*' -czf "$TMP/all.tar.gz" -C "$TMP" db.tar -C "$PROJECT_DIR" data/files data/vault.key generated.env .env
mv "$TMP/all.tar.gz" "$OUT"
echo "[$(date -Iseconds)] Backup OK: $OUT ($(du -h "$OUT" | cut -f1))"

find "$BACKUP_DIR" -maxdepth 1 -name "${APP}_*.tar.gz" -type f -mtime +14 -delete

REMOTE=$(env_value BACKUP_REMOTE)
if [[ -n "$REMOTE" ]]; then
  rclone copy "$OUT" "$REMOTE" --stats=0 --quiet || die "The copy to $REMOTE failed. The backup on this server is fine."
  echo "[$(date -Iseconds)] Copied to $REMOTE"
fi
