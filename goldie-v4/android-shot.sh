#!/usr/bin/env bash
# Play kareleri: Android emülatöründe (emulator-5580) o anki ekranın ham görüntüsü → goldie-v4/raw/android/<sahne>.png
# Durum çubuğu SystemUI demo kipiyle sabitlenir (9:41, dolu pil, ağ/bildirim simgesi yok).
#   goldie-v4/android-shot.sh <sahne>   (OUT_DIR ile başka klasör, ör. raw-en/pixel-10-pro)
set -euo pipefail
cd "$(dirname "$0")"
adb5() { ~/Library/Android/sdk/platform-tools/adb -s emulator-5580 "$@"; }
d() { adb5 shell am broadcast -a com.android.systemui.demo -e command "$@" >/dev/null; }
d enter; d clock -e hhmm 0941; d battery -e level 100 -e plugged false -e powersave false
d network -e wifi hide -e mobile hide -e airplane hide -e nosim false; d notifications -e visible false
d status -e volume hide -e bluetooth hide -e location hide -e alarm hide -e sync hide -e tty hide -e eri hide -e mute hide -e speakerphone hide -e cast hide -e hotspot hide -e managed_profile hide -e zen hide
sleep 0.8
OUT=${OUT_DIR:-raw/android}
mkdir -p "$OUT"
adb5 exec-out screencap -p > "$OUT/$1.png"
sips -g pixelWidth -g pixelHeight "$OUT/$1.png" | tail -2 | tr '\n' ' '; echo
node clean-statusbar.mjs "$OUT/$1.png" >/dev/null
