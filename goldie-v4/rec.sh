#!/usr/bin/env bash
# App Preview ham kaydı: simctl recordVideo arka planda, PID ile durdurulur (SIGINT dosyayı kapatır).
#   goldie-v4/rec.sh start <çıktı.mp4>   ·   goldie-v4/rec.sh stop
set -euo pipefail
U=$(cat /private/tmp/claude-501/s/138109931314/scratchpad/sim63.udid 2>/dev/null || cat /private/tmp/claude-501/s/138109931314/sim63.udid)
P=/private/tmp/claude-501/s/138109931314/scratchpad/rec.pid
case $1 in
  start) xcrun simctl status_bar "$U" override --time 9:41 --batteryState discharging --batteryLevel 100 \
           --cellularMode notSupported --wifiMode active --wifiBars 0 --dataNetwork hide
         nohup xcrun simctl io "$U" recordVideo --codec=h264 --force "$2" >/dev/null 2>&1 & echo $! > $P; sleep 1.2 ;;
  stop)  kill -INT "$(cat $P)"; while kill -0 "$(cat $P)" 2>/dev/null; do sleep 0.2; done; rm -f $P ;;
esac
