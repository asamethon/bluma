# Bluma Akış servisi (`server/feed`)

v4 Akış'ın sunucusu: Postgres, Firebase ID token doğrulamalı API ve
Firestore → Postgres yansıtma süreci. Kararın gerekçesi:
`docs/ALTYAPI-KARARI.md` → "2 Aralık güncellemesi"; kapsam ve uç noktalar:
`docs/V4-KODLAMA-PLANI.md`.

| Parça | Ne yapar | systemd birimi | Port |
|---|---|---|---|
| `index.js` | API (`/health`, `/v1/...`) | `bluma-feed` | 127.0.0.1:8790 |
| `sync/index.js` | Firestore → Postgres yansıtma | `bluma-feed-sync` | yok |
| `migrate.js` | Sıralı SQL göçleri (`migrations/`) | elle | yok |
| `cron/pg-backup.sh` | Gecelik yedek + sunucu dışı kopya | root crontab | yok |
| `cron/restore-test.sh` | Haftalık geri yükleme denemesi | root crontab | yok |

Görsel servisi, push-worker ve Akış **ayrı birimler**: biri çökerse diğerleri
sürer. Akış tamamen durursa uygulamanın geri kalanı (okuma, yazma, DM)
Firestore'dan çalışmaya devam eder.

**Veri sahipliği.** `users`, `follows`, `blocks`, `conversations` ve
`stories` (yalnız yayındakiler, içeriksiz) tabloları Firestore'un aynasıdır:
yalnızca sync süreci yazar, API yalnızca okur. E-posta ve kimlik alanları
yansıtılmaz. Bu tablolara yabancı anahtar bağlanmaz (bkz.
`migrations/001_mirror.sql`). Akış'ın kendi tabloları (gönderi, yanıt, beğeni,
yeniden paylaşım, anket, etiket, sessize alma, şikâyet) `002_feed.sql`'de;
gerçek kaynakları Postgres. Uçlar ve kurallar: [docs/AKIS-API.md](../../docs/AKIS-API.md).

**Olay kartları.** Sync, hikâye aynasındaki değişikliklerden (yeni hikâye,
yeni bölüm, tamamlandı) yazar adına `kind = 'event'` gönderisi üretir
(`sync/events.js`). İlk kurulumdaki tam eşitlemede üretmez.

Adında ağır küfür olan hikâyeyi sync kendiliğinden gizler (`isHidden`), yazara bildirim yazar ve ad
düzelince geri açar (`sync/titleGuard.js`). Kelime listesi `../shared/blockedTitle.js`; istemcideki eşi
`features/moderation/utils/blockedTitle.ts` ile birlikte değişir. Günlük: `journalctl -u bluma-feed-sync | grep titleGuard`.

**Kod düzeni.** `app.js` uçları bağlar; `routes/` HTTP katmanı, `services/`
sorgular ve transaction'lar, `lib/` saf yardımcılar (doğrulama, görünürlük
SQL'i, serileştirme). Görünürlük kuralları tek yerde: `lib/visibility.js`.

**Ortak kod.** Token doğrulama `server/shared/firebaseToken.js` (görsel
servisiyle aynı dosya). Sunucuda dizin yapısı bu yüzden
`/opt/bluma-feed/{shared,feed}`.

Plan tek VPS'te de, Akış için ayrı küçük bir VPS'te de aynı adımlarla çalışır;
ayrı VPS'te push-worker olmadığı için uyarı adımı (§6) o makinede kurulmaz,
sağlık yoklaması ana VPS'ten `FEED_HEALTH_URL` ile yapılır.

## 1. Postgres

Ubuntu/Debian varsayıldı (`apt` paketindeki ana sürüm yeterli, ≥14):

```bash
apt install -y postgresql rclone
sudo -u postgres createuser bluma_feed
sudo -u postgres createdb -O bluma_feed bluma_feed
```

Postgres yalnızca yerelden erişilir (varsayılan `listen_addresses = 'localhost'`;
değiştirme). Servisler Unix soketi + peer kimlik doğrulamasıyla bağlanır:
systemd birimleri `bluma_feed` sistem kullanıcısıyla koşar ve aynı adlı
Postgres rolüne parolasız eşlenir, ortamda parola tutulmaz.

Bellek (8 GB VPS, görsel servisi ve nsfw modeli de burada):
`/etc/postgresql/*/main/conf.d/bluma.conf`

```
shared_buffers = 512MB
work_mem = 8MB
max_connections = 40
```

## 2. Kod ve bağımlılıklar

```bash
useradd --system --home /opt/bluma-feed --shell /usr/sbin/nologin bluma_feed
mkdir -p /opt/bluma-feed
# yerelden:
#   rsync -av --exclude node_modules --exclude package-lock.json server/shared server/feed root@SUNUCU:/opt/bluma-feed/
cd /opt/bluma-feed/feed && npm ci --omit=dev
chown -R bluma_feed:bluma_feed /opt/bluma-feed
```

Sync, Firestore'u Admin SDK ile okur. push-worker'ın anahtarı kullanılabilir;
`bluma_feed` kullanıcısına okuma izni ver (anahtarı kopyalama):

```bash
setfacl -m u:bluma_feed:r /etc/bluma/bluma-dc10e-firebase-adminsdk-fbsvc-2801848a7f.json
```

## 3. Göçler

```bash
cd /opt/bluma-feed/feed
sudo -u bluma_feed env PGHOST=/var/run/postgresql PGDATABASE=bluma_feed node migrate.js --status
sudo -u bluma_feed env PGHOST=/var/run/postgresql PGDATABASE=bluma_feed node migrate.js
```

Yeni şema değişikliği = `migrations/` altına bir sonraki numarayla yeni dosya.
Uygulanmış dosya **değiştirilmez**. Dağıtımda önce göç, sonra servis yeniden
başlatılır.

## 4. systemd birimleri

`/etc/systemd/system/bluma-feed.service`:

```ini
[Unit]
Description=Bluma Akış API
After=network.target postgresql.service
Wants=postgresql.service

[Service]
User=bluma_feed
WorkingDirectory=/opt/bluma-feed/feed
ExecStart=/usr/bin/node index.js
Environment=NODE_ENV=production PORT=8790 PGHOST=/var/run/postgresql PGDATABASE=bluma_feed
# Şikâyet sonucu bildirimi Firestore'a yazılır (Admin SDK):
Environment=GOOGLE_APPLICATION_CREDENTIALS=/etc/bluma/bluma-dc10e-firebase-adminsdk-fbsvc-2801848a7f.json
Restart=always
RestartSec=5
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

`/etc/systemd/system/bluma-feed-sync.service`: aynısı, şu farklarla:

```ini
Description=Bluma Akış sync (Firestore -> Postgres)
ExecStart=/usr/bin/node sync/index.js
Environment=NODE_ENV=production PGHOST=/var/run/postgresql PGDATABASE=bluma_feed GOOGLE_APPLICATION_CREDENTIALS=/etc/bluma/bluma-dc10e-firebase-adminsdk-fbsvc-2801848a7f.json
```

```bash
systemctl daemon-reload
systemctl enable --now bluma-feed-sync bluma-feed
journalctl -u bluma-feed-sync -f     # "tam eşitleme: N satır" satırlarını bekle
curl -s 127.0.0.1:8790/health        # {"ok":true,...}
```

Dışarıya açmak için reverse proxy'ye (görsel servisindeki Caddy/nginx) bir
alan adı ya da yol ekle; servis yalnızca loopback'i dinler.

**Sync davranışı.** Açılışta her kaynağı tam eşitler (Firestore'da olmayan
satırları siler), sonra canlı dinler. Dinleyici koparsa 10 sn sonra yeniden
bağlanır ve tekrar tam eşitler. Her açılışta `users` ve takip/engelleme
listeleri baştan okunur; bunlar Firestore okuması olarak faturalanır, bu
yüzden sync'i gereksiz yere yeniden başlatma.

**Index notu.** Sync `following` ve `blocked` alt koleksiyonlarını koleksiyon
grubu olarak, filtre ve sıralama olmadan dinler. Bu sorgu ek index istememeli;
ilk açılışta `journalctl -u bluma-feed-sync` içinde `FAILED_PRECONDITION`
görülürse hata mesajındaki bağlantıyla index oluşturulur.

## 5. Yedek ve geri yükleme denemesi (zorunlu)

Sunucu dışı hedef rclone ile: R2 kuruluysa `r2:`, değilse ikinci bir konum
(SFTP, başka bir bulut). `rclone config` ile uzak tanımla, sonra:

```bash
cat > /etc/bluma/feed-backup.env <<'EOF'
BACKUP_REMOTE=r2:bluma-backups/feed
EOF
chmod 600 /etc/bluma/feed-backup.env

/opt/bluma-feed/feed/cron/pg-backup.sh      # ilk yedek
/opt/bluma-feed/feed/cron/restore-test.sh   # ilk geri yükleme denemesi, ELLE bir kez
```

`restore-test.sh` en yeni yedeği **uzaktan** indirir, geçici bir veritabanına
yükler, tablo sayılarını canlıyla karşılaştırır ve geçici veritabanını siler.
Canlı veritabanına dokunmaz. İkisi de başarısız olursa yöneticiye e-posta
atar (push-worker `cron/alert.js`). Saklama 14 gün (yerel ve uzak).

## 6. Sağlık ve uyarı

`server/push-worker/check-feed-health.js` 5 dakikada bir `/health`'i yoklar.
Postgres'e ulaşılamıyorsa ya da bir sync kaynağının nabzı 5 dakikadan eskiyse
`/health` 503 döner. Arızada ilk seferde ve sonra saatte bir e-posta gider.

Cron satırları `server/push-worker/cron/crontab.example` içinde yorumlu
duruyor; Akış kurulduktan sonra yorumu kaldır ve `cron/install.sh` çalıştır.

## 7. Güncelleme

Mac'te, repo içinde: belirli bir commit'ten `git archive` ile temiz kopya, rsync, `npm ci`
(`package-lock.json` repoda), göç, yeniden başlatma, sağlık kontrolü. Ayrıntı ve geri dönüş:
[docs/VPS-KURULUM-FEED.md §10](../../docs/VPS-KURULUM-FEED.md).

```bash
server/feed/scripts/deploy.sh origin/v4/faz2-6-guvenlik
```

Görsel servisi de `server/shared/firebaseToken.js`'i kullanır: görsel
servisinin rsync'i `server/` dizininin tamamını kopyaladığı için `shared/`
oraya da gider.

## Hesap silme

Firestore'da `users/{uid}` silinince (push-worker `deleteAccount.js` ya da
eski istemci) sync kullanıcının Akış'taki bütün izlerini temizler
(`sync/userHooks.js` → `services/accountPurge.js`): ayna satırları, beğeni,
yeniden paylaşım ve anket oyları (sayaçlar düşer), bölüm anketi oyları ve
kendi anketleri, Haber ver/Hatırlat, şu an okuyor, sessize almalar,
şikâyetler; Faz 4: bölüm bitişleri, hikâye susturmaları, Sadık Okur sırası ve
rozetleri; Yazara Sor: aldığı sorular, ayarı, yanıtsız sorduğu sorular (yanıtlanmışlarda
kimliği düşer). Gönderileri silinir; yanıtı ya da alıntısı olan gönderi içeriği
boşaltılmış iz olarak kalır (yanıt ağacı kopmasın).

Sync kopukken silinenler yeniden bağlanmadaki tam eşitlemede yakalanır;
bir seferde 20'den fazla kullanıcı kayıpsa güvenlik için hiçbiri silinmez,
günlükte `SİLİNMEDİ` yazar. Elle:

```bash
cd /opt/bluma-feed/feed
sudo -u bluma_feed env PGHOST=/var/run/postgresql PGDATABASE=bluma_feed node purge-user.js --orphans        # say
sudo -u bluma_feed env PGHOST=/var/run/postgresql PGDATABASE=bluma_feed node purge-user.js --orphans --yes  # sil
sudo -u bluma_feed env PGHOST=/var/run/postgresql PGDATABASE=bluma_feed node purge-user.js --uid <uid> --yes
```

## Ölü kod kontrolü

`yarn deadcode` bu dizini kapsamaz: kök `package.json` betikleri Expo
fingerprint'ine girer ve değişmeleri OTA'nın mağazadaki binary'ye inmesini
engeller (2 Aralık 2026'da yaşandı). Elle çalıştır:

```bash
npx knip --directory server/feed
```

## Ortam değişkenleri (API)

| Değişken | Varsayılan | Ne |
|---|---|---|
| `FEATURE_FLAGS` | `{}` | `/config` bayrakları, ör. `{"feed":true}` |
| `MEDIA_ORIGIN` | `https://blumaimg.d4tecompany.com/` | Gönderi görseli yalnız bu önekle kabul edilir |
| `FOR_YOU_WINDOW_HOURS` | `72` | Senin İçin'in ilk (taze) bölümü |
| `FOR_YOU_FALLBACK_DAYS` | `30` | Taze bölüm bitince akış bu güne kadar eskilerle sürer |
| `EVENT_WEIGHT` | `0.25` | Senin İçin'de otomatik olay kartlarının (yeni bölüm/hikâye, tamamlandı) skor çarpanı; kullanıcı gönderisi 1 |
| `YOUTUBE_API_KEY` | — | YouTube Data API v3 anahtarı (VPS IP'siyle kısıtlı). Yoksa `GET /v1/songs/:id/youtube` 503, YouTube işleri atlanır |
| `YOUTUBE_DAILY_SEARCH_LIMIT` | `100` | Günlük `search.list` sayısı (100 birim/arama; 10.000 birimlik kotanın tamamı) |

**Şarkı bildirimi** (`POST …/youtube/unplayable`): sunucu bildirilen videoyu `videos.list` ile doğrular
(1 birim, 10 dk önbellek; yalnız bugünkü eşleşme için). API'ye göre bozuksa tek bildirim, sağlamsa 24 saatte
2 farklı kullanıcı gerekir; bildirenler bellekte (yeniden başlatmada sıfırlanır). Kullanıcı başına saatte 10.

**Eski eşleşmeleri yeniden değerlendirme** (tek seferlik, `scripts/rematch-songs.js`): sıralama düzeltmesinden
önce yapılmış (aday listesi boş) eşleşmeleri okur; Topic / resmi ses olmayan ya da TR'de çalınmayanları yeniden
arar. Canlı API'yle aynı günlük sayaçtan düşer, son 20 arama okurlara kalır; kota bitince durur, ertesi gün aynı
komutla sürer. `deploy.sh` `scripts/`'i sunucuya göndermediği için dosya elle kopyalanır (PR açıklaması).

Saatlik işler (`jobs.js`, API sürecinde): 1 günden eski `presence` satırları silinir; 30 günü dolan bölüm
anketleri kapanır ve "Haber ver" bildirimi gider; YouTube anahtarı varsa 25 günü geçen eşleşmeler
`videos.list` ile yenilenir ve kuyruktaki şarkılar kota ölçüsünde aranır. Sync süreci `new_chapter` olayında
anketleri kapatıp hatırlatma bildirimlerini yazar (Firestore, servis hesabı).

Dakikalık iş (v4 Faz 4, `services/scheduledPublish.js`): zamanı gelen planlı bölümleri Admin SDK
transaction'ıyla yayınlar ve takipçi/okurlara `new_chapter` duyurusu yazar. **Yalnız `FEATURE_FLAGS`'te
`"scheduledPublish":true` iken**; bayrak kapalıysa (acil kapatma) planlar bekler. Her deneme
`scheduled_releases`'ta; 3 başarısız denemede yazara `schedule_failed` ve günlükte `[ALARM]`. `/health`
`scheduled.overdue` > 0 (10 dk'dan eski) ve bayrak açıksa 503. Sync ayrıca `chapterExtras` (soundtrack) ve
`storyMutes` (hikâye susturma) koleksiyon gruplarını yansıtır; plan iptalinde (`next_chapter_id` boşaldı,
sayı artmadı) Hatırlat diyenlere `chapter_postponed` yazar.

Prömiyer odası (v4 Faz 4, PR 4.8, `005_premiere.sql`): prömiyerli plan yayına girince sync odayı açar
(`premieres`, 1 saat; Hatırlat satırlarının kopyası). Uçlar (`/v1/premieres/...`) ve bitiş ucundaki
`firstReaderRank` yalnız `"premiere":true` iken; kapalıyken `404 premiere_disabled`. Aynı dakikalık iş süresi
dolan odayı kapatır, özeti dondurur, mesajları Firestore'a yazar adına tek kök yorumun yanıtları olarak
bildirimsiz taşır (`services/premiereClose.js`; yarıda kalırsa kaldığı yerden sürer) ve bayrak açıkken yazara
`premiere_summary` yazar. `/health` `premieres.stuck` > 0 (15 dk'dır taşınmamış oda) ve bayrak açıksa 503.
Yerel denemede oda süresi sync sürecinde `PREMIERE_MINUTES=5` ile kısaltılır (varsayılan 60).

## Testler

Ayrı bir test veritabanı gerekir; adında `test` geçmeli, her dosyada şema
**düşürülüp** yeniden kurulur. Canlı ya da geliştirme veritabanını verme.

```bash
cd server/feed && TEST_DATABASE_URL=postgres://bluma@localhost:5433/bluma_feed_test npm test
# test DB'si scripts/dev-db.sh setup ile oluşur (aşağıda).
```

Planlı yayın transaction testi (`test/scheduledPublish.test.js`) ve prömiyer taşıma testi
(`test/premiereMove.test.js`) Firestore emülatörü ister; emülatör yoksa atlanır:

```bash
firebase emulators:exec --only firestore --project demo-bluma \
  "TEST_DATABASE_URL=postgres://bluma@localhost:5433/bluma_feed_test npm test"
```

Kapsam: doğrulama, etiket/bahsetme, sıralama formülü ve sayfalama, gizli hesap,
iki yönlü engel, sessize alma, yanıt izni ve ağaç, silme sayaçları, anket,
Takip birleşimi (paylaşım + pano), new-count, Gündem/etiket, Teoriler, olay
kartı farkı ve tekilliği, şikâyet ve moderasyon kuyruğu; okuyucu: bölüm anketi,
hatırlatma ve bekleyen sayısı, yayında/30 günde tek bildirim, şu an okuyor, YouTube eşleştirme
(aday seçimi, kota, kuyruk, yenileme; dış API'ler sahte); prömiyer: oda açılışı, kapı, eşzamanlı 60 bitişte
çakışmasız İlk okurlar sırası, mesajlar, engel, silme, şikâyet, hız sınırı, özet, bayrak, kapanış ve taşıma
(yarıda kesilip sürdürme, silinen mesaj taşınmaz); şarkı bildirimi doğrulaması ve yeniden değerlendirme
betiği; Yazara Sor: kutu varsayılanı, ayarlar, anonim izni, engel, yalnız takipçiler, hız/spam, gelen kutusu,
yanıt (Akış/profil QuestionBlock), sil, şikâyet + admin, günlük özet, saklama, hesap silme, bildirimde gönderen
kimliği yok (emülatörde de); Sadık Okur: gecelik sıralama, gizli/yetişkin/listelerde görünmeyen/engelli
hariç, dolum gecesi bildirimsiz, giriş başına tek bildirim, uçlar, rozetler, hesap silme, geçmiş dolumu.

## Yerelde deneme

Geliştirme Postgres'i `scripts/dev-db.sh` ile yönetilir. Veri kalıcı klasörde:
`~/Library/Application Support/bluma-dev/pg` (port 5433, kullanıcı `bluma`,
parolasız yerel). Geçici klasöre (`/tmp`, scratchpad) koyma: Mac yeniden
başlayınca silinir, demo verisi kaybolur.

```bash
server/feed/scripts/dev-db.sh setup --viewer <uid>   # ilk kurulum: initdb + dev/test DB + migrate + demo verisi
server/feed/scripts/dev-db.sh start                  # yeniden başlatmadan sonra
server/feed/scripts/dev-db.sh stop | status
```

`setup` var olan klasörü silmez; demo verisini (Ece'nin teorisine yanıt ağacı
dahil) yeniden yükler. Yalnız demo verisini tazelemek için:

```bash
DATABASE_URL=postgres://bluma@localhost:5433/bluma_feed_dev node scripts/seed-demo.js --viewer <uid> --scenario full
```

API'yi yerelde çalıştırmak ve testler:

```bash
cd server/feed
DATABASE_URL=postgres://bluma@localhost:5433/bluma_feed_dev FEATURE_FLAGS='{"feed":true}' HOST=0.0.0.0 PORT=8790 node index.js
TEST_DATABASE_URL=postgres://bluma@localhost:5433/bluma_feed_test npm test
# Firestore emülatörüne karşı sync:
firebase emulators:exec --only firestore --project demo-bluma "DATABASE_URL=... node sync/index.js"
```

Okuyucu (Faz 3) demo verisi: anket (oylarla), 2 gün sonrasına prömiyerli plan + hatırlatmalar,
"şu an okuyor" satırları (varsayılan 60 dk taze):

```bash
DATABASE_URL=postgres://bluma@localhost:5433/bluma_feed_dev node scripts/seed-reader-demo.js --story demo_sontren
curl "http://localhost:8790/v1/chapters/demo_sontren_c12/poll?storyId=demo_sontren"
curl http://localhost:8790/v1/stories/demo_sontren/next-chapter
curl "http://localhost:8790/v1/presence?storyIds=demo_sontren"
```

Yazar (Faz 4) demo verisi: bölüm bitişleri, soundtrack, susturma, Sadık Okur; `--plan N` emülatördeki
hikâyeye N dakika sonrasına planlı bölüm yazar (sync + `scheduledPublish` bayraklı API ile yayını yerelde
denemek için; emülatör adresi yoksa Firestore'a dokunmaz):

```bash
DATABASE_URL=postgres://bluma@localhost:5433/bluma_feed_dev node scripts/seed-author-demo.js --story demo_sontren
FIRESTORE_EMULATOR_HOST=localhost:8085 DATABASE_URL=... node scripts/seed-author-demo.js --story <id> --plan 1
curl http://localhost:8790/v1/stories/demo_sontren/soundtrack
```

Aynı betik son bölüme sahte prömiyer odası da kurar (`--room open`, varsayılan): 55 sahte okur
(`demo_okur_NN`) + demo okurlar bölümü bitirmiş, 50 İlk okur, 60 mesaj (2'si silinmiş), 42 Hatırlat.
`--room closed` süresi dolmuş oda kurar: `"premiere":true` bayraklı API'nin dakikalık işi bir dakika içinde
kapatır ve (Firestore emülatöründe hikâye varsa) mesajları yorumlara taşır. `--room none` odasız.

Yazara Sor (v4 Faz 4, PR 4.10, `007_questions.sql`): uçlar `/v1/users/:id/question-box`, `/v1/users/:id/questions`,
`/v1/me/question-settings`, `/v1/questions/...`; yalnız `"questions":true` iken, kapalıyken `404 questions_disabled`.
Admin: `/v1/admin/question-reports`, `/v1/admin/questions/:id/resolve`. Bildirimler (`question_received`, günlük özet,
`question_answered`) Firestore'a Admin SDK'yla; yazara gidende gönderen kimliği yok. Saatlik iş 30 günlük saklamayı
uygular. `seed-author-demo.js` yazara 4 bekleyen + 2 yanıtlanmış soru yazar (anonim izni açık).

Sadık Okurlar (v4 Faz 4, PR 4.11, `008_loyal.sql`): gecelik iş API sürecinde her gece 03:30 (İstanbul;
`services/loyalRanking.js`). Uçlar `/v1/stories/:id/loyal-readers`, `/v1/users/:id/badges`; yalnız
`"loyalReaders":true` iken. `loyal_reader` bildirimi yalnız bayrak açıkken ve dolum gecesi değilken. Elle koşu
(yerel): `DATABASE_URL=… node scripts/loyal-night.js` (`--notify`: emülatöre bildirim). `seed-author-demo.js`
Sadık Okurları aynı sıralamayla yazar (en az 3 bölümlü hikâye gerekir: örn. `--story demo_sontren`).
Geçmiş için bir kerelik tahmini dolum: `scripts/backfill-finishes.js --dry-run | --yes` (okuma ilerlemesinden;
tekrar çalıştırılabilir, sonraki gece bildirimsiz).

Uygulamayı yerel API'ye bağlamak: `EXPO_PUBLIC_FEED_API_URL=http://localhost:8790 npx expo start --dev-client`.
