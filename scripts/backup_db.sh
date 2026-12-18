#!/usr/bin/env bash
set -euo pipefail
umask 077

SERVICE="${BACKUP_PG_SERVICE:-ellie-prod}"
RECIPIENT="${BACKUP_GPG_RECIPIENT:?set BACKUP_GPG_RECIPIENT to the id or email of your GPG key}"
DIR="${BACKUP_DIR:-$HOME/ellie-backups}"
KEEP="${BACKUP_KEEP:-30}"
LOG="$DIR/backup.log"

mkdir -p "$DIR"
log() { printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*" | tee -a "$LOG"; }

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
target="$DIR/ellie-$stamp.dump.gpg"
partial="$target.partial"
trap 'rm -f "$partial"; log "backup failed"' ERR

pg_dump "service=$SERVICE" --format=custom --schema=public --schema=app --schema=supabase_migrations \
  | gpg --batch --yes --trust-model always --encrypt --recipient "$RECIPIENT" --output "$partial"
mv "$partial" "$target"
log "saved $(basename "$target") ($(du -h "$target" | cut -f1))"

ls -1t "$DIR"/ellie-*.dump.gpg | tail -n +"$((KEEP + 1))" | xargs -r rm -f --
