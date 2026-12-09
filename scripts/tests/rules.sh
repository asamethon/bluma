#!/bin/sh
# Firestore kural testleri: ayrı emülatörde (8790, yerel 8787 ile çakışmaz) ve SIRALI.
# likeCounter.rules.test.cjs emülatöre geçici olarak katı kural yüklüyor; paralel koşuda
# öteki dosyalar o kurala çarpıp 403 alır. Betik package.json'a girmez: oradaki
# "scripts" alanı OTA fingerprint'ine dahil, eklemek runtime'ı kaydırır.
# Kullanım: sh scripts/tests/rules.sh
cd "$(dirname "$0")/../.." || exit 1
exec firebase emulators:exec --only firestore --project demo-bluma-rules --config firebase.rules-test.json \
  "node --test --test-concurrency=1 scripts/tests/*.rules.test.cjs"
