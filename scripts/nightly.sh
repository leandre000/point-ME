#!/bin/bash
# One night of backups: dump, encrypt, store in the bucket, download it again, restore it into an empty database, compare, then delete old backups.
# A backup that was never restored is only a hope, so every night restores its own.
# Needs Docker, the AWS CLI, DATABASE_URL, TARGET_DATABASE_URL (empty, thrown away afterwards), BACKUP_PASSPHRASE, BACKUP_ENDPOINT, BACKUP_BUCKET and AWS_ keys.
set -euo pipefail
: "${DATABASE_URL:?}" "${TARGET_DATABASE_URL:?}" "${BACKUP_PASSPHRASE:?}" "${BACKUP_ENDPOINT:?}" "${BACKUP_BUCKET:?}"
KEEP_DAYS=30 # People who delete their account must not live on in backups for longer.
export AWS_REQUEST_CHECKSUM_CALCULATION=when_required AWS_RESPONSE_CHECKSUM_VALIDATION=when_required
s3() { aws s3 "$@" --endpoint-url "$BACKUP_ENDPOINT"; }
key="daily/$(date -u +%F).dump.gpg"
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT; chmod 777 "$work"

docker run --rm --network host -e DATABASE_URL -e TARGET_DATABASE_URL -e BACKUP_PASSPHRASE -v "$PWD/scripts:/scripts:ro" -v "$work:/w" postgres:17 sh -euc '
  apt-get -qq update >/dev/null && apt-get -qq install -y gnupg >/dev/null 2>&1
  psql "$DATABASE_URL" -Atc "select (select count(*) from users), (select count(*) from jobs)" > /w/before
  sh /scripts/backup.sh /w/up.gpg; chmod 644 /w/up.gpg'
s3 cp --only-show-errors "$work/up.gpg" "s3://$BACKUP_BUCKET/$key"
s3 cp --only-show-errors "s3://$BACKUP_BUCKET/$key" "$work/down.gpg"
cmp "$work/up.gpg" "$work/down.gpg"
docker run --rm --network host -e TARGET_DATABASE_URL -e BACKUP_PASSPHRASE -v "$PWD/scripts:/scripts:ro" -v "$work:/w" postgres:17 sh -euc '
  apt-get -qq update >/dev/null && apt-get -qq install -y gnupg >/dev/null 2>&1
  sh /scripts/restore.sh /w/down.gpg
  psql "$TARGET_DATABASE_URL" -Atc "select (select count(*) from users), (select count(*) from jobs)" > /w/after'
IFS='|' read -r users jobs < "$work/before"; IFS='|' read -r users2 jobs2 < "$work/after"
echo "People and jobs before: $users, $jobs. Restored: $users2, $jobs2."
# New people may have joined between the count and the dump, never the other way round.
[ "$users2" -ge "$users" ] && [ "$jobs2" -ge "$jobs" ] && [ "$users2" -gt 0 ]

oldest=$(date -u -d "$KEEP_DAYS days ago" +%F)
s3 ls "s3://$BACKUP_BUCKET/daily/" | awk '{print $4}' | while read -r name; do
  day=${name%%.*}
  if [[ "$day" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ && "$day" < "$oldest" ]]; then s3 rm --only-show-errors "s3://$BACKUP_BUCKET/daily/$name"; echo "Deleted $day, older than $KEEP_DAYS days"; fi
done
echo "Stored $key"

# For the System page. The backup is good even if this note fails.
docker run --rm --network host -e DATABASE_URL postgres:17 psql "$DATABASE_URL" -qc "INSERT INTO marks (\"key\", \"at\", \"note\") VALUES ('backup', now(), '$key') ON CONFLICT (\"key\") DO UPDATE SET \"at\" = now(), \"note\" = '$key'" || echo "The System page will not show this backup."
