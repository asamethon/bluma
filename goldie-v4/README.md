# goldie-v4: v4 mağaza görselleri ("gece" stili)

v4 mağaza ekran görüntüleri, App Store Header/Search Results görselleri ve App Preview videoları bu betiklerle üretilir. Tüm içerik demo verisidir (`goldie-data/`, `@bluma.test` hesapları); gerçek kullanıcı verisi ve kapağı yoktur. Çıktılar `goldie/out/v4-gece/` altına yazılır ve git dışıdır.

## Parçalar
- **Demo arka uç** (`backend.sh start|stop|fresh <tr|en>`): Firebase emülatörü, `goldie-data` statik sunucusu (8799) ve akış API'si (8798). Postgres ayrı çalışır (5439, `pg_ctl`). PID'ler scratchpad'deki `*.pid` dosyalarında tutulur, durdurma yalnız bunlarla yapılır.
- **Seed**: `goldie-data/seed-firestore.mjs` (TR + `--en`), `goldie-data/en/` (İngilizce içerik, kapaklar, `pg-en.mjs`). Emülatör dışa aktarımları `goldie-data/fb`, `fb-en`.
- **Kare çekimi**: `.argent/flows/v4-*.yaml`, `v4en-*.yaml`; `capture.sh` (iOS), `android-shot.sh`, elle kare için `shot.sh`; durum çubuğu temizliği `clean-statusbar.mjs`.
- **Çerçeve**: `make-configs.mjs` → `a-gece*/goldie.config.ts` (üretilir, elle düzenlenmez), `scenes.mjs` başlıklar, `art-gece.mjs` arka planlar, `frame.sh`, `strip.mjs`.
- **goldie yaması**: `goldie-0.3.1-hero-below.patch` (hero-below yerleşimi + `GOLDIE_GEOM` geometri dökümü + `iphone-6.3` cihazı).
- **Header/Search Results**: `hero-art.mjs`. Apple güvenli alanları kodda; kapak ya da ay güvenli alana yaklaşırsa betik hata verir. Kırpma önizlemeleri de üretilir.
- **Play özellik görseli**: `feature.mjs`.
- **App Preview**: `rec.sh start|stop` (`simctl recordVideo`), kesimler `rec/<tr|en>-cuts.txt`, katmanlar `preview-art.mjs`, kurgu `build-preview.sh <tr|en-US> <tr|en>`, kontrol `contact.mjs`. Müzik: `assets/sounds/wrapped-2026-bg.m4a`; lisansı `docs/LICENSES-AUDIO.md` içinde.

## Notlar
- Betiklerde bu makineye özgü yollar var: goldie'nin npx önbelleği ve scratchpad. Başka makinede önce bunları düzelt.
- Yerel Release derlemesi emülatöre bağlanabilsin diye `features/bootstrap/services/firebaseEmulators.ts` içindeki `__DEV__` kontrolü yalnız yerelde kaldırılır. Bu yama **commit edilmez**.
