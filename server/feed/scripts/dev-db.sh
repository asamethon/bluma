#!/usr/bin/env bash
# YALNIZ YEREL: geliştirme Postgres'i (Homebrew pg_ctl). Veri kalıcı klasörde durur,
# yeniden başlatmada silinmez. Port 5433 (Homebrew'un 5432'deki servisine dokunmaz).
#
#   server/feed/scripts/dev-db.sh start|stop|status|setup [--viewer <uid>]
#
# setup: klasör yoksa initdb, bluma_feed_dev + bluma_feed_test oluşturur,
#        dev'e migrate + demo verisi (yanıt ağacı dahil) yükler. Var olanı silmez.
set -euo pipefail

PGDATA="${BLUMA_PGDATA:-$HOME/Library/Application Support/bluma-dev/pg}"
PORT="${BLUMA_PGPORT:-5433}"
SOCKDIR="$(dirname "$PGDATA")"
LOG="$SOCKDIR/pg.log"
URL="postgres://bluma@localhost:$PORT/bluma_feed_dev"
HERE="$(cd "$(dirname "$0")/.." && pwd)"

start() {
  if pg_ctl -D "$PGDATA" status >/dev/null 2>&1; then echo "dev-db: zaten çalışıyor ($PORT)"; return; fi
  pg_ctl -D "$PGDATA" -o "-p $PORT -k '$SOCKDIR'" -l "$LOG" -w start >/dev/null
  echo "dev-db: başladı → $URL"
}

case "${1:-status}" in
  start) start ;;
  stop) pg_ctl -D "$PGDATA" -m fast stop ;;
  status) pg_ctl -D "$PGDATA" status || true; echo "veri: $PGDATA" ;;
  setup)
    shift
    mkdir -p "$SOCKDIR"
    if [ ! -f "$PGDATA/PG_VERSION" ]; then initdb -D "$PGDATA" -U bluma --auth=trust -E UTF8 >/dev/null; fi
    start
    for db in bluma_feed_dev bluma_feed_test; do
      psql -h localhost -p "$PORT" -U bluma -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='$db'" | grep -q 1 \
        || createdb -h localhost -p "$PORT" -U bluma "$db"
    done
    cd "$HERE"
    DATABASE_URL="$URL" node migrate.js
    DATABASE_URL="$URL" node scripts/seed-demo.js --scenario full "$@"
    ;;
  *) echo "kullanım: $0 start|stop|status|setup [--viewer <uid>]" >&2; exit 2 ;;
esac
