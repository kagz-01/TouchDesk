#!/usr/bin/env bash
set -euo pipefail
umask 077

fail() {
  printf '[backup] ERROR: %s\n' "$1" >&2
  exit 1
}

if [[ -z "${TOUCHLINE_BACKUP_DATABASE_URL:-}" ]]; then
  fail "TOUCHLINE_BACKUP_DATABASE_URL is not configured"
fi
if [[ -z "${TOUCHLINE_BACKUP_RCLONE_CONFIG:-}" ]]; then
  fail "TOUCHLINE_BACKUP_RCLONE_CONFIG is not configured"
fi
if [[ -z "${TOUCHLINE_BACKUP_RCLONE_REMOTE:-}" ]]; then
  fail "TOUCHLINE_BACKUP_RCLONE_REMOTE is not configured"
fi
if [[ -z "${TOUCHLINE_BACKUP_AGE_RECIPIENT:-}" ]]; then
  fail "TOUCHLINE_BACKUP_AGE_RECIPIENT is not configured"
fi

case "$TOUCHLINE_BACKUP_DATABASE_URL" in
  postgres://*|postgresql://*) ;;
  *) fail "backup database URL must use PostgreSQL" ;;
esac

if [[ "$TOUCHLINE_BACKUP_DATABASE_URL" =~ @[^/]*\.pooler\.supabase\.com:6543(/|\?|$) ]]; then
  fail "backup database URL must not use the Supabase transaction pooler"
fi

if [[ ! "$TOUCHLINE_BACKUP_RCLONE_REMOTE" =~ ^[[:alnum:]_-]+$ ]]; then
  fail "backup Drive remote name contains unsupported characters"
fi
if [[ ! "$TOUCHLINE_BACKUP_AGE_RECIPIENT" =~ ^age1[[:alnum:]]+$ ]]; then
  fail "backup encryption recipient is not a valid age public recipient"
fi

work_dir="$(mktemp -d)"
config_dir="$(mktemp -d)"
backup_date="$(date -u +%F)"
dump_file="$work_dir/touchdesk-$backup_date.dump"
encrypted_file="$work_dir/touchdesk-production-$backup_date.dump.age"
config_file="$config_dir/rclone.conf"
remote_dir="$TOUCHLINE_BACKUP_RCLONE_REMOTE:TouchDesk-Production-Backups"
backup_name="$(basename "$encrypted_file")"

cleanup() {
  rm -f -- "$dump_file" "$encrypted_file" "$config_file"
  rmdir -- "$work_dir" "$config_dir"
}
trap cleanup EXIT

printf '%s' "$TOUCHLINE_BACKUP_RCLONE_CONFIG" > "$config_file"
chmod 600 "$config_file"
unset TOUCHLINE_BACKUP_RCLONE_CONFIG

if ! awk -v section="[$TOUCHLINE_BACKUP_RCLONE_REMOTE]" '
  $0 == section { in_section = 1; next }
  /^\[/ { in_section = 0 }
  in_section && $0 == "type = drive" { found = 1 }
  END { exit !found }
' "$config_file"; then
  fail "configured backup remote is not Google Drive"
fi

if ! rclone --config "$config_file" listremotes | grep -Fxq "${TOUCHLINE_BACKUP_RCLONE_REMOTE}:"; then
  fail "configured Google Drive remote was not found"
fi

printf '[backup] Creating encrypted database backup for %s (UTC)\n' "$backup_date"
pg_dump \
  --format=custom \
  --no-owner \
  --no-acl \
  --file="$dump_file" \
  "$TOUCHLINE_BACKUP_DATABASE_URL"
unset TOUCHLINE_BACKUP_DATABASE_URL
[[ -s "$dump_file" ]] || fail "database dump is empty"

age \
  --encrypt \
  --recipient "$TOUCHLINE_BACKUP_AGE_RECIPIENT" \
  --output "$encrypted_file" \
  "$dump_file"
[[ -s "$encrypted_file" ]] || fail "encrypted database dump is empty"
rm -f -- "$dump_file"

rclone --config "$config_file" mkdir "$remote_dir"
rclone --config "$config_file" copyto "$encrypted_file" "$remote_dir/$backup_name"
rclone --config "$config_file" check "$work_dir" "$remote_dir" \
  --include "$backup_name" \
  --one-way

# The backup folder is dedicated to these encrypted snapshots; old snapshots
# are permanently removed only after the new upload has passed checksum checks.
rclone --config "$config_file" --drive-use-trash=false delete "$remote_dir" \
  --min-age 720h \
  --max-depth 1 \
  --include 'touchdesk-production-*.dump.age'

printf '[backup] Encrypted backup uploaded and verified; 30-day retention applied\n'
