#!/bin/sh
# Restores into an EMPTY database. Usage: TARGET_DATABASE_URL=... BACKUP_PASSPHRASE=... sh scripts/restore.sh in.dump.gpg
set -eu
: "${TARGET_DATABASE_URL:?}" "${BACKUP_PASSPHRASE:?}"
n=$(psql "$TARGET_DATABASE_URL" -Atc "select count(*) from information_schema.tables where table_schema='public'")
[ "$n" = 0 ] || { echo "Target has $n tables. Restore only into an empty database." >&2; exit 1; }
umask 077
tmp=$(mktemp); trap 'rm -f "$tmp"' EXIT
printf %s "$BACKUP_PASSPHRASE" | gpg --batch --yes --pinentry-mode loopback --passphrase-fd 0 --output "$tmp" --decrypt "$1"
pg_restore --no-owner --no-privileges --exit-on-error --dbname="$TARGET_DATABASE_URL" "$tmp"
echo "Restored."
