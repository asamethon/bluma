#!/usr/bin/env bash
# Ham kareleri her yönün goldie out/raw düzenine kopyalar (A koyu, B ve C açık) ve manifest yazar.
#   goldie-v4/stage-raw.sh <sahne...>
set -euo pipefail
cd "$(dirname "$0")"
for dir in ${DIRS:-a-gece b-tipo c-dergi}; do
  app=light; [ "$dir" = a-gece ] && app=dark
  raw="$PWD/$dir/out/raw/iphone-6.9"; mkdir -p "$raw"
  shots=""
  for s in "$@"; do cp "raw/$app/$s.png" "$raw/$s.png"; shots="$shots{\"sceneId\":\"$s\",\"file\":\"$raw/$s.png\"},"; done
  printf '{"device":"iphone-6.9","udid":"%s","capturedAt":"%s","screenshots":[%s],"preview":null}\n' \
    "$(cat sim.udid)" "$(date -u +%FT%TZ)" "${shots%,}" > "$raw/manifest.json"
done
echo staged
