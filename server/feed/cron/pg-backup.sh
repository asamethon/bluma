#!/usr/bin/env bash
#
# Akış veritabanının gecelik yedeği (root crontab'ından, bkz. README §5).
#
#   1) pg_dump (özel biçim, sıkıştırılmış) → /var/backups/bluma-feed
#   2) Sunucu DIŞINA kopya: rclone ile BACKUP_REMOTE'a (R2 ya da ikinci konum).
#      Sunucu dışı kopya ZORUNLU: BACKUP_REMOTE yoksa iş başarısız sayılır.
#   3) Yerelde ve uzakta 14 günden eski yedekleri siler.
#   4) Herhangi bir adım başarısız olursa yöneticiye e-posta (push-worker alert.js).
#
# Ortam: /etc/bluma/feed-backup.env  (BACKUP_REMOTE=r2:bluma-backups/feed gibi)
set -uo pipefail

ENV_FILE=/etc/bluma/feed-backup.env
LOCAL_DIR=/var/backups/bluma-feed
DB_NAME=${DB_NAME:-bluma_feed}
KEEP_DAYS=14
ALERT="/usr/bin/node /opt/bluma-push-worker/cron/alert.js"

run() {
  [[ -r "$ENV_FILE" ]] || { echo "$ENV_FILE okunamıyor"; return 1; }
  # shellcheck disable=SC1090
  set -a; . "$ENV_FILE"; set +a
  [[ -n "${BACKUP_REMOTE:-}" ]] || { echo "BACKUP_REMOTE tanımsız: sunucu dışı kopya olmadan yedek sayılmaz"; return 1; }

  mkdir -p "$LOCAL_DIR" && chmod 700 "$LOCAL_DIR"
  local file="$LOCAL_DIR/feed-$(date -u +%Y%m%d-%H%M).dump"
  sudo -u postgres pg_dump --format=custom --compress=6 "$DB_NAME" > "$file" || return 1
  [[ -s "$file" ]] || { echo "boş döküm: $file"; return 1; }
  chmod 600 "$file"

  rclone copy "$file" "$BACKUP_REMOTE" || return 1
  find "$LOCAL_DIR" -name 'feed-*.dump' -mtime +$KEEP_DAYS -delete
  rclone delete --min-age "${KEEP_DAYS}d" "$BACKUP_REMOTE" || return 1
  echo "yedek tamam: $file ($(du -h "$file" | cut -f1)) → $BACKUP_REMOTE"
}

OUTPUT=$(run 2>&1)
STATUS=$?
printf '%s\n' "$OUTPUT" | logger -t bluma-feed-backup
if [[ $STATUS -ne 0 ]]; then
  printf '%s\n' "$OUTPUT" | $ALERT "feed pg-backup" 2>&1 | logger -t bluma-feed-backup
fi
exit $STATUS
