#!/usr/bin/env bash
# Akış servisini (server/feed + server/shared) VPS'te günceller. Mac'te, repo
# içinde çalışır; sunucuya root SSH'ı ister. Kurulum: docs/VPS-KURULUM-FEED.md.
#
#   server/feed/scripts/deploy.sh <commit|dal|etiket> [--yes]
#   örnek: server/feed/scripts/deploy.sh origin/v4/faz2-6-guvenlik
#
# Adımlar:
#   1. git archive ile o commit'ten temiz kopya (çalışma ağacındaki
#      commit'lenmemiş değişiklikler GİTMEZ; test/ ve scripts/ hariç).
#   2. Sunucudaki mevcut kopya /opt/bluma-feed.prev'e alınır (geri dönüş).
#   3. rsync --delete: commit'te olmayan dosyalar sunucudan da silinir
#      (node_modules korunur; npm ci onu zaten baştan kurar).
#   4. npm ci --omit=dev: repodaki package-lock.json'daki ağaç birebir kurulur
#      (kilit package.json'la uyuşmazsa durur), sahiplik, göç.
#   5. bluma-feed-sync ve bluma-feed yeniden başlar; içeriden ve dışarıdan
#      /health beklenir. Sağlık gelmezse geri dönüş komutu yazılır.
#
# Göçler yalnız ileri gider: geri dönüş kodu eski hâline alır, şemayı değil.
# Göçler bu yüzden yalnız ekleme yapar (bkz. migrations/).
set -euo pipefail

HOST="${BLUMA_VPS:-root@76.13.254.132}"
DEST=/opt/bluma-feed
PUBLIC_HEALTH="${BLUMA_FEED_PUBLIC:-https://blumaapi.d4tecompany.com}/health"
PG_ENV='PGHOST=/var/run/postgresql PGDATABASE=bluma_feed'

REF="${1:-}"
[ -n "$REF" ] || { echo "kullanım: $0 <commit|dal|etiket> [--yes]" >&2; exit 2; }
ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT"
git fetch -q origin || echo "uyarı: git fetch olmadı, yerel bilgiyle devam" >&2
SHA="$(git rev-parse --verify "$REF^{commit}")"

echo "Gidecek: $SHA"
git log -1 --format='  %s (%an, %ar)' "$SHA"
CURRENT="$(ssh "$HOST" "cat $DEST/REVISION 2>/dev/null || echo bilinmiyor")"
echo "Sunucuda: $CURRENT"
if [ "$CURRENT" != bilinmiyor ] && git cat-file -e "$CURRENT^{commit}" 2>/dev/null; then
  echo "Değişen dosyalar:"
  git diff --stat "$CURRENT" "$SHA" -- server/feed server/shared | tail -15
  NEW_MIGRATIONS="$(git diff --name-only --diff-filter=A "$CURRENT" "$SHA" -- server/feed/migrations)"
  [ -n "$NEW_MIGRATIONS" ] && echo "Yeni göçler:" && echo "$NEW_MIGRATIONS" | sed 's/^/  /'
fi
if [ "${2:-}" != "--yes" ]; then
  read -r -p "Devam? (e/h) " answer
  [ "$answer" = "e" ] || { echo "Vazgeçildi."; exit 1; }
fi

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
git archive "$SHA" server/shared server/feed | tar -x -C "$TMP"
rm -rf "$TMP/server/feed/test" "$TMP/server/feed/scripts"
echo "$SHA" > "$TMP/server/REVISION"

echo "→ Geri dönüş kopyası: $DEST.prev"
ssh "$HOST" "rsync -a --delete $DEST/ $DEST.prev/"

echo "→ rsync"
rsync -az --delete --exclude node_modules "$TMP/server/" "$HOST:$DEST/"

echo "→ bağımlılıklar, göç, yeniden başlatma"
ssh "$HOST" "set -e
  cd $DEST/feed
  npm ci --omit=dev --no-audit --no-fund
  chown -R bluma_feed:bluma_feed $DEST
  sudo -u bluma_feed env $PG_ENV node migrate.js
  systemctl restart bluma-feed-sync bluma-feed"

echo "→ sağlık"
healthy=''
for _ in $(seq 1 20); do
  if ssh "$HOST" "curl -fsS 127.0.0.1:8790/health" > "$TMP/health.json" 2>/dev/null; then healthy=1; break; fi
  sleep 3
done
if [ -z "$healthy" ]; then
  echo "SAĞLIK GELMEDİ. Günlük:"
  ssh "$HOST" "journalctl -u bluma-feed -u bluma-feed-sync -n 30 --no-pager" || true
  echo
  echo "Geri dönmek için (kod eski hâline; göç geri alınmaz):"
  echo "  ssh $HOST \"rsync -a --delete $DEST.prev/ $DEST/ && systemctl restart bluma-feed-sync bluma-feed\""
  exit 1
fi
cat "$TMP/health.json"; echo
curl -fsS "$PUBLIC_HEALTH" > /dev/null && echo "dışarıdan: $PUBLIC_HEALTH tamam" \
  || echo "uyarı: dışarıdan $PUBLIC_HEALTH yanıt vermedi (nginx?)" >&2
echo "Tamam: $SHA"
