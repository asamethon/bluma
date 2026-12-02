#!/usr/bin/env bash
#
# Geri yükleme denemesi: denenmemiş yedek yedek sayılmaz.
#
# En yeni yedeği SUNUCU DIŞINDAKİ kopyadan indirir (yerel kopyaya güvenmez),
# geçici bir veritabanına geri yükler, tablo satır sayılarını canlı
# veritabanıyla karşılaştırır ve geçici veritabanını siler. Canlı veritabanına
# dokunmaz. Haftada bir root crontab'ından; ilk kurulumda elle bir kez.
#
#   /opt/bluma-feed/feed/cron/restore-test.sh
set -uo pipefail

ENV_FILE=/etc/bluma/feed-backup.env
DB_NAME=${DB_NAME:-bluma_feed}
TEST_DB=bluma_feed_restore_test
WORK=$(mktemp -d)
ALERT="/usr/bin/node /opt/bluma-push-worker/cron/alert.js"
trap 'rm -rf "$WORK"; sudo -u postgres dropdb --if-exists "$TEST_DB" >/dev/null 2>&1' EXIT

count() { sudo -u postgres psql -tAc "SELECT count(*) FROM $2" "$1"; }

run() {
  # shellcheck disable=SC1090
  set -a; . "$ENV_FILE"; set +a
  local latest
  latest=$(rclone lsf --files-only "$BACKUP_REMOTE" | grep '^feed-.*\.dump$' | sort | tail -1)
  [[ -n "$latest" ]] || { echo "uzakta yedek yok: $BACKUP_REMOTE"; return 1; }
  rclone copy "$BACKUP_REMOTE/$latest" "$WORK" || return 1
  chmod 644 "$WORK/$latest" && chmod 755 "$WORK"

  sudo -u postgres dropdb --if-exists "$TEST_DB" && sudo -u postgres createdb "$TEST_DB" || return 1
  sudo -u postgres pg_restore --no-owner --exit-on-error -d "$TEST_DB" "$WORK/$latest" || return 1

  # Yedek gece alındığı için canlıdan biraz az olabilir; boş ya da çok
  # eksik tablo hatadır.
  local table live restored
  for table in schema_migrations users follows blocks conversations; do
    live=$(count "$DB_NAME" "$table") && restored=$(count "$TEST_DB" "$table") || return 1
    echo "$table: canlı $live, geri yüklenen $restored"
    if (( live > 0 && restored * 10 < live * 9 )); then
      echo "HATA: $table geri yüklemede %10'dan fazla eksik"; return 1
    fi
  done
  echo "geri yükleme denemesi tamam: $latest"
}

OUTPUT=$(run 2>&1)
STATUS=$?
printf '%s\n' "$OUTPUT" | logger -t bluma-feed-restore
printf '%s\n' "$OUTPUT"
if [[ $STATUS -ne 0 ]]; then
  printf '%s\n' "$OUTPUT" | $ALERT "feed restore-test" 2>&1 | logger -t bluma-feed-restore
fi
exit $STATUS
