#!/bin/zsh
# Gece setinin iki boyutunu çerçeveler: yamalı goldie (hero-below düzeni + geometri dökümü).
# Yama (goldie-0.3.1-hero-below.patch, goldie 0.3.1 dist/cli.js kopyasına uygulanır): LAYOUTS'a "hero-below" eklendi, GOLDIE_GEOM verilirse
# her karenin cihaz ve metin kutusu o dosyaya JSON satırı olarak yazılır (art.mjs süsleri buna göre koyar).
set -e
# DIRS="a-gece-en a-gece-63" ./frame.sh  → yalnız o klasörler
HERE=${0:A:h}
G=${GOLDIE_PATCHED:-/private/tmp/claude-501/s/138109931314/scratchpad/goldie-patched/dist/cli.js}
for d in ${=DIRS:-a-gece a-gece-play}; do
  GOLDIE_GEOM=$HERE/geom-$d.jsonl GOLDIE_CONFIG=$HERE/$d/goldie.config.ts node $G frame "$@"
done
