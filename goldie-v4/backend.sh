#!/bin/zsh
# Yerel demo arka ucu: Firebase emülatörü + görsel sunucu + akış API'si, dil başına ayrı veri.
#   ./backend.sh start <tr|en>   ./backend.sh stop   ./backend.sh fresh <tr|en>
# PID'ler $S/*.pid içinde; yalnız bunlar durdurulur. Postgres ayrı (pg_ctl).
set -e
HERE=${0:A:h}; ROOT=${HERE:h}; S=/private/tmp/claude-501/s/138109931314/scratchpad
db() { [[ $1 == en ]] && echo bluma_feed_en_dev || echo bluma_feed_dev; }
fb() { [[ $1 == en ]] && echo goldie-data/fb-en || echo goldie-data/fb; }
FLAGS='{"feed":true,"chapterSong":true,"paragraphComments":true,"chapterEnd":true,"premiere":true,"questions":true,"loyalReaders":true,"presence":true,"scheduledPublish":true,"publishSheet":true,"chapterAttachments":true}'

stop_pid() { local f=$S/$1.pid; [[ -f $f ]] || return 0; local p=$(cat $f); kill -$2 $p 2>/dev/null || true
  for i in {1..60}; do kill -0 $p 2>/dev/null || break; sleep 1; done; rm -f $f; }

case $1 in
start)
  L=${2:?dil}; cd $ROOT
  if [[ ! -f $S/emu.pid ]]; then
    firebase emulators:start --only auth,firestore --project demo-bluma-local --config firebase.emulators.json \
      --import $(fb $L) --export-on-exit $(fb $L) > $S/emu.log 2>&1 &
    echo $! > $S/emu.pid
    for i in {1..60}; do grep -q "All emulators ready" $S/emu.log && break; sleep 1; done
  fi
  [[ -f $S/static.pid ]] || { (cd goldie-data && python3 -m http.server 8799 --bind 127.0.0.1 > $S/static.log 2>&1 & echo $! > $S/static.pid) }
  (cd server/feed && DATABASE_URL=postgres://bluma@localhost:5439/$(db $L) PORT=8798 FIREBASE_PROJECT_ID=demo-bluma-local \
    FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 FIRESTORE_EMULATOR_HOST=127.0.0.1:8787 GCLOUD_PROJECT=demo-bluma-local \
    FEATURE_FLAGS=$FLAGS nohup node index.js > $S/api.log 2>&1 & echo $! > $S/api.pid)
  sleep 3; curl -s -o /dev/null -w "api %{http_code}\n" http://127.0.0.1:8798/health || true
  echo "$L $(cat $S/emu.pid) $(cat $S/static.pid) $(cat $S/api.pid)" > $S/backend.lang ;;
stop)
  stop_pid api TERM; stop_pid static TERM; stop_pid emu INT; rm -f $S/backend.lang ;;
fresh)
  # Prömiyer odasını yeniden aç (10 dk önce başladı) ve akışı "şimdi"ye kaydır.
  L=${2:?dil}; URL=postgres://bluma@localhost:5439/$(db $L)
  (cd $ROOT/server/feed && DATABASE_URL=$URL node scripts/seed-author-demo.js --story demo_sontren > $S/seed-author.log 2>&1) || { tail -5 $S/seed-author.log; exit 1; }
  psql $URL -q -c "WITH d AS (SELECT (now() - interval '6 minutes') - max(created_at) AS v FROM posts WHERE parent_id IS NULL)
    UPDATE posts SET created_at = created_at + d.v, poll_ends_at = poll_ends_at + d.v FROM d"
  [[ $L == en ]] && node $ROOT/goldie-data/en/pg-en.mjs $URL
  psql $URL -tA -c "SELECT 'oda', ends_at > now() FROM premieres WHERE chapter_id = 'demo_sontren_c12'" ;;
esac
