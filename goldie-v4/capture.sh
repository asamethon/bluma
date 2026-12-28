#!/usr/bin/env bash
# v4 mağaza kareleri: ham çekim. goldie capture yerine (goldie "iPhone 17 Pro Max" adlı paylaşılan
# simülatörü yeniden başlatıyor), ayrı "Bluma Goldie 6.9" simülatöründe aynı adımlar:
# durum çubuğu sabitle → argent akışı → tam çözünürlük ekran görüntüsü → goldie-v4/raw/<görünüm>/<sahne>.png
#   goldie-v4/capture.sh <light|dark> <sahne...>
#   SIM_UDID, OUT_DIR, FLOW_PREFIX (v4 | v4en) ile başka simülatör/dil.
set -euo pipefail
cd "$(dirname "$0")/.."
UDID=${SIM_UDID:-$(cat goldie-v4/sim.udid)}
APPEARANCE=$1; shift
ARGENT=/Users/sametbalci/.npm/_npx/2c986d5bdaf4cb97/node_modules/.bin/argent
OUT=${OUT_DIR:-goldie-v4/raw/$APPEARANCE}
PREFIX=${FLOW_PREFIX:-v4}
mkdir -p "$OUT"

pin() {
  # Yalnız saat ve dolu pil: hücresel gizli, wifi 0 çubuk (görünmez), veri tipi gizli.
  xcrun simctl status_bar "$UDID" override --time 9:41 --batteryState discharging --batteryLevel 100 \
    --cellularMode notSupported --wifiMode active --wifiBars 0 --dataNetwork hide
}

xcrun simctl ui "$UDID" appearance "$APPEARANCE"
pin
for scene in "$@"; do
  echo "> $scene ($APPEARANCE)"
  if [[ -n "${RELAUNCH:-}" ]]; then
    # Önceki sahneden açık kalan sayfa (ör. soru sayfası) sonraki akışın dokunuşlarını yutmasın.
    xcrun simctl terminate "$UDID" com.asamethon.bluma.local >/dev/null 2>&1 || true
    xcrun simctl launch "$UDID" com.asamethon.bluma.local >/dev/null; sleep 7
  fi
  PB="goldie-v4/pasteboard/$PREFIX-$scene.txt"
  [[ -f "$PB" ]] && xcrun simctl pbcopy "$UDID" < "$PB"
  "$ARGENT" flow run "$PREFIX-$scene" --device "$UDID"
  pin; sleep 0.8; pin; sleep 0.4
  xcrun simctl io "$UDID" screenshot --type=png "$OUT/$scene.png" >/dev/null 2>&1
  node goldie-v4/clean-statusbar.mjs "$OUT/$scene.png" >/dev/null
  sips -g pixelWidth -g pixelHeight "$OUT/$scene.png" | tail -2 | tr '\n' ' '; echo
done
