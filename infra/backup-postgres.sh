#!/bin/sh
set -eu
: "${ADMIN_DATABASE_URL:?Set authorized backup connection string}"
[ "$#" -eq 1 ] || { echo "Usage: $0 NEW_BACKUP.dump" >&2; exit 2; }
[ ! -e "$1" ] || { echo "Backup exists; choose a different name." >&2; exit 2; }
umask 077
pg_dump --format=custom --no-owner --no-acl --file="$1" "$ADMIN_DATABASE_URL"
pg_restore --list "$1" >/dev/null
echo "Backup archive readable. Rehearse restore into a separate database."
