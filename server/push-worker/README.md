# Bluma Push Worker — VPS Kurulumu

Uygulama içi bildirimler (`notifications` koleksiyonu) ve DM'ler
(`messageThreads/*/messages`) oluşturulduğunda Expo push gönderen arka plan
servisi. Cloud Functions'a (Blaze planı gerektirir) alternatif — bkz.
docs/YAPILACAKLAR.md 3.1.

Önceden bu işi istemci (herhangi bir oturumlu kullanıcı) yapıyordu; bu da
`userPushTokens` koleksiyonunun herkese açık okunmasını gerektiriyordu
(spam/phishing riski, bkz. YAPILACAKLAR 0.3). Bu servis Firebase Admin SDK
kullanır — güvenlik kurallarına tabi değildir, token'ı yalnızca burada okur.

## 1. Firebase servis hesabı anahtarı al

1. [Firebase Console](https://console.firebase.google.com) → Project Settings
   (dişli ikonu) → **Service Accounts** → **Generate new private key**.
2. İnen `.json` dosyasını **asla repoya commitleme**. VPS'e ayrı yükleyeceğiz.

## 2. Sunucuya kur

> **Tek dizin:** kurulum dizini ve servis adı artık aynı —
> `/opt/bluma-push-worker` + `bluma-push-worker.service`. (Eskiden servis
> `/opt/push-worker`'dan koşuyordu ve yanlış kopyaya deploy edilme riski
> vardı; 2026-08 itibarıyla birleştirildi.) Şüphelenirsen canlıyı
> `systemctl show bluma-push-worker -p WorkingDirectory` ile doğrula.


```bash
sudo mkdir -p /opt/bluma-push-worker
# server/push-worker/ klasörünü sunucuya kopyala (node_modules HARİÇ):
#   rsync -av --exclude node_modules --exclude package-lock.json server/push-worker/ root@SUNUCU:/opt/bluma-push-worker/
cd /opt/bluma-push-worker && npm install --omit=dev

# Servis hesabı anahtarını güvenli bir konuma koy (repo dışı, dar izinli):
sudo mkdir -p /etc/bluma
sudo cp /path/to/serviceAccountKey.json /etc/bluma/bluma-dc10e-firebase-adminsdk-fbsvc-2801848a7f.json
sudo chmod 600 /etc/bluma/bluma-dc10e-firebase-adminsdk-fbsvc-2801848a7f.json
```

## 3. systemd servisi (görsel servisiyle aynı desende)

```bash
useradd --system --home /opt/bluma-push-worker --shell /usr/sbin/nologin bluma-push
chown -R bluma-push:bluma-push /opt/bluma-push-worker
chown bluma-push:bluma-push /etc/bluma/bluma-dc10e-firebase-adminsdk-fbsvc-2801848a7f.json
```

`/etc/systemd/system/bluma-push-worker.service`:

```ini
[Unit]
Description=Bluma push notification worker
After=network.target

[Service]
User=bluma-push
Group=bluma-push
WorkingDirectory=/opt/bluma-push-worker
ExecStart=/usr/bin/node index.js
Restart=always
Environment=GOOGLE_APPLICATION_CREDENTIALS=/etc/bluma/bluma-dc10e-firebase-adminsdk-fbsvc-2801848a7f.json
Environment=PORT=8789
Environment=HOST=127.0.0.1
# Sandbox
NoNewPrivileges=true
ProtectSystem=full
ProtectHome=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now bluma-push-worker
sudo systemctl status bluma-push-worker
curl http://127.0.0.1:8789/health   # { "ok": true }
```

> **Node sürümü:** `firebase-admin` 14.3.0 `engines` alanında Node ≥22 istiyor,
> sunucu 20'de. Şu an çalışıyor ama desteklenen bir kombinasyon değil. Bu
> yüzden sürüm `^14.1.0` yerine **tam olarak sabitlendi**: bir sonraki
> `npm install` sessizce daha yeni bir sürüm çekip worker'ı açılışta
> öldüremesin. Kalıcı çözüm sunucuyu Node 22 LTS'e almak — build yayınlandıktan
> sonra yapılmalı, aynı makinedeki görsel servisini de etkiliyor.

## 4. Güncelleme

> **`--delete` kullanacaksan dikkat:** repo yarn kullandığı için
> `package-lock.json` `.gitignore`'da ve rsync onu sunucudan siler. Aşağıdaki
> komutta bu yüzden `--exclude package-lock.json` var. Yanlışlıkla silinirse
> `npm install --package-lock-only` ile geri üretilir.

```bash
rsync -av --exclude node_modules --exclude package-lock.json server/push-worker/ root@SUNUCU:/opt/bluma-push-worker/
ssh root@SUNUCU "cd /opt/bluma-push-worker && npm install --omit=dev && systemctl restart bluma-push-worker"
```

## Notlar

- Servis her başladığında yalnızca **o andan sonraki** yeni `notifications`/
  `messages` dokümanlarını işler — geçmişe push atmaz (bkz. index.js'teki
  "skip initial snapshot" deseni).
- `messages` collectionGroup sorgusu için gereken index
  `firestore.indexes.json`'da tanımlı; `firebase deploy --only
  firestore:indexes` ile deploy edilmiş olmalı (zaten yapıldı).
- Loglar: `journalctl -u bluma-push-worker -f`.

## Hesap silme (`POST /delete-account`)

Aynı servis, `Authorization: Bearer <Firebase ID token>` ile çağrılan bir
`/delete-account` endpoint'i de sunar (bkz. deleteAccount.js). İstemci
(`features/auth/services/userProfile.ts`) bu endpoint'i `constants/config.ts`
→ `API_SERVER_URL` doluysa kullanır; boşsa eski istemci-taraflı silme akışına
düşer (hiçbir şey kırılmaz).

**Bu endpoint'i canlıya almak için:**
1. `constants/config.ts`'te `API_SERVER_URL`'i gerçek adresine ayarla (nginx
   reverse proxy ile bu servisi dışa aç — görsel servisiyle aynı desen, ör.
   `https://api.d4tecompany.com`).
2. nginx'te `/delete-account` ve `/health`'i `127.0.0.1:8789`'a yönlendir.
3. Uygulamayı bu yeni `API_SERVER_URL` ile yeniden build/deploy et.

## Sayaç düzeltme cron'u (`reconcile-counters.js`)

Beğeni/yorum/görüntülenme sayaçlarındaki zaman içinde oluşabilecek sapmayı
(ağ kopması, yarım kalan işlem vb.) gerçek alt koleksiyon sayılarından
yeniden hesaplayıp düzeltir. Ayda bir çalışır (tek çalıştırma on binlerce
okuma yapar; Spark planda günlük kotayı tüketmesin diye haftalıktan aylığa
alındı). Kurulum `cron/install.sh` ile; elle örnek:

```bash
# Önce kontrol et (hiçbir şey yazmaz):
GOOGLE_APPLICATION_CREDENTIALS=/etc/bluma/bluma-dc10e-firebase-adminsdk-fbsvc-2801848a7f.json \
  node /opt/bluma-push-worker/reconcile-counters.js --dry-run

# crontab -e (bluma-push kullanıcısı için):
30 4 1 * * GOOGLE_APPLICATION_CREDENTIALS=/etc/bluma/bluma-dc10e-firebase-adminsdk-fbsvc-2801848a7f.json \
  node /opt/bluma-push-worker/reconcile-counters.js >> /var/log/bluma-reconcile.log 2>&1
```

### Bölüm yorum sayaçları (`--paragraph-only`, her gece)

`stories.paragraphCommentsCount`, `chapterStats/{bölüm}.paragraphCounts` ve
`chapterStats/{bölüm}.commentsCount` (bölüm sonundaki yorum sayısı, PR 3.12) gerçek
yorumlardan yeniden hesaplanır. Paragraf yorumu: chapterId + paragraphKey taşıyan her
yorum, yanıtlar dahil. Bölüm yorumu: chapterId taşıyan her yorum (paragraf yorumları,
yanıtlar ve eski sürümün kimlikle yazdıkları dahil). Tam koşu bunu da yapar; gece kipi
yorumu olan hikâyeleri (`commentsCount > 0`, paragraf sayacı pozitif ya da sayaçlı
chapterStats'ı olan) tarar ve yalnız chapterId taşıyan yorumları okur. Yalnız
`paragraphCounts` ve `commentsCount` alanları yazılır; `paragraphAnchors` ve beğeniler kalır.

`--dry-run` çıktısı:

- `[paragraf] stories/X.paragraphCommentsCount: 5 → 4`: kayıtlı 5, gerçek 4.
- `[paragraf] stories/X/chapterStats/Y.paragraphCounts: {"a":3} → {"a":2}`: satır
  bazında kayıtlı → gerçek (0 değerli anahtarlar gösterilmez).
- `[bölüm] stories/X/chapterStats/Y.commentsCount: 0 → 7`: bölümün yorum sayısı.
- `[bölüm] stories/X/chapterStats/Y: (yok) → commentsCount 3, paragraphCounts {...}`:
  yorumu olan ama istatistik dokümanı hiç oluşmamış bölüm.
- Son satır: `Bölüm yorum sayaçları: N hikâye tarandı, M sayaç düzeltildi.`

Beklenen ilk koşu: sayaç alanı olmayan eski hikâyelerde `0 → n` satırları
(paragraf yorumu yalnız v4 istemcisinden geldiği için az olmalı), 3.0.1'in
sildiği paragraf yorumlarından kalan `n → n-1` satırları ve **çok sayıda**
`[bölüm] … commentsCount: 0 → n` / `(yok) → commentsCount n` satırı: bölüm sayacı
3.12'den önce hiç yazılmadığı için kimlikli bütün eski bölüm yorumları ilk koşuda
sayılır. Azalan bölüm sayısı (`n → daha küçük`) yalnız düşmüş bir silme yazımından
gelir ve tek tük olmalı; çok sayıda azalan ya da sıfıra inen büyük bölüm sayısı
görürsen yazma koşusunu çalıştırma, bana getir.

## Cihaz banı (moderasyon)

Hesabı silinen tacizci yeni bir Apple/Google hesabıyla geri dönebiliyordu. Ban
artık hesaba değil **cihaza** yazılır (`bannedDevices/{deviceId}`), yani hesap
silinse de durur.

Cihaz kimliği istemcide üretilir (`features/moderation/services/deviceId.ts`):
iOS'ta Keychain kaydı uygulama silinse bile kalır, Android'de ANDROID_ID imza
anahtarı başına sabittir — ikisi de "sil-kur" ile sıfırlanmaz.

```bash
cd /opt/bluma-push-worker
export GOOGLE_APPLICATION_CREDENTIALS=/etc/bluma/bluma-dc10e-firebase-adminsdk-fbsvc-2801848a7f.json

node ban-device.js --devices                       # hesap → son cihaz eşlemesi
node ban-device.js --history <uid>                 # hesabın kullandığı TÜM cihazlar
node ban-device.js --dry-run --uid <uid>           # banlamadan kapsamı göster
node ban-device.js --uid <uid> --reason "hakaret"  # o hesabın TÜM cihazlarını banla
node ban-device.js --list                          # aktif banlar
node ban-device.js --unban --device <deviceId>     # banı kaldır
```

Cihazlar iki yerden okunur: `userDevices/{uid}` (son cihaz) ve
`userDevices/{uid}/deviceHistory/{deviceId}` (uygulama 20 Kasım 2026 OTA'sından
sonra yazmaya başladı). `--uid` ile ban, hesabın geçmişteki tüm cihazlarına ve
o cihazlardaki tüm hesaplara uygulanır. **Aynı telefon aynı kişi demek değildir**
(paylaşılan telefon, arkadaşın hesabı): önce `--dry-run`.

Ban iki katmanda uygulanır: cihaza bağlı Firebase Auth hesapları **devre dışı**
bırakılır (token anında geçersiz) ve güvenlik kuralları o cihazdan gelen yeni
içeriği/yeni hesap kaydını reddeder.

Uygulama içinden (admin custom claim'i olan hesapla) aynı işlem:

```
POST /admin/ban-device    { "uid": "...", "reason": "..." }
POST /admin/unban-device  { "deviceId": "..." }
Authorization: Bearer <idToken>
```

**Önemli:** ban, kullanıcının cihaz kaydına (`userDevices/{uid}`) dayanır. Hesap
silinince bu kayıt da gider — yani tacizciyi **hesabını silmeden önce** banla,
sonra sil.

Silme için (uygulamadaki "hesabımı sil" ile aynı akış, geri alınamaz):

```bash
node delete-account.js --dry-run --uid <uid> --uid <uid2>   # önce özet
node delete-account.js --yes --uid <uid> --uid <uid2>       # sil
```

Silmeden önce her hesabın kullanıcı dokümanı, hikâyeleri (bölümler, yorumlar
dahil) ve pano gönderileri `/root/bluma-silinen/<uid>-<zaman>.json` dosyasına
yedeklenir (`DELETE_BACKUP_DIR` ile değiştirilebilir). Yedek alınamazsa o hesap
silinmez.

Vaka kaydı ve adım adım akış: proje dokümanı `claude/bluma-moderasyon.md`.

## E-posta gönderimi (doğrulama, adres değişikliği, şifre sıfırlama)

Firebase'in şablon düzenlemesi bu projede kilitli ve gönderen adresi
paylaşımlı `firebaseapp.com` — Gmail spam'e atıyordu. Bu yüzden postayı
kendimiz gönderiyoruz: Admin SDK yalnızca bağlantıyı üretir, tasarım ve
gönderim bizde (bkz. `docs/email-templates/README.md`).

Uç noktalar:

```
POST /send-auth-email    { kind: verify | change | reset, newEmail? }
                         Bearer idToken şart; posta YALNIZCA çağıranın
                         kendi hesabına gider.
GET  /auth/action        Kendi işlem sayfamız (templates/action.html).
```

`/etc/bluma/push-worker.env` içeriği (systemd drop-in ile bağlanır:
`/etc/systemd/system/bluma-push-worker.service.d/mail.conf` →
`EnvironmentFile=/etc/bluma/push-worker.env`):

```
RESEND_API_KEY=re_...
MAIL_FROM="Bluma <bluma@d4tecompany.com>"
MAIL_REPLY_TO=destek@d4tecompany.com
ACTION_PAGE_URL=https://bluma-api.d4tecompany.com/auth/action
```

Dosya `bluma-push` kullanıcısına ait ve `600` olmalı. systemd ortam dosyasını
YALNIZCA servis başlarken okur — değiştirdiğinde `systemctl restart` şart.

`RESEND_API_KEY` tanımsızsa uç nokta `503` döner ve istemci Firebase'in kendi
gönderimine düşer; yani anahtarsız da güvenle deploy edilebilir.

Sağlık kontrolü (token'sız çağrı):

```bash
curl -s -o /dev/null -w '%{http_code}\n' -X POST 127.0.0.1:8789/send-auth-email
# 401 → mailer yüklü ve çalışıyor    503 → anahtar okunamıyor
```

## Zamanlanmış işler (cron)

`cron/bluma-cron.sh` sarmalayıcısı ortam dosyasını yükler; cron'un boş
ortamında `RESEND_API_KEY` ve `GOOGLE_APPLICATION_CREDENTIALS` aksi halde
bulunmaz. Çıktı journald'a düşer.

```bash
# Servis hesabı yolu + uyarı adresi (sarmalayıcı ortam dosyasından okur):
echo 'GOOGLE_APPLICATION_CREDENTIALS=/etc/bluma/<servis-hesabi>.json' >> /etc/bluma/push-worker.env
echo 'ADMIN_EMAIL=destek@d4tecompany.com' >> /etc/bluma/push-worker.env

/opt/bluma-push-worker/cron/install.sh      # kur veya güncelle
/opt/bluma-push-worker/cron/install.sh --remove   # geri al
journalctl -t bluma-cron --since today
```

`install.sh` mevcut crontab'ı `/etc/bluma/crontab.<tarih>.bak` olarak yedekler
ve yalnızca işaretlenmiş bloğu değiştirir — `crontab -` gibi her şeyi silmez,
tekrar tekrar çalıştırılabilir.

**İş başarısız olursa yöneticiye e-posta gider.** Sarmalayıcı çıkış kodunu
boruya kurban etmeden yakalar (`node ... | logger` yazılsaydı cron her zaman
başarı görürdü) ve hata çıktısını `cron/alert.js` ile postalar.

Kurulan işler: günlük son hatırlatma (`--grace-day 6`) ve aylık sayaç
mutabakatı. **Askıya alma satırı bilinçli olarak kapalı** — açma koşulları
`crontab.example` içinde yazılı.

## Yönetim komutları

```bash
export GOOGLE_APPLICATION_CREDENTIALS=/etc/bluma/bluma-dc10e-firebase-adminsdk-fbsvc-2801848a7f.json

node reconcile-counters.js --dry-run        # sayaç mutabakatı (aylık)
node notify-unverified.js --dry-run         # doğrulama hatırlatması
node announce.js --tag v2.1 --title "..." --message "..." --dry-run
node deactivate-unverified.js --dry-run     # süresi dolanları askıya al
node ban-device.js --devices                # cihaz banı
```

Hepsi `--dry-run` destekler; önce onunla çalıştır.

## Bölüm kimliği (`chapterLikeMirror.js`, `assign-chapter-ids.js`)

Bölüme bağlanan her şey (beğeni, yorum, okuma ilerlemesi) bölümün kalıcı
kimliğine (`sourceId`) bağlanır; ayrıntı `features/story/utils/chapterIdentity.ts`.
Sunucu kopyası `chapterIdentity.js`: istemciyle BİREBİR aynı kalmalı.

- `migrate-chapter-ids.js`: salt okunur denetim; kaymış/sahipsiz kayıtları raporlar.
- `assign-chapter-ids.js`: **yalnızca ekler**. sourceId'siz bölüme
  `sourceId = doküman numarası`, hikâyeye `chapterIds`/`chapterHashes`,
  yoruma `chapterId`. Varsayılan kuru çalıştırmadır; tekrar çalıştırılabilir.
  Beğeni kopyalamaz (aşağıdaki dinleyici yapar).
- `chapterLikeMirror.js` (worker'ın içinde sürekli çalışır): mağazadaki eski
  sürümün yazdığı `chapters/{index}/likes/{uid}` kayıtlarını
  `chapterStats/{chapterId}/likes/{uid}` + `likesCount`'a yansıtır. Tek yönlü,
  eskiden yeniye. Yansıma kaydı `mirroredFrom` taşır; her yazım transaction
  içinde "yoksa oluştur + 1" / "bu kayıttan geldiyse sil - 1" olduğu için
  tekrarlanan olay ya da yeniden başlatma sayacı iki kez oynatmaz. Açılışta
  `likes` koleksiyon grubunun tamamını okuyup uzlaştırır (kapalıyken kaçanlar);
  hikâyeye kimlik yazıldığında (yayın ya da göç) o hikâyenin eski beğenilerini
  yansıtır. Yeni sürümde geri alınan yansıma, eski kayıt durdukça yeniden
  gelmesin diye `chapterLikeMirrorSkips`'e not düşülür (yalnızca Admin SDK;
  kuralı yok, istemciye kapalı).

**Maliyet notu:** her worker açılışı bütün `likes` dokümanlarını (hikâye,
yorum, pano beğenileri dahil) ve `stories`'i bir kez okur. Worker'ı gereksiz
yeniden başlatma.

### Kurulum sırası (OTA'dan ÖNCE)

1. Kural yayını (main'den): `firebase deploy --only firestore:rules`
   (`chapterStats` kuralı).
2. Worker'ı güncelle ve dinleyicinin açıldığını gör:

```bash
rsync -av --exclude node_modules --exclude package-lock.json server/push-worker/ root@SUNUCU:/opt/bluma-push-worker/
ssh root@SUNUCU "cd /opt/bluma-push-worker && npm install --omit=dev && systemctl restart bluma-push-worker"
ssh root@SUNUCU "journalctl -u bluma-push-worker -n 50 | grep chapterLikes"
# beklenen: "[chapterLikes] uzlaştırma: N eski kayıt, 0 yansıma"
```

   İlk açılışta `FAILED_PRECONDITION` görülürse (koleksiyon grubu sorgusu
   index isterse) hata mesajındaki bağlantıyla index oluşturulur.

3. Göç (dinleyici çalışırken):

```bash
cd /opt/bluma-push-worker
export GOOGLE_APPLICATION_CREDENTIALS=/etc/bluma/bluma-dc10e-firebase-adminsdk-fbsvc-2801848a7f.json
node assign-chapter-ids.js --out /root/chapter-ids-plan.json          # kuru
node assign-chapter-ids.js --apply --out /root/chapter-ids-applied.json
journalctl -u bluma-push-worker -n 200 | grep chapterLikes            # hata yok
```

4. Doğrulama: bir hikâyede `chapterStats/{id}.likesCount`, aynı bölümün
   `chapters/{index}/likes` altındaki kayıt sayısına eşit olmalı (eski
   `likesCount` alanı zamanla kaymış olabilir; ona göre değil, kayıtlara göre
   karşılaştır).
5. OTA.
