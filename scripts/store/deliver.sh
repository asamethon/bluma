#!/usr/bin/env bash
# 4.0.0 App Store metinleri + iPhone görselleri (fastlane deliver). Repo kökünden çalıştır.
#   bash scripts/store/deliver.sh
# Önce: node scripts/store/build-fastlane.cjs  ve  node scripts/store/clear-iphone-screenshots.cjs
#
# - Binary yüklenmez, incelemeye gönderilmez, otomatik yayın yok, precheck yok.
# - force kapalı: deliver fastlane/Preview.html'i açar ve onay (y/n) sorar.
# - overwrite_screenshots KAPALI: açık olsaydı aynı dildeki iPad görsellerini de silerdi
#   (app.json supportsTablet: true). iPhone setlerini clear-iphone-screenshots.cjs boşaltır.
# - Önizleme videoları burada değil: scripts/store/upload-previews.cjs
set -euo pipefail

export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8
cd "$(dirname "$0")/../.."

KEY="${ASC_API_KEY_PATH:-$HOME/.app-store/asc-api-key.json}"
MIN_FASTLANE="2.240.0" # 1320x2868 (6.9") ve 1206x2622 (6.3") boyutlarını tanıyan ilk sürüm

[ -f "$KEY" ] || { echo "✗ Anahtar yok: $KEY (şablon: scripts/store/asc-api-key.example.json)"; exit 1; }
[ -d fastlane/metadata ] && [ -d fastlane/screenshots ] || {
  echo "✗ fastlane/metadata ya da fastlane/screenshots yok: önce node scripts/store/build-fastlane.cjs"; exit 1; }

VER="$(fastlane --version 2>/dev/null | grep -Eo 'fastlane [0-9]+\.[0-9]+\.[0-9]+' | tail -1 | cut -d' ' -f2 || true)"
if [ -z "$VER" ] || [ "$(printf '%s\n%s\n' "$MIN_FASTLANE" "$VER" | sort -V | head -1)" != "$MIN_FASTLANE" ]; then
  echo "✗ fastlane ${VER:-yok}; en az $MIN_FASTLANE gerekli (eskisi 6.9\"/6.3\" görsellerini tanımaz)."
  echo "  brew upgrade fastlane"
  exit 1
fi

node scripts/store/build-fastlane.cjs --check

BUNDLE_ID="$(node -p "require('./app.json').expo.ios.bundleIdentifier")"
echo "deliver: $BUNDLE_ID 4.0.0 (fastlane $VER)"

fastlane deliver \
  --api_key_path "$KEY" \
  --app_identifier "$BUNDLE_ID" \
  --app_version "4.0.0" \
  --platform ios \
  --metadata_path fastlane/metadata \
  --screenshots_path fastlane/screenshots \
  --skip_binary_upload true \
  --submit_for_review false \
  --automatic_release false \
  --overwrite_screenshots false \
  --force false \
  --run_precheck_before_submit false \
  "$@"
