# App Store 4.0.0 metin + medya yüklemesi

Metinler `docs/V4-MAGAZA-GONDERIM.md` §6 (What's New) ve §6b'den (Keywords, Promotional Text,
Description; en-GB için Name/Subtitle) ayrıştırılır. Görseller ve videolar goldie çıktısından gelir
(`goldie/out/v4-gece`, ya da `STORE_MEDIA_DIR`). tr → tr seti, diğer 12 dil → en-US seti.

| Dosya | Ne yapar | App Store'a yazar mı |
|---|---|---|
| `make-asc-key.cjs <p8> <issuer_id>` | `~/.app-store/asc-api-key.json` üretir (fastlane biçimi, izin 600) | hayır |
| `build-fastlane.cjs` | `fastlane/metadata` + `fastlane/screenshots` üretir, sonra doğrular | hayır |
| `build-fastlane.cjs --check` | sınırlar, 8+8 görsel, boyut, en-US ile byte eşitliği | hayır |
| `asc-status.cjs` | açık diller, App Info adları, iPhone/iPad görsel setleri, önizlemeler | hayır (yalnız okur) |
| `clear-iphone-screenshots.cjs [--dry]` | 13 dilde yalnız `APP_IPHONE_*` setlerini siler | evet (`--dry` hariç) |
| `deliver.sh` | fastlane deliver: metinler + iPhone görselleri, HTML önizleme onayı | evet (onaydan sonra) |
| `upload-previews.cjs [--dry]` | 6.9" önizleme videosu, poster 00:00:02:00, durum tablosu | evet (`--dry` hariç) |

Neden `overwrite_screenshots` kapalı: `app.json` `supportsTablet: true`; deliver'ın overwrite'ı aynı
dildeki **bütün** görsel setlerini (iPad dahil) siler. iPhone setlerini `clear-iphone-screenshots.cjs`
hedefli boşaltır, iPad'e dokunulmaz.

fastlane en az 2.240 olmalı (1320×2868 ve 1206×2622'yi tanıyan ilk sürüm); `deliver.sh` kontrol eder.
fastlane'in `api_key_path` JSON'u `key` alanını (p8 içeriği) ister, `key_filepath`'i okumaz.

`fastlane/` klasörü üretilir ve `.gitignore`'dadır; repoya yalnız bu script'ler girer.
