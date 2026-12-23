#!/usr/bin/env bash
# 3. tur: ham kareleri her (cihaz, dil) klasörünün goldie out/raw düzenine kopyalar ve manifest yazar.
set -euo pipefail
cd "$(dirname "$0")"
stage() { local dir=$1 dev=$2 src=$3 raw="$PWD/$1/out/raw/$2" shots=""
  mkdir -p "$raw"
  for s in reader song premiere paragraph feed loyal questions studio; do
    cp "$src/$s.png" "$raw/$s.png"; shots="$shots{\"sceneId\":\"$s\",\"file\":\"$raw/$s.png\"},"; done
  printf '{"device":"%s","udid":"local","capturedAt":"%s","screenshots":[%s],"preview":null}\n' "$dev" "$(date -u +%FT%TZ)" "${shots%,}" > "$raw/manifest.json"; }
stage a-gece-en iphone-6.9 raw-en/iphone-6.9
stage a-gece-63 iphone-6.3 raw/iphone-6.3
stage a-gece-63-en iphone-6.3 raw-en/iphone-6.3
stage a-gece-play-en pixel-10-pro raw-en/pixel-10-pro
echo staged
