# Bluma v4: kodlama planı

2 Aralık 2026. Hedef: v4.0 mağaza sürümü Ocak sonu.

Bu plan Claude Code içindir. Yeni kod yazmadan önce `CLAUDE.md`, `docs/ARCHITECTURE.md` ve `docs/DESIGN.md` kuralları geçerli; bu plan onların yerine geçmez.

## Girdiler

- **Tasarım:** dört Claude Design tuvali. Bağlantılar ve 74 bileşenin tam listesi: `docs/V4-BILESENLER.md`. Ekranları kodlarken ilgili tuvalin çerçevesini ve altındaki notu esas al. Tuvaller Samet'in hesabında özel; ekran görüntüsü ya da HTML gerekirse Samet'ten iste.
- **Ürün kapsamı ve kararlar:** projedeki `claude/bluma-v4-kapsam.md` ve `claude/bluma-v4-tasarim-prompt.md` (tasarım brief'i; davranış kuralları orada, örneğin spoiler, prömiyer, eşikler).
- **Bugünkü uygulamanın ekran görüntüleri:** `design-refs/` (git'e girmez).

## Mimari kararlar

### 1. Akış VPS'te Postgres + küçük bir API (karar: 2 Aralık)

`docs/ALTYAPI-KARARI.md` (12 Ekim) VPS'te veritabanını tek nokta arızası ve bakım yükü yüzünden elemişti. 14 Kasım'da Firestore'dan kendi sunucuya geçiş kararı alındı, 2 Aralık'ta Akış'ın ilk parça olarak Postgres'te kurulmasına karar verildi. Gerekçe: Takip sekmesi ("takip ettiğim N kişinin gönderileri") Firestore'da `in` sorgusunun 30 değer sınırına takılıyor; ya takipçi başına zaman çizelgesi yazmak (yazma çoğalması) ya da çoklu sorgu birleştirmek gerekiyor. Postgres'te tek JOIN.

**İlk iş:** `ALTYAPI-KARARI.md`'ye bu kararı ve aşağıdaki önlemleri "2 Aralık güncellemesi" olarak ekle.

Tek nokta arızası için önlemler (hepsi Faz 1'de, isteğe bağlı değil):
- Akış servisi ve Postgres, görsel servisinden ve push-worker'dan **ayrı systemd birimleri**. Biri çökerse diğerleri sürer.
- Gecelik `pg_dump`, sunucu dışına kopya (R2 kuruluysa oraya, değilse ikinci bir konum) ve 14 günlük saklama. **Geri yükleme bir kez denenmiş olacak**, denenmemiş yedek yedek sayılmaz.
- Sağlık uç noktası (`/health`) ve `server/push-worker/cron/alert.js` desenine bağlı uyarı.
- Bütçe izin verirse Akış + Postgres için ayrı küçük bir VPS. Karar Samet'in; plan tek VPS'te de çalışacak şekilde yazılsın.

### 2. Kaynak-gerçek ayrımı

| Veri | Gerçek kaynak | Akış servisi ne yapar |
|---|---|---|
| Kimlik, kullanıcı profili, takip ilişkileri | Firestore | Admin SDK dinleyicisiyle Postgres'e **tek yönlü yansıtır** (`users`, `follows`). Akış servisi bunlara yazmaz. |
| Hikâye, bölüm, okuma ilerlemesi, yorumlar, DM, bildirim | Firestore | Hikâye ve bölüm olaylarını dinleyip **olay kartı** üretir. |
| Profil panosu (`conversations` koleksiyonu) | **Firestore'da kalır** | Postgres'e yansıtır, Akış'ta pano kartı olarak gösterir. Uygulamanın eski sürümleri panoya yazmaya devam ettiği için pano v4'te de Firestore'a yazılır; böylece eski ve yeni sürüm aynı panoyu görür. |
| Akış gönderileri, yanıtlar, beğeni, yeniden paylaşım, anket oyları, etiketler, bölüm bağları, sessize alma, Akış şikâyetleri, Yazara Sor, prömiyer sohbeti, "şu an okuyor" | **Postgres** | Tek sahibi. |

Engelleme bugün Firestore'daysa orada kalır ve Postgres'e yansıtılır; Akış sorguları yansıyan tabloya göre süzer.

### 3. Akış servisi: `server/feed`

- Mevcut `server/` deseni: Node, Express, `express-rate-limit`, Firebase ID token doğrulaması (`server/auth.js` ile aynı `jose` yaklaşımı; ortak modül çıkar, kopyalama).
- Postgres istemcisi: `pg` ve elle yazılmış SQL + `server/feed/migrations/` altında sıralı göç dosyaları. ORM ekleme.
- Senkronizasyon (Firestore → Postgres) ayrı bir süreç: `server/feed/sync`, push-worker'daki `watchAdded` desenini kullanır. Açılışta tam eşitleme, sonra dinleyici.
- Görseller mevcut medya servisinden (`/upload`, `/upload-gif`) geçer; NSFW kapısı (`server/nsfw.js`) zaten var. Akış gönderisi yalnızca medya servisinin döndürdüğü URL'yi saklar.
- Uç noktalar (taslak, Claude Code netleştirir):
  - `GET /feed/for-you?cursor=`, `GET /feed/following?cursor=`, `GET /feed/new-count?since=`
  - `POST /posts`, `DELETE /posts/:id`, `GET /posts/:id` (yanıtlarla), `POST /posts/:id/like|repost|vote`
  - `GET /tags/trending`, `GET /tags/:tag?sort=popular|new`
  - `POST /reports`, `POST|DELETE /mutes`
  - `POST /presence/:storyId` (şu an okuyor), `GET /presence?storyIds=`
  - `GET|POST /premiere/:chapterId/messages`
  - `POST /questions`, `GET /questions/inbox`, `POST /questions/:id/answer|delete`
- **Sıralama ("Senin İçin"):** makine öğrenmesi yok. `skor = (beğeni + 2·yanıt + yeniden paylaşım + 1) / (yaş_saat + 2)^1.5`, son 72 saat, sessize alınan ve engellenenler süzülür. Hikâye öneri kartları (her 5-6 gönderide bir) istemcide mevcut keşif verisinden araya eklenir.
- **"Takip":** kronolojik, `follows` JOIN, imleçli sayfalama.
- **Canlılık:** gönderi başına dinleyici yok. Akış ekranı açıkken 45 saniyede bir `new-count`; balon yalnızca liste kaydırılmışken görünür (tasarım notu). Prömiyer sohbeti, oda açıkken 4 saniyede bir yoklar. SSE gerekirse sonra.
- **Spoiler kalkanı istemcide:** sunucu gönderinin `chapterLink`'ini (hikâye + bölümün kalıcı kimliği, sıra numarası değil; bkz. Faz 1 bölüm kimliği düzeltmesi) döner; örtüye istemci, cihazdaki okuma ilerlemesine bakarak karar verir. Okuma ilerlemesi Postgres'e kopyalanmaz.
- **Şu an okuyor:** okuyucu açıkken 60 saniyede bir sinyal; Postgres'te `presence(story_id, user_id, seen_at)`, 2 dakikadan eski satırlar sayılmaz. 3'ün altındaki sayı istemciye dönmez. Bunu Firestore'a yazmak yazma faturasını büyütürdü; Postgres'te olmasının bir sebebi de bu.

### 4. Native ve OTA ayrımı

`app.json` `runtimeVersion` politikası `fingerprint`: native bir değişiklik yeni binary ister, OTA o binary'ye gidemez.

**Strateji: native önce, özellikler bayrakla.** v4 binary'si bütün native parçaları erkenden içerir; özellikler uzak bir bayrakla (Akış servisinden `GET /config` ya da mevcut güncelleme altyapısı) kapalı gelir ve hazır oldukça açılır. Böylece mağaza incelemesi geliştirmenin sonunu beklemez.

v4 binary'sine girmesi gereken native parçalar:
- **Apple Music (MusicKit):** iOS için yerel Swift modülü (`modules/` altında Expo modülü). Android'de v4.0'da MusicKit yok; Android'de herkes YouTube yolunu kullanır. MusicKit geliştirici jetonu sunucuda üretilir (Apple anahtarı VPS'te, istemciye asla gitmez).
- **Arka planda ses:** `expo-audio` (kurulu, ~56) arka plan çalma ayarı ve iOS `UIBackgroundModes: audio`. Ambiyans ve Apple Music için.
- **iOS widget'ları:** WidgetKit hedefi (config plugin ile, örneğin `@bacons/apple-targets`) ve uygulama ile widget arasında App Group paylaşımlı depolama (seri, okumaya devam et).
- **Metin seçimi menüsü:** React Native'de seçilen metne özel menü eklemek native iş gerektirebilir. Önce bir spike (aşağıda). Native gerekiyorsa binary'ye girer.

Saf JavaScript olanlar (OTA ile gelebilir): Akış istemcisi, Gündem ve etiket, YouTube alanı (`react-native-webview` kurulu), paragraf yorumları, bölüm sonu, yazar tarafı, alıntı kartı (`react-native-view-shot` ve `react-native-share` kurulu), seri, etkinlik, onboarding adımı, davet, bildirim türleri, ayarlar.

### 5. Final native build öncesi bekleyen native değişiklikler

Native gerektiren ama ertelenen her iş buraya yazılır (karar 7 Ara 2026, Samet). Hepsi tek seferde, v4 mağaza
binary'sinden önceki son native build'e girer; o build'den önce liste boşaltılır. Ertelenen iş o zamana kadar OTA ile
gelen bir yedekle çalışır; yedek her maddede yazılı.

| # | Değişiklik | Neden | Şimdilik (yedek) | Kaynak |
|---|---|---|---|---|
| 1 | `modules/bluma-music-kit`: `resume()` (`ApplicationMusicPlayer.shared.play()`, kuyruğu değiştirmeden) | Duraklatılan Apple Music şarkısını kaldığı yerden sürdürmek | MusicBar'da ▶, `play(id)` ile şarkıyı **baştan** başlatır | Faz 3 PR 3.7 |
| 2 | **SDK 57 / RN 0.86.2+ (Hermes V1 bellek gerilemesi)** kararı | expo-doctor uyarısı: SDK 56'daki Hermes sürümünde bilinen bellek sorunu; çözüm sürüm yükseltmesi | SDK 56 ile sürüyor; cihaz testlerinde bellek sorunu görülmedi | Faz 3 PR 3.2 raporu |
| 3 | **Alternatif uygulama ikonu sistemi (kış ikonları)** — **Kodlandı, build bekliyor:** kod `v4/app-icon` dalında (taslak PR #26), v4/native'e native build zamanı birleşir. `modules/bluma-app-icon`, `plugins/withAppIcons.js`, `assets/app-icons/` (liste: `icons.json`; kis-gecesi, karli-cicek, kislik-bluma), `features/appIcon` (seçici, Ayarlar → Görünüm satırı, Ana Sayfa şeridi, sezon sonu dönüşü, analitik), `fingerprint.config.js`. Sezon "kış": varsayılan 15 Aralık – 28 Şubat, `config/seasonalIcon` ile değişir (`season: "kis-2026"`). Misafire şerit gösterilmez. Dal native girdileri değiştirdiği için preview runtime'ını (705b15b) kaydırır: **v4/native'e yalnız native build zamanı birleşir**, o zamana kadar OTA'lar 705b15b'de kalır. Android yapısı kesilemez (aşağıda). Build numarası ≥32 (iOS) / ≥25 (Android). | 3.0.2 iptal edildi (9 Ara); ikonlar ilk kez v4 binary'siyle kullanıcıya gider. Sezon ikonları uzaktan yönetilir. | Build'e kadar ikon arayüzü görünmez (modül yok → `supportsAlternateIcons()` false). | `docs/3.0.2-PLANI.md` (`release/3.0.2`), `v4/app-icon` |

**Önerilen sıradaki native (preview) build: Faz 3 sonu, 3.11 birleşince (hedef 28-29 Aralık).** Gerekçe:
3.11 seçim menüsü A1 yoluna düşerse zaten native ister; satır 1 ve 3 aynı build'e biner; Faz 4 (yazar tarafı,
çoğu JS) yeni runtime'da başlar, faz ortasında runtime bölünmez. Kış sezonu sürerken (28 Şubat'a kadar) test
grubu ikonları cihazda dener. Satır 2 (SDK 57) bu build'den önce karara bağlanmalı: "evet"se yükseltme aynı build'e
girer, "hayır"sa final build'e kalır. Build'den hemen önce: `v4/app-icon` → `v4/native` birleşmesi, preview
runtime koruması (`scripts/ota`) yeni fingerprint'e güncellenir.

#### Kesilemez: Android ikon yapısı (karar 9 Ara 2026, Samet)

Alternatif ikon sistemi v4'e bir kez girdikten sonra Android başlatıcı yapısı **hiçbir sürümde geri alınamaz ve
yeniden adlandırılamaz**:

- Gerçek aktivite sınıfı `MainActivityImpl` (dosya `MainActivity.kt`; `withAppIcons` yeniden adlandırır).
- Varsayılan başlatıcı bileşeni `.MainActivity` adında, `MainActivityImpl`'e bağlı bir `activity-alias`
  (LAUNCHER filtresi, varsayılan açık).
- Sezon ikonları `.AppIcon_<id>` (`-` → `_`) alias'ları; varsayılan kapalı. Bir ikon kaldırılacaksa alias kalır,
  yalnız ikon listesinden düşer.

Neden: alternatif ikondaki kullanıcıda `.MainActivity` bileşeni **kapalı** kaydedilir. Sonraki bir sürüm
`.MainActivity`'yi yeniden gerçek aktivite yaparsa ya da bir alias'ı silerse sistem o bileşeni kapalı tutar veya
kaldırır; uygulama başlatıcıdan kaybolur. Ana ekran kısayolları bileşen adına bağlıdır; ad değişirse kısayollar da
kaybolur. 3.0.2 için emülatörde doğrulandı (`docs/3.0.2-PLANI.md` §6.2, `release/3.0.2`): güncellemede ve ikon
değişiminde dock öğesi aynı kalıyor. iOS tarafında `AppIcon-<id>` adları da sabit kalmalı.

#### Kurallar: `config/*` okuması v4 kurallarında olmalı

Canlı kurallar 6 Aralık'ta `wrapped-2026`'dan deploy edildi ve `match /config/{configId}` (herkese okuma, yazma
yok) içeriyor. `v4/native`'in `firestore.rules`'unda bu blok **yoktu**; v4 dallarından (ör. 3.9/3.10) kural deploy'u
yapılırsa 3.0.1'deki Wrapped penceresi/`testers` ve ikon sezonu uzaktan yönetilemez. Blok 3.9 dalında (PR #24)
var ve 3.10 onun üstünde; v4'ten kural deploy'u yalnız #24 `v4/native`'e girdikten sonra yapılmalı.

## Teknik riskler (önce spike)

İlk hafta her biri en fazla yarım gün, sonucu `docs/V4-SPIKE-NOTLARI.md`'ye:

1. **Metin seçimi menüsü.** iOS ve Android'de seçilen cümleye "Alıntı kartı oluştur / Akış'ta paylaş / Paragrafa yorum yaz" eklenebiliyor mu? Olmuyorsa yedek tasarım: paragrafa uzun basınca açılan alt sayfada cümle seçimi. Yedeğe geçilirse Samet'e haber ver; tasarım değişir.
2. **Paragraf kimliği.** Yazar bölümü düzenleyince paragraf sırası kayar. Paragraf yorumu kararlı bir anahtara bağlanmalı: normalize edilmiş paragraf metninin özeti + sıra yedeği. Paragrafı silinen ya da tanınmayacak kadar değişen yorumlar bölüm yorumlarına düşer. Sayaçlar bölümün kalıcı kimliğine (`sourceId`) bağlı bir dokümanda, paragraf anahtarı → sayı haritası, atomik `increment()` ile.
3. **Şarkı arama ve eşleştirme.** Arama için iTunes Search API (ücretsiz, anahtarsız) uygun mu? YouTube karşılığını bulmak YouTube Data API ister ve arama başına kota yer (günlük kota küçük). Eşleştirme sunucuda bir kez yapılır ve şarkı başına önbelleğe alınır; istemci YouTube'da asla arama yapmaz. Kotayı ve hizmet koşullarını doğrula.
4. **MusicKit.** Abonelik durumu, izin akışı ve arka planda çalma bir Expo modülünde çalışıyor mu? Geliştirici jetonu üretimi.
5. **Widget hedefi.** Config plugin EAS build'de ve `expo run:ios`'ta çalışıyor mu? App Group üzerinden veri paylaşımı.
6. **Davet ilişkilendirmesi.** iOS'ta uygulama yüklü değilken bağlantıdan gelen kişiyi ek bir SDK olmadan güvenilir şekilde eşleştirmek zor. Önerilen yol: uygulama yüklüyse universal link ile `/d/<kullanıcı-adı>` doğrudan açılır; yüklü değilse onboarding'de "Seni davet eden var mı?" alanı, kullanıcı adıyla. Pano okuma (clipboard) kullanma; iOS her seferinde izin sorar.

## Fazlar

Tarihler hedeftir. Wrapped (20 Aralık) bu planın dışında ama aynı haftalarda zaman yer.

### Faz 0: Bekleyen küçük işler (hemen, OTA)
- Ayarlar'a Gizlilik satırı (`/profile/privacy` bugün yalnızca derin bağlantıyla açılıyor). 11 dilde metin. "Panoma kimler yazabilir" satırının adı tasarımdaki gibi "Profilime kimler gönderi bırakabilir".
- `.argent/flows/store-00-login.yaml`: `keyboard` adımları `paste`'e (Türkçe donanım klavyesi `@` ve `.`'yı bozuyor).
- Okura yeni bölüm bildirimi (kod hazır, commit edilmedi; ayrıntı kapsam dokümanında).

### Faz 1: Temeller (2-12 Aralık)
- Altı spike (yukarıda). Sonuçlar: `docs/V4-SPIKE-NOTLARI.md`.
- **Bölüm kimliği düzeltmesi (önce bu).** Spike 2'de bulundu: bölüm dokümanları sıra numarasıyla tutuluyor; ortadan bir bölüm silinince sonrakilerin içeriği kayıyor, beğeni ve yorumlar yanlış bölüme yapışıyor. Bu bugün üretimde olan bir veri hatası. Bölüme bağlanan her şey (beğeni, bölüm yorumları, paragraf yorumları ve sayaçları, Akış'taki bölüm bağları, planlı yayın, prömiyer, anket) bölümün kalıcı kimliğine (`sourceId`) bağlanır. Mevcut veri için göç betiği: önce kuru çalıştırma ve rapor, Samet onaylayınca uygulama. Eski sürümlerin bölüm silme davranışı da göz önünde tutulmalı.
- `server/feed`: Postgres kurulumu, göçler, auth, sync süreci (`users`, `follows`, `blocks`, `conversations`), yedek + geri yükleme denemesi, sağlık ve uyarı.
- Okuyucu paletine `accent`, `accentSoft`, `onAccent` (Aydınlık `#7057D9`, Sepya `#5138B5`, Koyu ve Siyah `#BCAAF6`).
- Uzak bayrak altyapısı.
- v4 native iskeleti: MusicKit modülü, arka plan ses ayarı, widget hedefi (içerikleri sonra). Bir iç test build'i (TestFlight / dahili test).

### Faz 2: Akış (Tur 1, 9-22 Aralık)
- Gezinme: Ara sekmesi gider, Akış gelir (ikon `people`). Arama Ana Sayfa ve Akış başlığından açılan sayfa olur. "+ Gönderi" hapı.
- Akış ekranları, 13 kart türü, oluşturma, detay, Gündem ve etiket, spoiler kalkanı ve Teoriler, güvenlik araçları (taşma menüsü, 3 adımlı şikâyet, engelleme, sessize alma ve listesi).
- Olay kartları: sync süreci hikâye ve bölüm olaylarından üretir.
- Moderasyon: Akış şikâyetleri mevcut moderasyon araçlarına (`features/moderation`) bir kuyruk olarak eklenir. Mağaza incelemesi için şikâyet, engelleme ve içerik filtresi (NSFW zaten var) çalışır olmalı.
- Profil sekmeleri: Hikâyeler · Gönderiler (pano gönderileri ve Soru-Cevap Gönderiler'in içinde).

### Faz 3: Okuyucu (Tur 2, 23-29 Aralık)
- Bölüm şarkısı: şarkı kartı, dinleme yolu seçimi, Apple Music (iOS), YouTube alanı (kompakt 200×200 varsayılan; oynatıcının üstüne hiçbir öğe konmaz, reklam gizlenmez, arka planda durur), Spotify'da aç.
- Ses paneli ve ambiyans (5 ses, VPS'ten; lisansı CC0 ya da kendi üretim olmalı), ruh hali önerisi. Üst çubukta Ses butonu.
- Paragraf yorumları (dokunma alanı 44×44), seçim menüsü (spike sonucuna göre), okuma ayarlarına "Okurken" grubu.
- Bölüm sonu: anket, sonraki bölüm ya da geri sayım, beğen/yorum/paylaş, yazar künyesi ve takip, prömiyer girişi.
- Şu an okuyor.

### Faz 4: Yazar tarafı (Tur 3, 30 Aralık - 5 Ocak)
- Editör ekleri (şarkı, anket, ruh hali), PublishSheet (iOS onay diyaloğunun yerine).
- **Planlı yayın sunucuda:** bölüm planlanınca taslak olarak kalır, yayın zamanı gelince push-worker yayınlar ve bildirimleri gönderir. İstemciye güvenilmez; eski sürümler planlı bölümü asla yayında görmemeli.
- Prömiyer: bekleme, hatırlatma, 1 saatlik sohbet (yalnızca bölümü bitirenlere açılır), "İlk okurlardan" rozeti (ilk 50), yazar özeti.
- Yazara Sor: anonim seçenek (yazara anonim, sistem bilir), gelen kutusu, yanıt Akış'a ve Gönderiler'e düşer. Metin: "kural ihlallerinde ve yasal bir zorunluluk olduğunda".
- Sadık Okur: hikâye başına en çok okuyan 5 kişi, gecelik iş (`stories/{id}/views/{uid}.count` üzerinden), rozet yalnızca o hikâyenin bağlamında.
- Dönüm noktası kartları, lansman kartının yeni aileye geçişi.

### Faz 5: Paylaşım, alışkanlık, büyüme (Tur 4, 6-12 Ocak)
- Alıntı kartı oluşturucu (5 şablon, 9:16 ve 1:1) ve paylaşım kartı ailesi. Instagram bağlantısı panoya kopyalanır (`features/launch/services/shareLaunch.ts` deseni).
- **Tek seri:** gün, günlük okuma hedefi tamamlanınca ya da o gün en az 100 kelime yazılınca sayılır. Görevlerdeki mevcut `streak` alanıyla birleştirilir; iki ayrı sayaç kalmaz. Mevcut kullanıcıların serisi göçte korunur.
- Haftalık etkinlik: etiket, Görevler entegrasyonu, Haftanın Kalemi, "Bunu hikâyeye çevir". `WEEKLY_FEATURED` sabitinden sunucu yapılandırmasına.
- iOS widget'larının içeriği (küçük, orta, büyük, kilit ekranı).
- Onboarding 3/5: "3 yazar takip et". Davet (`bluma-dc10e.web.app/d/<kullanıcı-adı>`, Bahçıvan ve Fidan rozetleri).
- Bildirimlerde 13 yeni tür (push-worker), tek liste. Ayarlarda kategori bazlı bildirim tercihleri, Okuma tercihleri ekranı, Gizlilik'te soru kutusu satırları.

### Faz 6: Bitiriş (13-31 Ocak)
- 11 dil: yeni metinler önce Türkçe yazılır, bu fazda diğer 10 dile çevrilir.
- Firebase olayları (aşağıda), uçtan uca test, maliyet ölçümü (Firestore okuma/yazma ve VPS yükü, bir haftalık beta verisiyle).
- Uçtan uca testte cihazda henüz doğrulanmamış olanlar:
  - **Android seçim menüsü cihazda doğrulanmadı** (Faz 3 PR 3.1; preview build `14892dd6` derlendi, Android cihaz
    yoktu). Tasarım kipi ve A1, tutamaç sürüklerken seçim güncellemesi, paragraf sonu işareti, ambiyans + YouTube
    karışımı. Ayrıntı: `V4-SPIKE-NOTLARI.md` §1.
- Toplulukla beta (TestFlight + Play dahili test).
- Mağaza: v4 binary'si, "Yenilikler" metni, yeni ekran görüntüleri (`design-refs` altyapısı ve goldie).

### Geride kalırsan kesme sırası
Ocak ortasında takvim tutmuyorsa şu sırayla v4.1'e bırak: haftalık etkinlik, Yazara Sor, paragraf yorumları, widget'lar. Widget native olduğu için ya v4 binary'sine girer ya da v4.2 binary'sini bekler; diğer üçü OTA ile gelebilir. Akış, bölüm şarkısı, planlı yayın + prömiyer ve alıntı kartı kesilmez: v4'ün döngüsü bunlar.

## Ölçüm (Faz 2 ile birlikte)

Firebase Analytics olayları, Akış'la aynı PR'larda:
- `feed_view` (sekme), `feed_post_create` (tür), `feed_post_open`, `feed_story_open` (Akış'tan hikâyeye geçiş)
- `spoiler_reveal`, `premiere_join`, `reminder_set`
- `song_play` (yol: apple_music / youtube / spotify), `ambience_play`
- `quote_card_share`, `streak_day`, `invite_sent`, `invite_accepted`

Başarı ölçütleri: W1 retention (Ağustos'ta %7,9), Akış'tan başlayan bölüm okuma oranı, gönderi atan DAU yüzdesi.

## Çalışma kuralları

- Her faz ayrı dal ve küçük PR'lar. Her PR'da `npx tsc --noEmit`, `yarn lint`, `yarn test`, `yarn deadcode`.
- Yeni Firestore alanı ya da koleksiyonu → `firestore.rules` güncellenir, `firebase deploy --only firestore:rules` Samet'e hatırlatılır.
- Sunucu değişikliği → `server/README.md` deseninde kurulum notu ve systemd birimi.
- Bir tasarım kararı kodda uygulanamıyorsa (örneğin seçim menüsü) tasarımı sessizce değiştirme; Samet'e sor.
