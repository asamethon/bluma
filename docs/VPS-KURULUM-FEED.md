# VPS kurulum kitabı: Node 22, Postgres 16/17, Akış servisi, R2 yedeği

4 Aralık 2026. Sunucu: Hostinger KVM2 (`76.13.254.132`), Ubuntu/Debian.
Kurulum 5 Aralık 2026'da bitti: API `https://blumaapi.d4tecompany.com` (bayrak kapalı).
Komutların hepsi **root** olarak, sunucuda çalıştırılır (`ssh root@SUNUCU`).
Akış servisinin ayrıntılı tasarımı: [server/feed/README.md](../server/feed/README.md).

Her adımın sonunda **Kontrol** satırı var: beklenen çıktı gelmeden sonraki adıma geçme.
Bir şey tutmazsa o adımdaki **Geri dönüş** satırını uygula.

| Adım | Ne | Kesinti |
|---|---|---|
| 0 | Ön kontrol ve yedek | yok |
| 1 | Node 20 → 22 | servis başına ~2-5 sn yeniden başlatma |
| 2 | Postgres 16 (25.10'da 17) | yok |
| 3 | Akış kodu ve göçler | yok |
| 4 | systemd birimleri (`bluma-feed`, `bluma-feed-sync`) | yok |
| 5 | R2 ve gecelik yedek | yok |
| 6 | Geri yükleme denemesi | yok |
| 7 | Cron: sağlık uyarısı, yedek, geri yükleme | yok |
| 10 | Sonraki güncellemeler (`deploy.sh`) | yeniden başlatma, ~3 sn |
| 11 | API'ye Firebase kimliği (şikâyet sonucu bildirimi) | yeniden başlatma |

### Gerçek kurulumda farklı gidenler (5 Aralık 2026)

Kitap Ubuntu 22.04/24.04 varsayıyordu; sunucu **Ubuntu 25.10** çıktı. Aşağıdakiler
kitabın ilgili adımlarına da işlendi:

- **Postgres 17:** 25.10'da 16 paketi yok, 17 kuruldu. Yollar `/etc/postgresql/17/...`,
  `pg_lsclusters` → `17 main`. Şema ve betikler sürümden bağımsız (§2).
- **Hikâye dinleyicisi tam doküman:** üretim Firestore'u canlı dinleyicide alan maskesini
  (`select`) desteklemiyor. Kurulumda `STORIES_FULL_DOCS=1` ile açıldı; kod artık
  varsayılan olarak tam doküman dinliyor, ortam değişkeni kalktı. Birimde
  `Environment=STORIES_FULL_DOCS=1` kaldıysa zararı yok, silinebilir.
- **rclone:** Ubuntu'nun rclone 1.60'ı R2'de `501` veriyordu. rclone.org'dan **1.76**
  kuruldu; `rclone.conf`'a `no_check_bucket = true`, `acl` boş. Bucket'a kısıtlı
  token `rclone lsd r2:` ile listeleyemez; kontrol `rclone lsf r2:bluma-backups/feed` (§5b).
- **Cron:** push-worker rsync edilmedi; sunucudaki `crontab.example`'da üç satır açılıp
  `install.sh` çalıştırıldı (§7).
- **`sudo -u X test -r` sessiz kalıyor:** 25.10'daki sudo ile çıktı vermiyor. Okuma
  kontrolü `sudo -u X head -c 30 <dosya>` (§3).
- **Kod:** sunucuya `git archive` ile `origin/v4/faz2-4-olusturma`'dan gitti (`test/` ve
  `scripts/` hariç). Sonraki güncellemeler aynı yolla, betikle (§10).

---

## 0. Ön kontrol

```bash
cat /etc/os-release | grep -E '^(NAME|VERSION_ID)='
df -h / && free -h
node -v && which node && apt-cache policy nodejs | head -4
systemctl is-active bluma-image-server bluma-push-worker
curl -s 127.0.0.1:8788/health; echo; curl -s 127.0.0.1:8789/health; echo
```

**Kontrol:**
- Ubuntu 22.04, 24.04 ya da 25.10 (Debian 12 de olur). 25.10'da Postgres 17 kurulur (§2).
- Diskte en az 10 GB boş.
- `node -v` → `v20.x`, `which node` → `/usr/bin/node`; `apt-cache policy` satırında `deb.nodesource.com` görünmeli (Node NodeSource'tan kurulu).
- İki servis `active`, iki sağlık ucu `{"ok":true}`.

`which node` `/usr/bin/node` değilse (nvm vb.) **dur**: systemd birimleri `/usr/bin/node` kullanıyor, bu kitap o kurulumu varsayıyor.

Yedek (geri dönüş için):

```bash
mkdir -p /root/yedek-$(date +%F) && cd /root/yedek-$(date +%F)
cp -a /etc/bluma etc-bluma && cp -a /etc/systemd/system/bluma-* .
crontab -l > crontab.txt 2>/dev/null; node -v > node-surumu.txt
```

---

## 1. Node 20 → 22 (kesintisiz yükseltme)

Mantık: `apt` yeni Node'u diske yazar ama **çalışan süreçler eski Node ile çalışmaya devam eder**. Servisler ancak tek tek yeniden başlatılınca yeni sürüme geçer. Önce yeni Node'un görsel servisinin native paketlerini (`sharp`, `@tensorflow/tfjs-node`) yükleyebildiğini kopyada denersin, sonra servisleri sırayla yeniden başlatırsın.

### 1a. Node 22'yi kur

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt-get install -y nodejs
node -v
```

**Kontrol:** `v22.x`. `systemctl is-active bluma-image-server bluma-push-worker` hâlâ `active` (henüz yeniden başlatılmadılar).

### 1b. Görsel servisini kopyada dene (canlıya dokunmadan)

```bash
rm -rf /root/img-deneme && cp -a /opt/bluma-image-server /root/img-deneme
cd /root/img-deneme && npm rebuild
node -e "require('sharp'); require('@tensorflow/tfjs-node'); console.log('native paketler Node', process.version, 'ile yüklendi')"
```

**Kontrol:** son satır `native paketler Node v22.x ile yüklendi`. Bir `Error`/`NODE_MODULE_VERSION` hatası görürsen **dur** ve 1d'deki geri dönüşü uygula.

İkisi de N-API kullanıyor, normalde yeniden derleme gerekmiyor; `npm rebuild` güvence için.

### 1c. Servisleri sırayla yeniden başlat

Trafiğin düşük olduğu bir saatte. **push-worker notu:** yeniden başlarken birkaç saniyelik pencerede oluşan bildirimlerin push'u gitmez (worker açılışta eski kayıtları atlar); uygulama içi bildirimler etkilenmez.

```bash
# 1) push-worker
cd /opt/bluma-push-worker && npm rebuild
systemctl restart bluma-push-worker && sleep 5
systemctl is-active bluma-push-worker; curl -s 127.0.0.1:8789/health; echo
journalctl -u bluma-push-worker -n 30 --no-pager | grep -E "başladı|chapterLikes|Error"
```

**Kontrol:**
- `active`, `{"ok":true}`.
- Günlükte `Bluma push worker başladı` ve birkaç saniye içinde `[chapterLikes] uzlaştırma: N eski kayıt, M yansıma`.
- `Error` satırı yok.

```bash
# 2) görsel servisi
cd /opt/bluma-image-server && npm rebuild
systemctl restart bluma-image-server && sleep 10
systemctl is-active bluma-image-server; curl -s 127.0.0.1:8788/health; echo
journalctl -u bluma-image-server -n 30 --no-pager | grep -E "nsfw|Error"
```

**Kontrol:** `active`, `{"ok":true}`, günlükte `nsfw: model yüklendi`. Uygulamadan bir profil fotoğrafı yükle, görünmeli.

Ardından: `rm -rf /root/img-deneme`.

### 1d. Geri dönüş (yalnız sorun çıkarsa)

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y --allow-downgrades nodejs=20.*
cd /opt/bluma-image-server && npm rebuild && systemctl restart bluma-image-server
cd /opt/bluma-push-worker && npm rebuild && systemctl restart bluma-push-worker
```

---

## 2. Postgres 16 (Ubuntu 25.10'da 17)

Ubuntu **25.10**'da 16 paketi yok; dağıtımın 17'si kurulur (canlı sunucu böyle):

```bash
apt-get install -y postgresql-17 postgresql-client-17
```

Bu durumda aşağıdaki `16` geçen yolları `17` oku (`/etc/postgresql/17/main/conf.d/`).

Ubuntu **24.04**'te Postgres 16 varsayılan pakettir:

```bash
apt-get install -y postgresql-16 postgresql-client-16
```

Ubuntu **22.04** / Debian 12'de önce resmî PGDG deposu:

```bash
apt-get install -y postgresql-common && /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y
apt-get install -y postgresql-16 postgresql-client-16
```

Rol, veritabanı ve bellek ayarı:

```bash
sudo -u postgres createuser bluma_feed
sudo -u postgres createdb -O bluma_feed bluma_feed
cat > /etc/postgresql/16/main/conf.d/bluma.conf <<'EOF'
shared_buffers = 512MB
work_mem = 8MB
max_connections = 40
EOF
systemctl restart postgresql
```

**Kontrol:**
- `pg_lsclusters` → `16 main ... online` (25.10'da `17 main`).
- `ss -ltnp | grep 5432` → yalnızca `127.0.0.1:5432` (ve `[::1]`), `0.0.0.0` **olmamalı**.
- `sudo -u postgres psql -tAc "show shared_buffers"` → `512MB`.

---

## 3. Akış kodu ve göçler

Mac'ten (repo kökünde). Canlı kurulumda kod `git archive` ile belirli bir commit'ten
gitti; sonraki güncellemeler için §10'daki betik aynı işi yapar:

```bash
rm -rf /tmp/bluma-feed && mkdir /tmp/bluma-feed
git archive origin/v4/faz2-4-olusturma server/shared server/feed | tar -x -C /tmp/bluma-feed
rm -rf /tmp/bluma-feed/server/feed/test /tmp/bluma-feed/server/feed/scripts
rsync -av /tmp/bluma-feed/server/ root@76.13.254.132:/opt/bluma-feed/
```

Sunucuda:

```bash
useradd --system --home /opt/bluma-feed --shell /usr/sbin/nologin bluma_feed
cd /opt/bluma-feed/feed && npm ci --omit=dev
chown -R bluma_feed:bluma_feed /opt/bluma-feed
apt-get install -y acl
setfacl -m u:bluma_feed:r /etc/bluma/bluma-dc10e-firebase-adminsdk-fbsvc-2801848a7f.json
cd /opt/bluma-feed/feed
sudo -u bluma_feed env PGHOST=/var/run/postgresql PGDATABASE=bluma_feed node migrate.js
sudo -u bluma_feed env PGHOST=/var/run/postgresql PGDATABASE=bluma_feed node migrate.js --status
```

**Kontrol:**
- `ls /opt/bluma-feed` → `feed  shared`.
- Göç çıktısı `uygulandı: 001_mirror.sql`, `--status` satırında `uygulandı  001_mirror.sql`.
- `sudo -u bluma_feed head -c 30 /etc/bluma/bluma-dc10e-firebase-adminsdk-fbsvc-2801848a7f.json` → JSON'un başı (`{"type": "service_account"…`). Ubuntu 25.10'da `sudo -u … test -r` hiçbir şey yazmaz, ona güvenme.

---

## 4. systemd birimleri

İki birim, [server/feed/README.md §4](../server/feed/README.md)'teki içerikle:

- `/etc/systemd/system/bluma-feed.service` (API, `127.0.0.1:8790`)
- `/etc/systemd/system/bluma-feed-sync.service` (Firestore → Postgres)

```bash
systemctl daemon-reload
systemctl enable --now bluma-feed-sync
journalctl -u bluma-feed-sync -f
```

**Kontrol (sync):** 1-2 dakika içinde dört satır: `[users] tam eşitleme: N satır`, `[follows] …`, `[blocks] …`, `[conversations] …`. `FAILED_PRECONDITION` görürsen hata mesajındaki bağlantıyla index oluştur, sonra `systemctl restart bluma-feed-sync`. Ctrl+C ile izlemeyi bırak.

```bash
systemctl enable --now bluma-feed
sleep 3 && curl -s 127.0.0.1:8790/health; echo
sudo -u bluma_feed psql -h /var/run/postgresql bluma_feed -c "select count(*) from users"
```

**Kontrol:** `/health` → `{"ok":true,...}` ve dört kaynağın `ageSeconds` değeri 60'tan küçük. `users` sayısı Firebase'deki kullanıcı sayısına yakın (~850+). `ok:false` ve `stale` listesinde kaynak varsa sync günlüğüne bak.

Dayanıklılık denemesi (isteğe bağlı): `systemctl stop bluma-feed-sync`; 6 dakika sonra `/health` → HTTP 503 ve `stale` dolu; `systemctl start bluma-feed-sync` ile geri döner.

---

## 5. Cloudflare R2 ve gecelik yedek

### 5a. R2 tarafı (Cloudflare panelinde, sen)

1. R2 → **Create bucket** → ad: `bluma-backups`.
2. R2 → **Manage API tokens** → yeni token: izin **Object Read & Write**, kapsam yalnızca `bluma-backups`.
3. Elinde dört bilgi olacak: **Account ID**, **Access Key ID**, **Secret Access Key**, endpoint `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`.

### 5b. rclone (sunucuda)

Ubuntu paketi eski (25.10'da 1.60) ve R2'de `501 Not Implemented` veriyor. Resmî
kurulumla güncelini al (canlıda 1.76):

```bash
curl -fsSL https://rclone.org/install.sh | bash
rclone version | head -1
rclone config
```

`rclone config` sorularına verilecek cevaplar (anahtarları **yalnızca bu ekrana** gir; dosyaya ya da sohbete yazma):

| Soru | Cevap |
|---|---|
| n/s/q | `n` (yeni) |
| name | `r2` |
| Storage | `s3` |
| provider | `Cloudflare` |
| env_auth | `false` |
| access_key_id | **Access Key ID** |
| secret_access_key | **Secret Access Key** |
| region | boş bırak (Enter) |
| endpoint | `https://<ACCOUNT_ID>.r2.cloudflarestorage.com` |
| acl | boş bırak (Enter) |
| Edit advanced config | `y`; `no_check_bucket` → `true`, diğerleri Enter |

rclone bunları **`/root/.config/rclone/rclone.conf`** dosyasına yazar (yedek betiği root olarak çalıştığı için doğru yer). Dosyayı kilitle:

```bash
chmod 600 /root/.config/rclone/rclone.conf
grep -E 'no_check_bucket|acl' /root/.config/rclone/rclone.conf
rclone lsf r2:bluma-backups/feed
```

**Kontrol:** `no_check_bucket = true` satırı var, `acl` yok ya da boş. `rclone lsf` hata
vermeden döner (ilk yedekten önce boş liste). Token yalnız `bluma-backups`'a kısıtlı
olduğu için `rclone lsd r2:` (bütün bucket'ları listeleme) `AccessDenied` verir; bu
beklenen durum, kontrol olarak kullanma. `501` görürsen rclone eski: `rclone version`.

### 5c. Yedek hedefi ve ilk yedek

```bash
mkdir -p /etc/bluma
echo 'BACKUP_REMOTE=r2:bluma-backups/feed' > /etc/bluma/feed-backup.env
chmod 600 /etc/bluma/feed-backup.env
/opt/bluma-feed/feed/cron/pg-backup.sh; echo "çıkış=$?"
rclone lsf r2:bluma-backups/feed
journalctl -t bluma-feed-backup -n 5 --no-pager
```

**Kontrol:** `çıkış=0`; `rclone lsf` → `feed-YYYYMMDD-HHMM.dump`; günlükte `yedek tamam: … → r2:bluma-backups/feed`. `ls -l /var/backups/bluma-feed` dosyası `-rw-------`.

---

## 6. Geri yükleme denemesi (ilk kez elle; denenmemiş yedek yedek sayılmaz)

```bash
/opt/bluma-feed/feed/cron/restore-test.sh; echo "çıkış=$?"
```

**Kontrol:**
- `schema_migrations`, `users`, `follows`, `blocks`, `conversations` için `canlı N, geri yüklenen M` satırları; M, N'ye eşit ya da çok yakın.
- Son satır `geri yükleme denemesi tamam: feed-….dump`, `çıkış=0`.
- `sudo -u postgres psql -lqt | cut -d'|' -f1 | grep restore` boş (geçici veritabanı silinmiş).

Betik canlı veritabanına dokunmaz; yedeği R2'den indirip geçici `bluma_feed_restore_test` veritabanına yükler.

---

## 7. Cron: sağlık uyarısı, gecelik yedek, haftalık geri yükleme

Uyarı e-postası push-worker'ın `cron/alert.js`'i üzerinden gider. Önce posta yolunun çalıştığını gör:

```bash
cd /opt/bluma-push-worker && set -a && . /etc/bluma/push-worker.env && set +a
echo "kurulum denemesi" | node cron/alert.js "VPS kurulum denemesi"
```

**Kontrol:** `ADMIN_EMAIL` adresine "Bluma cron hatası: VPS kurulum denemesi" konulu posta gelir.

Sunucudaki `/opt/bluma-push-worker/cron/crontab.example` içindeki **AKIŞ SERVİSİ** bloğunda
üç satırın başındaki `# ` işaretini kaldır (canlıda böyle yapıldı; push-worker'ı yeniden
rsync etmek gerekmez):

```
*/5 * * * *  /opt/bluma-push-worker/cron/bluma-cron.sh check-feed-health.js
15 3 * * *   /opt/bluma-feed/feed/cron/pg-backup.sh
0 5 * * 0    /opt/bluma-feed/feed/cron/restore-test.sh
```

```bash
nano /opt/bluma-push-worker/cron/crontab.example
/opt/bluma-push-worker/cron/install.sh
crontab -l | grep -E "feed|check-feed-health"
```

**Kontrol:** üç satır listede. Önceki crontab'ın yedeği `/etc/bluma/crontab.*.bak` altında.

Sağlık yoklamasını elle dene:

```bash
/opt/bluma-push-worker/cron/bluma-cron.sh check-feed-health.js; echo "çıkış=$?"
journalctl -t bluma-cron -n 5 --no-pager
```

**Kontrol:** servis sağlıklıyken `çıkış=0`. Arıza denemesi (isteğe bağlı): `systemctl stop bluma-feed` → bir sonraki 5 dakikalık turda **tek** uyarı postası gelir, tekrarları saatte bir; `systemctl start bluma-feed` sonrası günlükte `Akış servisi düzeldi.`

---

## 8. Faz 2: Akış uçları (PR 1 birleşince)

Önce §1-7 bitmiş olmalı. Bu adım kodu günceller, `002_feed.sql` göçünü uygular,
hikâye aynasını başlatır ve API'yi dışarı açar. Uygulama tarafı uzak bayrak
(`feed`) kapalıyken bu uçları çağırmaz; açmak ayrı bir karar.

### 8a. Kod ve göç

Mac'ten (repo kökünde, `v4/faz-2` birleştikten sonra):

```bash
rsync -av --exclude node_modules --exclude package-lock.json --exclude test server/shared server/feed root@76.13.254.132:/opt/bluma-feed/
```

Sunucuda:

```bash
cd /opt/bluma-feed/feed && npm ci --omit=dev && chown -R bluma_feed:bluma_feed /opt/bluma-feed
sudo -u bluma_feed env PGHOST=/var/run/postgresql PGDATABASE=bluma_feed node migrate.js
systemctl restart bluma-feed-sync bluma-feed
journalctl -u bluma-feed-sync -n 30 --no-pager
```

**Kontrol:**
- Göç çıktısı `uygulandı: 002_feed.sql`.
- Sync günlüğünde `[stories] ilk eşitleme: olay kartı üretilmedi` ve `[stories] tam eşitleme: N satır` (N ≈ yayındaki hikâye sayısı, ~135).
- `curl -s 127.0.0.1:8790/health` → `ok:true`, `sync` içinde `stories` de var.
- Günlükte `FAILED_PRECONDITION` görürsen hata mesajındaki bağlantıdan index oluştur. (Alan maskesi hatası artık çıkmaz: hikâyeler tam doküman dinleniyor.)

### 8b. API'yi dışarı açmak (nginx + certbot)

Alan adı `blumaapi.d4tecompany.com` (4 Aralık kararı: sunucu ileride Akış'tan fazlasını
taşıyacak). DNS A kaydı `76.13.254.132`.

`/etc/nginx/sites-available/bluma-api`:

```nginx
server {
    listen 80;
    server_name blumaapi.d4tecompany.com;
    client_max_body_size 64k;

    location / {
        proxy_pass http://127.0.0.1:8790;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
ln -s /etc/nginx/sites-available/bluma-api /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx
certbot --nginx -d blumaapi.d4tecompany.com
curl -s https://blumaapi.d4tecompany.com/health; echo
curl -s https://blumaapi.d4tecompany.com/v1/feed/for-you; echo
```

**Kontrol:** `/health` dışarıdan `ok:true`; `for-you` → `{"items":[],"nextCursor":null}` (henüz gönderi yok; olay kartları yeni bölüm yayınlandıkça gelir).

`X-Forwarded-For` şart: hız sınırı misafirde IP'ye bakar (`app.set('trust proxy', 1)`).

### 8c. Uygulamaya bağlamak

EAS ortamlarına (preview, production) `EXPO_PUBLIC_FEED_API_URL=https://blumaapi.d4tecompany.com`.
Bayrak açılana kadar uygulama yalnız `/config`'i okur.

**Bayraklar (`/etc/systemd/system/bluma-feed.service.d/flags.conf`): değer TEK TIRNAKLA yazılır.**

```ini
[Service]
Environment='FEATURE_FLAGS={"feed":true,"paragraphComments":true}'
```

Tırnaksız (`Environment=FEATURE_FLAGS={"feed":true}`) yazılırsa systemd çift tırnakları
siler, JSON bozulur ve sunucu **bütün bayrakları kapalı** sayar (10 Aralık 2026'da oldu).
Değiştirdikten sonra `systemctl daemon-reload && systemctl restart bluma-feed`; kontrol:
`curl -s https://blumaapi.d4tecompany.com/config` bayrakları göstermeli.
11 Aralık 2026 canlı değeri: `{"feed":true,"paragraphComments":true,"selectionMenu":true,"chapterEnd":true}`.

**Bildirim izin listesi (PR 4.12b, v4 yayınına kadar):** aynı dosyaya ayrı satır, uid'ler virgülle:

```ini
Environment='NOTICE_ALLOWLIST=<UID1>,<UID2>'
```

`loyal_reader` ve `milestone` bildirimleri yalnız bu uid'lere gider, diğerleri bekler;
`premiere_started` ve `question_received` listede olmayana hiç yazılmaz (bkz. docs/V4-FAZ4-PLANI.md
§12-13, §12-14). `/config`'te görünmez; `journalctl -u bluma-feed` açılışta
`[notices] izin listesi: N uid` yazmalı.

**Gönderi etkileşim bildirimleri (yanıt, alıntı, bahsetme, beğeni/paylaşım özeti):** aynı dosyaya ayrı
satır; varsayılan kapalı. İzin listesine bağlı değildir (Akış gönderisi yalnız v4'te var).

```ini
Environment='FEED_NOTICES=1'
```

Açılışta `journalctl -u bluma-feed` `[notices] gönderi etkileşim bildirimleri AÇIK` yazmalı; kapatmak
için satırı silip `daemon-reload` + `restart`. Kurallar ve tür tablosu: docs/AKIS-API.md.

### 8d. Geri alma

Uçlar uygulamada bayrağa bağlı: sorun olursa önce `FEATURE_FLAGS`'ten `feed`'i kaldır
(`systemctl edit bluma-feed`, sonra `systemctl restart bluma-feed`). Göç geri alınmaz;
`002` yalnız yeni tablo ekler, eski tablolara dokunmaz.

---

## 9. Bölüm kimliği göçü: v4 yayınından önce ve sonra haftada bir

Akış'ta bölüme bağlama ve spoiler örtüsü bölümün **kalıcı** kimliğine dayanır.
Eski sürümün yazdığı hikâyelerde bu kimlik yok. `assign-chapter-ids.js` (push-worker)
**yalnız eksik olanı ekler**, hiçbir alanı silmez ya da değiştirmez; tekrar çalıştırmak
güvenli:

- bölümde `sourceId` yoksa → doküman numarası
- hikâyede `chapterIds` alanı **hiç yoksa** → `chapterIds` + `chapterHashes`
- yorumda `chapterId` yoksa → bölüm sırasından

**Ne zaman:** v4 mağazaya çıkmadan önce bir kez, sonra eski sürüm kullanıcıları azalana
kadar haftada bir. Ön koşul: push-worker çalışıyor olmalı (bölüm beğenilerini
`chapterLikeMirror.js` yansıtır).

```bash
cd /tmp
# 1) Kuru çalıştırma: hiçbir şey yazmaz, ne yazacağını söyler
sudo -u bluma-push env GOOGLE_APPLICATION_CREDENTIALS=/etc/bluma/bluma-dc10e-firebase-adminsdk-fbsvc-2801848a7f.json \
  node /opt/bluma-push-worker/assign-chapter-ids.js --out /tmp/chapter-ids-plan.json
# 2) Tablo makulse uygula
sudo -u bluma-push env GOOGLE_APPLICATION_CREDENTIALS=/etc/bluma/bluma-dc10e-firebase-adminsdk-fbsvc-2801848a7f.json \
  node /opt/bluma-push-worker/assign-chapter-ids.js --apply --out /tmp/chapter-ids-applied.json
```

**Kontrol:** ikinci çalıştırmadan hemen sonra kuru çalıştırmayı tekrarla; `storyIdentityWrites`,
`sourceIdsAssigned` ve `commentChapterIds` sıfır olmalı.

**Bilinen sınır:** kimlik listesi bir kez yazılmış bir hikâyeye eski sürüm sonradan bölüm
eklerse liste bayatlar (`chapterIds` sayısı ≠ `chaptersCount`). Betik var olan listeye
dokunmadığı için bunu düzeltmez; yazar yeni sürümden bir kez yayınladığında liste
yenilenir. O arada o hikâyenin yeni bölümlerine bağlanılamaz ve olay kartında bölüm
numarası boş kalır. Kuru çalıştırma bu hikâyeleri ayrıca saymaz.

**Maliyet:** her çalıştırma bütün hikâyeleri, bölümlerini ve yorumlarını okur (birkaç bin
Firestore okuması). Haftada bir yeterli; daha sık çalıştırma.

---

## 10. Sonraki güncellemeler: `deploy.sh`

Mac'te, repo içinde. Belirli bir commit'ten temiz kopya alır (commit'lenmemiş değişiklik
gitmez), sunucudaki kopyayı `/opt/bluma-feed.prev`'e yedekler, rsync eder (commit'te
olmayan dosyalar sunucudan da silinir), `npm ci` (repodaki `package-lock.json`'la birebir aynı
ağaç), göç,
iki servisi yeniden başlatır ve `/health`'i içeriden ve dışarıdan bekler.

```bash
server/feed/scripts/deploy.sh origin/v4/faz2-6-guvenlik
```

Önce gidecek commit'i, sunucudakini (`/opt/bluma-feed/REVISION`), değişen dosyaları ve
yeni göçleri gösterip onay ister (`--yes` sormaz). İlk çalıştırmada `REVISION` yok,
"bilinmiyor" yazar; sorun değil.

**Kontrol:** son satır `Tamam: <sha>`; üstünde `/health` JSON'u `ok:true`.

**Geri dönüş:** sağlık gelmezse betik günlüğü ve şu komutu yazar (kodu geri alır; göç
geri alınmaz, göçler yalnız ekleme yaptığı için eski kod yeni şemayla çalışır):

```bash
ssh root@76.13.254.132 "rsync -a --delete /opt/bluma-feed.prev/ /opt/bluma-feed/ && systemctl restart bluma-feed-sync bluma-feed"
```

---

## 11. API'ye Firebase kimliği (şikâyet sonucu bildirimi)

Moderasyon kuyruğunda bir şikâyet kapatılınca (`POST /v1/admin/posts/:id/resolve`) API,
şikâyet edenlere Firestore `notifications` dokümanı yazar (Admin SDK; `firestore.rules`
değişmez). Bunun için API sürecinin de servis hesabı dosyasını okuması gerekir. Sync
aynı kullanıcıyla (`bluma_feed`) zaten okuyor; ACL §3'te verildi.

1. Okuma izni hâlâ yerinde mi:

   ```bash
   getfacl /etc/bluma/bluma-dc10e-firebase-adminsdk-fbsvc-2801848a7f.json | grep bluma_feed
   sudo -u bluma_feed head -c 30 /etc/bluma/bluma-dc10e-firebase-adminsdk-fbsvc-2801848a7f.json; echo
   ```

   **Kontrol:** `user:bluma_feed:r--` ve JSON'un başı. Yoksa:
   `setfacl -m u:bluma_feed:r /etc/bluma/bluma-dc10e-firebase-adminsdk-fbsvc-2801848a7f.json`

2. API birimine ortam değişkeni (drop-in; ana birim dosyası değişmez):

   ```bash
   mkdir -p /etc/systemd/system/bluma-feed.service.d
   printf '[Service]\nEnvironment=GOOGLE_APPLICATION_CREDENTIALS=%s\n' \
     /etc/bluma/bluma-dc10e-firebase-adminsdk-fbsvc-2801848a7f.json \
     > /etc/systemd/system/bluma-feed.service.d/firebase.conf
   cat /etc/systemd/system/bluma-feed.service.d/firebase.conf
   systemctl daemon-reload
   systemctl show bluma-feed -p Environment | tr ' ' '\n' | grep GOOGLE
   ```

3. Kodu güncelle (§10; bildirim kodu `v4/faz2-6-guvenlik` ve sonrasında). Betik servisi
   yeniden başlatır. Kodu daha önce güncellediysen yalnız `systemctl restart bluma-feed`.

**Kontrol:** ilk kapatılan şikâyetten sonra `journalctl -u bluma-feed -n 20 --no-pager`'da
`şikâyet sonucu bildirimi yazılamadı` satırı **olmamalı**. Kimlik eksikse karar yine
geçerli olur (gönderi kaldırılır/şikâyet kapanır), yalnız bildirim yazılmaz ve bu satır
düşer.

Eski sürüm (3.0.x) bu bildirimi tanımaz: genel zil ikonu ve dokümandaki Türkçe başlık/metin
görünür, dokununca bir yere gitmez; push da aynı metinle gider. v4 metni okuyanın dilinde
üretir.

## 12. Admin yetkisi verme

Uygulamadaki moderasyon satırı (Ayarlar › Moderasyon, birleşik şikâyet kuyruğu) ve Akış API'nin bütün
`/v1/admin/*` uçları (`GET /v1/admin/reports`, `.../posts/:id/resolve`, `.../questions/:id/resolve`,
`.../premiere-messages/:id/resolve`, `GET /v1/admin/question-reports`) Firebase Auth'ta **`admin: true` custom
claim'i** ister (`server/feed/auth.js` `requireAdmin`; `firestore.rules` `isAdmin()` aynı claim'e bakar). Claim
yoksa satır görünmez, uçlar `403` döner.

Claim'i vermek için sunucuda tek satır (push-worker'ın kurulu `firebase-admin`'i ve servis hesabıyla; hesabın
var olan claim'leri korunur, yalnız `admin: true` eklenir). `<UID>` yerine hesabın Firebase uid'i
(Firebase konsolu › Authentication › kullanıcı satırı):

```bash
cd /opt/bluma-push-worker && set -a && . /etc/bluma/push-worker.env && set +a && node --input-type=module -e "import { initializeApp, applicationDefault } from 'firebase-admin/app'; import { getAuth } from 'firebase-admin/auth'; initializeApp({ credential: applicationDefault() }); const auth = getAuth(); const user = await auth.getUser('<UID>'); await auth.setCustomUserClaims(user.uid, { ...(user.customClaims ?? {}), admin: true }); console.log(user.email, (await auth.getUser(user.uid)).customClaims);"
```

**Kontrol:** son satırda hesabın e-postası ve `{ admin: true, ... }` (varsa eski claim'lerle birlikte). Uid yanlışsa
`auth/user-not-found` ile durur, hiçbir şey yazılmaz. Komut push-worker'a, servislere ve veritabanına
dokunmaz; yeniden başlatma gerekmez.

**Sonra:** claim, hesabın kimlik jetonuna ancak jeton yenilenince girer. Uygulamada **çıkış yapıp yeniden
giriş yap** (en geç bir saatte kendiliğinden de yenilenir, ama beklemeye gerek yok). Moderasyon satırı ancak
bundan sonra görünür.

Yetkiyi geri almak: aynı komutta `admin: true` yerine `admin: false`, ardından yine çıkış/giriş.

---

## Bitiş listesi

- [ ] `node -v` → v22; görsel servisi ve push-worker `active`, sağlık uçları `ok`.
- [ ] `pg_lsclusters` → 16 (25.10'da 17) online, yalnız localhost.
- [ ] `bluma-feed` ve `bluma-feed-sync` `active` ve `enabled`; `/health` 200.
- [ ] R2'de en az bir `feed-*.dump`; geri yükleme denemesi `tamam`.
- [ ] Crontab'da üç Akış satırı; deneme uyarı postası geldi.
- [ ] `/root/yedek-<tarih>` duruyor (bir hafta sonra silinebilir).
- [ ] (Faz 2) Bölüm kimliği göçü v4 yayınından önce çalıştı (§9); haftalık hatırlatma kuruldu.
- [ ] (Faz 2) `002_feed.sql` uygulandı, `/health`'te `stories` var, API dışarıdan HTTPS ile açılıyor.
- [ ] (Faz 2) API biriminde `GOOGLE_APPLICATION_CREDENTIALS` (§11).
- [ ] (Faz 4) Moderasyon yapacak hesaplarda `admin` claim'i (§12), çıkış/giriş sonrası moderasyon satırı görünüyor.
