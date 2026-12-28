# Bluma EAS OTA operasyon rehberi

OTA, JavaScript ve paketlenmiş görselleri günceller. SDK, native modül, izin,
config plugin veya yerel `modules/` kodu değiştiğinde yeni native build gerekir.
`fingerprint` politikası uyumsuz paketin eski binary'ye gitmesini engeller.

## Tasarım

```mermaid
flowchart LR
  Commit[Temiz Git commit] --> Checks[Tip + lint + deadcode + test]
  Checks --> Export[Üretim ortamıyla export]
  Export --> Maps[Sentry source map]
  Maps --> Candidate[production-candidate]
  Candidate --> Test[İki platformda release testi]
  Test --> Promote[Aynı grubun republish edilmesi]
  Promote --> Canary[production yüzde 10]
  Canary --> Expand[Yüzde 25 / 50 / 100]
  Canary --> Rollback[Önceki grup veya embedded rollback]
```

| Build profili / kanal | EAS ortamı | Kullanım |
|---|---|---|
| development | development | Metro geliştirme; otomatik OTA kapalı |
| preview | preview | Dahili release testi |
| production-candidate | production | Üretime gidecek paketin dahili testi |
| production | production | Mağaza binary'si, kontrollü OTA |

Kanallar aynı adlı EAS dallarına bağlıdır. Dal bazlı rollout yerine grup
bazlı rollout kullanılır. Scriptler farklı dal eşlemesini ve duraklatılmış
kanalları reddeder. Preview paketi üretime taşınamaz: ortam değerleri farklı
olabilir. Aday paket üretim ortamında bir kere üretilir, sonra yeniden
bundle edilmeden republish edilir.

Bu ayrım **OTA dağıtımı ve ortam değişkenleri içindir**. Firebase dosyaları
ortaktır; preview ayrı bir veritabanı değildir. Test hesaplarını buna göre
kullanın. Firebase ortam ayrımı ayrı bir native yapılandırma çalışmasıdır.

## İlk kurulum

1. Bu projeye yetkili hesapla `npx eas-cli@24.12.1 login` yapın.
2. Yerel `.env` dosyasında `.env.example` içindeki üç `EXPO_PUBLIC_*`
   değişkenini doldurun. DSN ve bu anahtarlar uygulama paketinde görünür;
   EAS görünürlüğü `sensitive` veya `plaintext` olmalı, `secret` olmamalı.
3. `yarn ota:setup` çalıştırın. Eksik kanalları ve eksik değişkenleri ekler;
   mevcut değerleri ezmez. Her ortamın değerlerini EAS panelinde doğrulayın.
   Native source map için `.env` içinde Sentry Organization Token tanımlayıp
   `yarn ota:setup-sentry` çalıştırın. Token üç EAS ortamında `sensitive` tutulur;
   app config yalnızca org/proje içerir. `SENTRY_DISABLE_AUTO_UPLOAD` kullanmayın.
4. Değişiklikleri inceleyip commit edin. Yayın temiz Git ağacı gerektirir.
5. Aşağıdaki native build'leri oluşturun. Daha önce mağazaya gönderilen,
   `expo-updates` içermeyen binary'lere bu altyapı OTA ile eklenemez.

```bash
npx eas-cli@24.12.1 build --profile production --platform all
# autoIncrement yerel sürüm numaralarını değiştirir; yeni değerleri commit edin.
# Üretim binary'sinin aynı app config / bağımlılıklarıyla aday binary üretin.
npx eas-cli@24.12.1 build --profile production-candidate --platform all
npx eas-cli@24.12.1 build --profile preview --platform all
```

Mağaza sürümünü göndermeden önce aday/üretim runtime fingerprint'lerinin her
platform için aynı olduğunu EAS build detaylarından doğrulayın. iOS ve Android
runtime'ları birbirinden farklı olabilir. Build numarası, app config, eas.json
ve bağımlılık değişiklikleri de fingerprint'i etkileyebilir; uyuşmazlıkta
runtime'ı elle değiştirmeyin, ilgili binary'yi yeniden üretin.

Kökteki `ios/` ve `android/` prebuild çıktıları Git tarafından yok sayılır;
fingerprint CNG hesabı da bunları dışlar. `modules/*/ios` ve `modules/*/android`
native kaynakları korunur ve fingerprint'e dahildir. `.fingerprintignore`
ile native bağımlılıkları dışlayarak uyumluluk kontrolünü zayıflatmayın.

### "Runtime version mismatch" tuzağı (1 Kasım 2026'da çözüldü)

Build şu hatayla düşüyordu:

```
Runtime version calculated on local machine: dc399e02...
Runtime version calculated on EAS:           ab2cd8f0...
```

Kök neden: **fingerprint `node_modules`'ü de hashler**, EAS ise runtime
sürümünü `prebuild`'den SONRA hesaplar; eas-cli ise ÖNCE. Prebuild sırasında
node_modules değişiyorsa iki değer asla tutmaz. İki kaynak vardı:

1. `plugins/withIosDetachedWriteTab.js` yamayı prebuild sırasında
   `node_modules/react-native-screens/.../RNSTabBarController.mm` içine
   yazıyordu. Çözüm: aynı yama artık `scripts/patchNativeDeps.cjs` ile
   **postinstall**'da uygulanıyor; prebuild mod'u idempotent olduğu için
   yazma yapmıyor. Yama kaybolmadı, yalnızca daha erken uygulanıyor.
2. Expo'nun kendi `expo prebuild` akışı
   `node_modules/expo-modules-jsi/apple/scripts/build-xcframework.sh`
   dosyasını değiştiriyor (bir `-quiet` satırı siliniyor). Bu bizim kodumuz
   değil; o tek dosya `.fingerprintignore` ile dışlandı. Dışlanan şey
   önceden derlenmiş bir xcframework'ün **build script'i**; native kaynaklar
   ve podspec hâlâ fingerprint'e dahil, yani uyumluluk kontrolü zayıflamıyor.

Doğrulama: aynı ağaçta `prebuild` öncesi ve sonrası fingerprint artık birebir
aynı (`360f5eaf...`). Benzer bir hata görürsen önce şunu çalıştır:

```bash
npx expo-updates fingerprint:generate --platform ios > /tmp/fp-once.json
npx expo prebuild --platform ios --no-install --clean
npx expo-updates fingerprint:generate --platform ios > /tmp/fp-twice.json
```

İki hash farklıysa prebuild node_modules'ü değiştiriyordur; farkı
`sources` listelerini karşılaştırarak bul.

**Ayrıca:** `node_modules` yerel iOS build'lerinden kirlenebiliyor (Xcode
`.DerivedData`, `Products`, `.generated` klasörleri modül içine yazılıyor).
Üretim build'inden önce `rm -rf node_modules && yarn install --frozen-lockfile`
çalıştır; fingerprint bunları da hashliyor.

`autoIncrement: true` build sırasında `app.json` içindeki `buildNumber`'ı
değiştirir ve bu da fingerprint'i değiştirir. Yeni numarayı commit et.

## CI ve erişim

GitHub Actions içinde `EAS OTA` iş akışı manuel başlatılır. Otomatik production
yayını yoktur. `Kalite` iş akışı pull request ve main/master push'larında çalışır.

GitHub Settings → Environments içinde **önceden** oluşturun:

- `ota-preview`: yetkili `EXPO_TOKEN` secret.
- `ota-candidate`: `EXPO_TOKEN`, `SENTRY_AUTH_TOKEN` secrets;
  `SENTRY_ORG`, `SENTRY_PROJECT` variables.
- `ota-production`: `EXPO_TOKEN` secret; required reviewers ve izin verilen
  yayın branch'lerini ayarlayın. İkinci yetkili varsa kendi onayını engelleyin.

Bu depo için üç environment oluşturuldu ve yalnızca `main` branch'i izinli.
Production onaycısı `asamethon`; depodaki tek yetkili olduğu için kendi
başlattığı işi ayrıca onaylayabilir. Bu, iki kişi tarafından onay değildir.
Üç ortamda `EXPO_TOKEN`, preview/candidate içinde `SENTRY_AUTH_TOKEN` ve Sentry
variables ayarlandı. Expo robotu Release Manager rolünde. Bu yerel workflow
dosyaları commit edilip `main` branch'ine gönderilmeden Actions'ta görünmez.

Environment korumaları YAML tarafından oluşturulmaz; ayarlanmadıysa GitHub
onay istemez. Token'ı yalnızca yetkili yayıncılara verin ve varsayılan branch'i
koruyun. Expo hesabında erişim yetkilerini de sınırlandırın. Tek concurrency
grubu yayınları sıraya alır; çalışan yayın iptal edilmez. Manuel CLI yayınlarını
CI ile eşzamanlı çalıştırmayın; CI dışı komutlar bu kilidi paylaşmaz.

Source map yüklemesi aday yayınından **önce** yapılır; başarısızsa yayın durur.
Metro mevcut Sentry entegrasyonuyla debug ID üretir. Native release/dist
korunur; OTA kanal, runtime ve update ID hata kayıtlarına etiketlenir.
Preview'da source map yüklemesi token varsa yapılır.
Export kontrolü iki platformda dolu paket, source map ve debug ID gerektirir.

Yerel aday yayını için Sentry değişkenlerini kabuğa export edin; scriptler
yerel `.env` kullanmaz. Expo Build/Update aynı EAS ortamını kullanır.
`ota:setup` yalnızca ilk kurulum için yerel `.env` okuyabilir.

## Günlük yayın

```bash
yarn ota:check
yarn ota:publish --channel preview --message "Okuyucu düzeltmesi"
yarn ota:publish --channel production-candidate --message "Okuyucu düzeltmesi"
# Dönen candidate grup UUID'sini aşağıda kullanın.
yarn ota:promote --group CANDIDATE_GROUP_UUID --message "Okuyucu düzeltmesi" --percentage 10
# Promote yeni bir production grup UUID üretir. Artışta bu yeni ID kullanılır.
yarn ota:rollout --group PRODUCTION_GROUP_UUID --percentage 25
yarn ota:rollout --group PRODUCTION_GROUP_UUID --percentage 50
yarn ota:rollout --group PRODUCTION_GROUP_UUID --percentage 100
```

Publish tip/lint/deadcode/test kapısını ve EAS ortam doğrulamasını çalıştırır.
Preview yayını, hesaplanan runtime'ı `preview` profilindeki son bitmiş build'in
runtime'ıyla karşılaştırır (simülatör build'leri sayılmaz); tutmazsa hiçbir şey
yüklenmez ve iki değer yazılır. Bilerek yeni runtime'a yayın için
`--new-runtime` verin; paket yalnız o runtime'ı taşıyan build'lere iner.
`package.json` betikleri de fingerprint'e girer: betik eklemek/değiştirmek yeni
build gerektirir.
Promote kaynak dalını, grup ID'sini, platformları ve her runtime için bitmiş
production build varlığını kontrol eder. Grup UUID kullanın; platform update
UUID'si kabul edilmez. Tek platform için `--platform ios` veya `android` verin.

Bir rollout bitmeden aynı runtime'a yeni yayın yapılmaz; EAS bunu da denetler.
Oranlar kendiliğinden artırılmaz. Her adımda EAS Update indirme/başlatma
ölçümlerini ve Sentry'de ilgili `ota.updateId` / `ota.runtime` kayıtlarını
kontrol edin. Önerilen bekleme: en az 30 dakika ve iki platformda yeterli
gerçek kullanım; düşük trafikte süreyi uzatın. Yeni crash, emergency launch,
oturum/veri kaybı veya okuyucu/editör hatasında artışı durdurup geri alın.

Başarılı işlem `.ota/release.json` üretir: Git commit, zaman, grup ve runtime
bilgileri. CI ayrıca bu kaydı ve EAS metadata dosyasını 90 gün saklar.
İlk production build/OTA grubunu ve her yayından önceki sağlam grup UUID'sini
operasyon kaydına ekleyin; yalnızca “son grup” ifadesine güvenmeyin.

## v4 4.0.0: mağazadan önce production OTA (Aralık 2026)

> **19 Aralık 2026 — Android 4.0.0 (28), iOS 4.0.0 (34) aynı kalır.** Android'den
> ön plan hizmeti izinleri (`FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK`,
> `android.blockedPermissions`) ve expo-audio'nun `AudioControlsService` kaydı
> (app.config.js modu) çıkarıldı: hizmet hiç başlamıyordu, Play beyanı gerekmesin.
> Runtime'lar: iOS `8ee9e651347a45ab48efbe28fa39dfbe82319658` (34, değişmedi),
> Android `e55572d6971326f73f4d183ed647468375edf245` (28).
>
> **iOS-Android dondurması (GEÇİCİ).** Expo fingerprint'i iOS için de app.json'un
> `android` bölümünü hash'liyor; versionCode 27→28 tek başına iOS'u `01ace57c`'ye
> kaydırıyordu. `fingerprint.config.js` › `fileHookTransform` YALNIZ iOS hesabında
> `expoConfig.android`'i 7121a4b'deki (34/27) hâliyle sayar
> (`scripts/ota/ios-frozen-android-config.json`); Android hesabına dokunmaz.
> Platform süreç argümanından (`--platform ios`, build'de `createUpdatesResources.js ios`)
> kesin okunamazsa dönüşüm uygulanmaz, tam hash çıkar ve iOS OTA koruması durur.
> Ölçüldü (temiz kurulum): `fingerprint:generate`, `release.cjs record-build`/`store-match`
> ve `eas update`'in yolu (`expo-updates runtimeversion:resolve --platform ios`)
> hepsi iOS'ta 8ee9e651. Sonuç: iOS 34'e v4/native'den OTA gitmeye devam eder.
> **Bir sonraki iOS native build'inde (4.1, SDK 57) fingerprint.config.js'teki
> iOS-Android dondurması kaldırılacak** (`fileHookTransform`, dondurma JSON'u ve
> `__tests__/fingerprintIosFreeze.test.ts`); kaldırmadan iOS build'i alınmaz.
> Android bölümünü değiştiren her PR'da iOS hâlâ 8ee9e651 mi, kontrol edin.

> **18 Aralık 2026 — 4.0.0 (32/25) kaydı geçersiz.** Güncelleme artık soğuk
> açılışta native taraf tarafından yüklenir (bkz. "Güncellemenin uygulanması");
> bu `app.json` değişikliği native, fingerprint'i değiştirdi. Sürüm 4.0.0 kalır,
> yeni build'ler **iOS 4.0.0 (33)** ve **Android 4.0.0 (26)**, commit'in runtime'ı
> iOS `303f4f8876649d3b3904d45ef16d5b9f507641ea`, Android
> `b7ea766f26b01b51e3144950950997447eb9b8d9`. 32/25 kayıtları
> `store-runtimes.json`'dan çıkarıldı (dökümleri `scripts/ota/fingerprints/`'te
> duruyor); 33/26 alınınca aşağıdaki "1. Kayıt" yeniden yapılır. TestFlight
> 4.0.0 (32) `v4/native`'den çıkan OTA'ları artık almaz; 33'e güncellenmeli.
> (Tarihî not: 33/26 da yerini **34/28**'e bıraktı; güncel değerler hemen aşağıda.)

v4 4.0.0 production build'leri mağazada değil, TestFlight / iç testte:
iOS **4.0.0 (34)**, Android **4.0.0 (28)**; runtime'lar iOS
`8ee9e651347a45ab48efbe28fa39dfbe82319658`, Android
`e55572d6971326f73f4d183ed647468375edf245`. Bu build'ler
`production` kanalında; 4.0.0 production OTA'larını buradan alır.
3.0.1'in production OTA'ları (iOS `0e6c0a0d…`, Android `6faea22a…`) aynı
`production` dalında yaşar ve bu akıştan etkilenmez:

- **Runtime ayrı.** Bir EAS Update yalnız aynı runtime'ı taşıyan build'e iner.
  v4 paketi `8ee9e651`/`e55572d6` ile yüklenir; 3.0.1 binary'leri onu hiç görmez.
- **Kayıt platform başına liste.** `scripts/ota/store-runtimes.json` 3.0.1 ve
  4.0.0'ı birlikte tutar. `publish --channel production-candidate` paketin
  fingerprint'ini listede arar; v4 dalından çıkan paket yalnız 4.0.0 ile eşleşir.
  v4 dalından `--pin-store-runtime 3.0.1` reddedilir (native girdiler 3.0.1'in
  `6d96f37` commit'inden beri değişti).
- **Grup koruması.** `promote`, `rollout` ve `rollback`'e `--store-build 4.0.0`
  verin: grubun runtime'ı 4.0.0 build'ininkiyle aynı değilse (örn. yanlışlıkla
  3.0.1 grubunun UUID'si) EAS'a hiçbir istek gitmeden durur.
- **Rollout runtime başına.** EAS aynı runtime'a ikinci rollout'u açmaz; v4'ün
  %100'ü 3.0.1'de süren bir rollout'a dokunmaz, tersi de.
- **Kanal duraklatma ortak.** `channel:pause production` 3.0.1'i de durdurur. v4
  geri alması için kullanmayın; `embedded` ya da `rollback` runtime başınadır.

`ota:record-build` adlı yarn betiği kasten yok: `package.json` `scripts`
fingerprint girdisi, betik eklemek runtime'ı kaydırır (denendi: iOS
`7e12ed6c` → `2f6ca3ad`). Komut `node scripts/ota/release.cjs record-build`.

### 1. Kayıt (her yeni 4.0.0 build'inden sonra bir kez)

Build'ler bittikten sonra, OTA klasöründe, build'in commit'inde, temiz kurulumla.
`--runtime` değerini EAS build sayfasından alın; beklenen iOS 4.0.0 (34)
`8ee9e651…`, Android 4.0.0 (28) `e55572d6…`. iOS 34 7121a4b'den alındı ama
dondurma sayesinde Android 28'in commit'inde de aynı runtime'ı verir; ikisi
aynı commit'te kaydedilir. 33/26 kayıtları silinir (tek 4.0.0 kaydı kuralı).

```bash
cd ~/Desktop/fantasy/bluma-faz3 && git fetch origin && git checkout --detach origin/v4/native
yarn install --frozen-lockfile && git status --porcelain   # çıktı boş olmalı
node -e "const f='scripts/ota/store-runtimes.json',s=require('./'+f);for(const p of ['ios','android'])s[p]=s[p].filter(e=>!e.build.startsWith('4.0.0'));require('fs').writeFileSync(f,JSON.stringify(s,null,2)+'\\n')"
node scripts/ota/release.cjs record-build --platform ios --build "4.0.0 (34)" --runtime 8ee9e651347a45ab48efbe28fa39dfbe82319658
node scripts/ota/release.cjs record-build --platform android --build "4.0.0 (28)" --runtime <EAS'taki Android 28 runtime'ı>
node scripts/ota/release.cjs store-match --platform all   # "ios … 4.0.0 (34) ile aynı", "android … 4.0.0 (28) ile aynı"
git switch -c v4/ota-kayit-4.0.0-34-28
git add scripts/ota/store-runtimes.json scripts/ota/fingerprints
git commit -m "chore(ota): v4 4.0.0 mağaza runtime kaydı (iOS 34, Android 28)"
git push -u origin v4/ota-kayit-4.0.0-34-28 && gh pr create --base v4/native --fill
```

Listede 4.0.0 için tek kayıt olmalı (`--store-build 4.0.0` tek eşleşme ister);
32/25 kayıtları bu yüzden çıkarıldı.

`--runtime` EAS'ın build için gösterdiği runtime'dır: bu commit'in fingerprint'i
onunla başlamıyorsa kayıt yazılmaz (yanlış commit, kirli `node_modules`).
`store-match` salt okunurdur, EAS'a istek atmaz. PR birleşince klasörü
`origin/v4/native`'e geri alın (`git checkout --detach origin/v4/native`).

### 2. Yayın (iOS + Android, tek grup)

Kayıt PR'ı birleştikten sonra, aynı klasörde. Ambiyans adları pakette olduğu
için `publish` önce dosyaların sunucuda olduğunu denetler (bkz. Ambiyans).

```bash
cd ~/Desktop/fantasy/bluma-faz3 && git fetch origin && git checkout --detach origin/v4/native
yarn install --frozen-lockfile
export SENTRY_AUTH_TOKEN=… SENTRY_ORG=… SENTRY_PROJECT=…
node scripts/ota/release.cjs store-match --platform all
yarn ota:publish --channel production-candidate --message "v4 4.0.0: <ne düzeldi>"
# Dönen candidate grup UUID'si. 4.0.0 yalnız test kullanıcılarında: doğrudan %100.
yarn ota:promote --group CANDIDATE_GROUP_UUID --store-build 4.0.0 --percentage 100 --message "v4 4.0.0: <ne düzeldi>"
```

Promote'un döndürdüğü production grup UUID'sini **v4'ün sağlam grubu** olarak
ayrı yazın (3.0.1'inkiyle karıştırmayın). TestFlight 4.0.0 (34) ve Android
4.0.0 (28), sonraki soğuk açılışta paketi alır (splash'te ≤4 sn bekler; yetişmezse
bir sonraki açılışta). Mağaza yayınından (~22 Aralık)
sonra v4 yayınları da `--percentage 10` ile başlar ve `rollout --store-build
4.0.0` ile artırılır.

### 2b. TestFlight 4.0.0 (34) kontrolü (native açılış)

1. 34'ü kur, bir kez aç-kapat (ilk açılış yalnız `bluma.ota.lastLaunchedUpdate` kaydı yapar).
2. Görünür küçük bir değişiklikle aday yayınla + `promote` (yukarıdaki 2. adım).
3. Uygulamayı app switcher'dan tamamen kapat, Wi-Fi'de aç: splash en fazla ~4 sn
   kalmalı, uygulama **doğrudan yeni paketle** açılmalı; "Yeni sürüm yükleniyor"
   yazısı ve ikinci splash olmamalı, çökme olmamalı.
4. Sentry'de bu açılışın etiketi `ota.updateId` = yeni grup kimliği; Firebase
   DebugView'de (ya da ertesi gün raporda) `ota_applied { source: native_launch, kind: update }`.
5. Yavaş bağlantı: ikinci bir paket yayınla, Ayarlar › Geliştirici › Network Link
   Conditioner "3G" ya da "Very Bad Network" ile aç: ~4 sn sonra eski paketle açılmalı;
   uygulamayı kapatıp tekrar açınca yeni paket gelmeli.
6. Uçak modunda aç: beklemeden açılmalı.
7. 30 dk+ arka planda bekletip dön: ekran değişmemeli, reload olmamalı; sonraki
   soğuk açılışta paket uygulanmalı.

### 3. Geri alma (yalnız 4.0.0)

```bash
# Önceki sağlam v4 production grubuna dönün (platform başına ayrı grup):
yarn ota:rollback --group GOOD_V4_IOS_PRODUCTION_GROUP_UUID --platform ios --store-build 4.0.0 --message "v4: geri alındı"
yarn ota:rollback --group GOOD_V4_ANDROID_PRODUCTION_GROUP_UUID --platform android --store-build 4.0.0 --message "v4: geri alındı"
# Sağlam grup yoksa ya da o da sorunluysa binary'deki pakete dönün, platform başına:
yarn ota:embedded --platform ios --runtime 8ee9e651347a45ab48efbe28fa39dfbe82319658 --message "v4: gömülü pakete dönüş"
yarn ota:embedded --platform android --runtime e55572d6971326f73f4d183ed647468375edf245 --message "v4: gömülü pakete dönüş"
```

Bu komutlar yalnız 4.0.0 runtime'ına yazar; 3.0.1 kullanıcıları etkilenmez.
CI'daki "EAS OTA" iş akışında `--store-build` alanı yok: v4 için yerel komutları
kullanın.

## Ambiyans dosyaları (sunucu)

Beş ambiyans (`AMBIENCE_FILES`) görsel servisinin statik yolundan çalar:
`/var/lib/bluma-images/sounds/` → `https://blumaimg.d4tecompany.com/i/sounds/`.
Dosyalar repoda değil, Mac'te `~/Desktop/fantasy/bluma-sounds/`. Kaynak ve
lisanslar: docs/LICENSES-AUDIO.md.

**Sıra: önce yükleme, sonra OTA.** Adlar `v4/native`'de; paket çıkmadan önce
dosyalar sunucuda olmalı, yoksa her okur 404 alır ve yer tutucuyu çalar.
`release.cjs publish` en başta `scripts/ota/check-ambience.cjs`'i çalıştırır:
beş adresten biri 200 dönmezse hiçbir şey yüklenmez.

```bash
# 1. Yükleme (Mac'ten)
ssh root@76.13.254.132 'install -d -o bluma -g bluma -m 755 /var/lib/bluma-images/sounds'
rsync -av --chmod=F644 ~/Desktop/fantasy/bluma-sounds/{rain,fireplace,cafe,night,sea}-v1.m4a root@76.13.254.132:/var/lib/bluma-images/sounds/
ssh root@76.13.254.132 'chown bluma:bluma /var/lib/bluma-images/sounds/*-v1.m4a && ls -l /var/lib/bluma-images/sounds/'

# 2. Doğrulama: beşi 200, içerik Mac'teki dosyayla bayt bayt aynı
for s in rain fireplace cafe night sea; do curl -sS -o /dev/null -w "$s %{http_code} %{content_type} %{size_download}\n" https://blumaimg.d4tecompany.com/i/sounds/$s-v1.m4a; done
D=$(mktemp -d) && for s in rain fireplace cafe night sea; do curl -fsS -o $D/$s-v1.m4a https://blumaimg.d4tecompany.com/i/sounds/$s-v1.m4a; done && (cd $D && shasum -a 256 -c ~/Desktop/fantasy/bluma-sounds/SHA256SUMS)
node scripts/ota/check-ambience.cjs   # OTA kapısının kendisi
```

Servis yeniden başlatma gerekmez (statik yol). Adresler 1 yıl `immutable`
önbellekle sunulur: dosya değişirse yeni adla (`rain-v2.m4a`) yüklenir.

## Acil geri alma

```bash
# Aynı runtime'ın bilinen sağlam production grubuna dönün; tüm kullanıcılara.
yarn ota:rollback --group GOOD_PRODUCTION_GROUP_UUID --message "Okuyucu hatası geri alındı"
# Sağlam OTA yoksa binary'ye gömülü pakete dönün. Platform runtime'ını kullanın.
yarn ota:embedded --runtime IOS_RUNTIME_HASH --platform ios --message "Güvenli pakete dönüş"
yarn ota:embedded --runtime ANDROID_RUNTIME_HASH --platform android --message "Güvenli pakete dönüş"
# Gerekirse yeni indirmeleri geçici durdurun / yeniden açın.
npx eas-cli@24.12.1 channel:pause production --non-interactive
npx eas-cli@24.12.1 channel:unpause production --non-interactive
```

Rollback aktif grup rollout'unu zorla sonlandırır; kalite kapısını veya yeniden
bundle işlemini beklemez. Kanal duraklatılmışsa rollback öncesi unpause gerekir.
Pause indirilmiş paketleri cihazdan silmez. Rollback de bir sunucu yönergesidir:
cihazın internete bağlanması ve sonraki soğuk açılışı gerekir. Çevrimdışı veya
açık bir oturumdaki bütün cihazları anında geri döndürme garantisi yoktur.

Uygulama açılışından sonra/foreground'da arka planda kontrol eder; başarılı
kontrolde 30 dakika, hatada 5 dakika bekler. Bağlantı yoksa bekleme başlatmaz.
Tek indirme çalışır. İndirmeden sonra da 30 dakikalık aralıkla kontrol sürer;
geri çekilmiş bir paketin rollback yönergesi sonraki foreground'da alınabilir.
Normal güncelleme ve embedded rollback diske indirilir.

### Güncellemenin uygulanması (native, soğuk açılışta)

18 Aralık 2026'dan beri güncellemeyi **native taraf** yükler; JS `reloadAsync`
çağırmaz. Önceki yol (#84: splash örtüsü altında JS kontrolü + indirme +
`reloadAsync`) TestFlight 4.0.0 (32)'de ilk production OTA'da çöktü: SDK 56'da
`reloadAsync` React örneğini yeniden kurarken `EXReactNativeFactory
host:didInitializeRuntime:` yarışı SIGSEGV verebiliyor (SDK 57'de düzeldi,
expo/expo#49474). Native açılışta React örneği tek kez kurulur, yarış yok.

- **Soğuk açılış:** `app.json` → `updates.checkAutomatically: "ON_LOAD"`,
  `fallbackToCacheTimeout: 4000`. Native splash açıkken expo-updates sunucuya
  sorar ve yeni paketi indirir; 4 sn içinde biterse uygulama doğrudan yeni
  paketle açılır. Bitmezse önbellekteki paketle açılır, indirme arka planda
  sürer, bir sonraki soğuk açılışta uygulanır. Çevrimdışıysa beklemeden açılır.
- **Neden 4 sn:** kontrol + değişen dosyaların indirmesi iyi bağlantıda 1–3 sn
  sürer (paket sıkıştırılmış iner, değişmeyen dosyalar inmez). 4 sn bunu
  karşılar; yavaş bağlantıda kullanıcıyı splash'te uzun tutmaz (eski JS yolu
  3 + 15 sn bekleyebiliyordu) ve iOS açılış bekçisinin (~20 sn) çok altında
  kalır. `scripts/ota/check-config.cjs` 1–5000 ms dışını reddeder.
- **Arka plandan dönüş / ön plan:** `reloadAsync` YOK. `features/updates/
  services/otaUpdates.ts` ön plana dönüşte ve bağlantı gelince kontrol +
  `fetchUpdateAsync` yapar (başarılıysa 30 dk, hatada 5 dk bekler). İnen paket
  sonraki soğuk açılışta native taraf tarafından uygulanır. Rota kaydı ve
  kaldığı yere dönüş gerekmez: oturum hiç kesilmez.
- **Uzaktan kapatma yok:** `otaReload` bayrağı kaldırıldı (anlamı kalmadı).
  Sunucu `FEATURE_FLAGS` içinde hâlâ gönderirse istemci yok sayar; temizlik
  için akış servisinin ortamından silinebilir. OTA'yı durdurmak gerekirse
  `rollback`/`embedded` (aşağıda) kullanılır.
- **Ölçüm:** `ota_applied { source: native_launch, kind: update | rollback,
  updateId }`. Her soğuk açılışta `Updates.updateId` (gömülüyse `embedded`)
  AsyncStorage'daki `bluma.ota.lastLaunchedUpdate` ile karşılaştırılır; değiştiyse
  olay yazılır (`features/updates/services/otaLaunch.ts`). İlk açılış yalnız
  kayıt yapar; acil açılış (`isEmergencyLaunch`) sayılmaz, Sentry'ye ayrıca
  uyarı gider. `ota_deferred` olayı yok: 4 sn'ye yetişmeyen paket bir sonraki
  açılışta `ota_applied` olarak görünür.
- **Eski iz:** #84'ün `bluma.ota.reloadMarker` anahtarı açılışta silinir.

Native hata kurtarma, gömülü paket ve anti-bricking koruması açık kalır.
Expo'nun otomatik kurtarması her çalışma zamanı hatasını çözmez; uygulama
veri migrasyonları geri alınabilir ve eski paketle uyumlu tasarlanmalıdır.

## Gerçek cihaz kabul testi

- İki platformda **release** candidate build kurun; Expo Go/dev client yeterli değil.
- Aday yayınlayın, uygulamayı açıp indirmeyi bekleyin; tam kapatıp yeniden açın.
  Çalışan update ID'yi Sentry/EAS ile doğrulayın.
- Okuyucu, yazı taslağı, giriş, çevrimdışı kütüphane ve bildirim rotalarını deneyin.
- Çevrimdışı açılış, bağlantı dönüşü ve arka plan/ön plan geçişlerini kontrol edin.
- Test runtime'ında sağlam gruba geri dönüşü ve embedded rollback'i deneyin.
- Native bağımlılık değişiminde eski binary'nin uyumsuz OTA almadığını doğrulayın.

## Mağaza sürümü TestFlight kontrolü

**Bu build CANLI Firebase'e (`bluma-dc10e`) bağlanır.** Açtığın hikâye, yorum ve
hesap gerçek veriye yazılır; test hesabı kullan ve bıraktıklarını temizle.
İzin hatası görürsen ekran görüntüsü yerine **tam hata metnini** al:
`permission-denied` ise kural, başka bir şeyse uygulama tarafıdır.

### Önce bu üçü — hepsi 3.0.1'de ilk kez gerçek binary'de çalışıyor

1. **Ayrı Yaz sekmesi.** iOS 26+ cihazda sekme çubuğunun sağında ayrı pembe
   çiçekli Yaz düğmesi görünmeli. Görünmüyorsa `patchNativeDeps` yaması
   binary'ye girmemiş demektir (yama prebuild yerine postinstall'da uygulanıyor).
   Düğmeye bas, stüdyo açılmalı; diğer sekmelere geçiş bozulmamalı.
2. **Kayıt ve profil kaydı.** Yeni hesap aç; profil düzenle, kaydet, çık-gir.
   Yeni sürüm profili `users/{uid}` + `users/{uid}/private/account` olarak tek
   batch'te yazıyor ve kural 1 Kasım'da dağıtıldı — ilk gerçek sınav bu.
   Hesap ekranında e-posta doğru görünmeli.
3. **Taslak ve yayınlama.** Taslak yaz, uygulamadan çık, geri dön (taslak
   korunmalı), sonra yayınla. `draftChapters` kuralı da 1 Kasım'da açıldı.

### Ardından

4. Görevlerden bir ödül al: XP artmalı, izin hatası olmamalı (22b kuralı canlı).
5. Beğeni, takip, yorum: sayılar artmalı (geçiş döneminde sayaç kanıtı aranmıyor).
6. DM gönder ve push bildiriminin geldiğini doğrula (push worker + collection
   group indeksi).
7. Görsel yükle: profil fotoğrafı/kapak `blumaimg.d4tecompany.com` üzerinden
   gitmeli, base64 fallback'e düşmemeli.

### Bir şey kırılırsa

`permission-denied` görürsen **kuralları geri alma** — canlıdaki set zaten
geçiş dönemi ayarında ve 3.0.1'in ihtiyaç duyduğu `private/{docId}` kuralını
o taşıyor; geri almak durumu kötüleştirir. Bunun yerine hangi yazmanın
reddedildiğini tespit et ve ilgili kuralı gözden geçir.

## İsteğe bağlı imzalama

Uçtan uca OTA code signing, Expo Production/Enterprise planı gerektirir.
Plan doğrulanmadan sahte sertifika veya private key eklenmedi. Etkinleştirilecekse
Expo rehberine göre public sertifikayı app config'e ekleyin, private key'i ayrı
secret olarak tutun; yayın/republish/rollback scriptlerine private-key-path
bağlayıp yeni native build alın. Anahtarı repoya veya `.env.example`'a yazmayın.

Kaynaklar: [runtime uyumluluğu](https://docs.expo.dev/eas-update/runtime-versions/),
[rollout](https://docs.expo.dev/eas-update/rollouts/),
[rollback](https://docs.expo.dev/eas-update/rollbacks/),
[SDK 56 Updates](https://docs.expo.dev/versions/v56.0.0/sdk/updates/),
[ortam değişkenleri](https://docs.expo.dev/eas/environment-variables/),
[code signing](https://docs.expo.dev/eas-update/code-signing/).
