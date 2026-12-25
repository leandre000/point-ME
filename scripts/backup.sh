#!/bin/sh
# Usage: DATABASE_URL=... BACKUP_PASSPHRASE=... sh scripts/backup.sh out.dump.gpg
set -eu
: "${DATABASE_URL:?}" "${BACKUP_PASSPHRASE:?}"
umask 077
tmp=$(mktemp); trap 'rm -f "$tmp"' EXIT
pg_dump "$DATABASE_URL" --format=custom --no-owner --no-privileges --file="$tmp"
printf %s "$BACKUP_PASSPHRASE" | gpg --batch --yes --pinentry-mode loopback --passphrase-fd 0 --symmetric --cipher-algo AES256 --output "$1" "$tmp"
echo "Wrote $1"
