#!/usr/bin/env bash
# Elle hazırlanan ekranı capture.sh ile aynı biçimde çeker: durum çubuğu sabit, wifi örtülü.
#   goldie-v4/shot.sh <udid> <çıktı.png>
set -euo pipefail
U=$1; OUT=$2
pin() { xcrun simctl status_bar "$U" override --time 9:41 --batteryState discharging --batteryLevel 100 \
  --cellularMode notSupported --wifiMode active --wifiBars 0 --dataNetwork hide; }
pin; sleep 0.8; pin; sleep 0.4
xcrun simctl io "$U" screenshot --type=png "$OUT" >/dev/null 2>&1
node "$(dirname "$0")/clean-statusbar.mjs" "$OUT" >/dev/null
sips -g pixelWidth -g pixelHeight "$OUT" | tail -2 | tr '\n' ' '; echo
