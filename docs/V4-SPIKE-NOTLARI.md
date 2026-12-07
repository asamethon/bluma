# Bluma v4: spike notları

2 Aralık 2026. Kaynak plan: `docs/V4-KODLAMA-PLANI.md` → "Teknik riskler".
İşaretler: **[D]** = resmî belge, kütüphane kaynağı ya da canlı denemeyle doğrulandı. **[Ç]** = çıkarım, cihazda doğrulanmalı.

| # | Spike | Sonuç | Tasarım değişikliği? |
|---|---|---|---|
| 1 | Metin seçimi menüsü | Native olarak yapılabilir (hibrit yol, ~3-5 gün). Cihaz denemesi bekliyor. | Hayır (yedek tasarım şimdilik gerekmiyor) |
| 2 | Paragraf kimliği | Prototip çalışıyor: simhash anahtarı + tekrar soneki. | Hayır; sayaç yeri için teknik öneri var |
| 3 | Şarkı arama ve eşleştirme | iTunes araması istemcide. YouTube araması günde 100 çağrıyla sınırlı. song.link artık anahtar istiyor. | "Spotify'da aç" çoğu zaman şarkıya değil arama sayfasına gider |
| 4 | MusicKit | Kendi Expo modülümüz (~2,5-3 gün). Uygulamada JWT gerekmez. Test için gerçek cihaz şart. | Hayır |
| 5 | Widget hedefi | `@bacons/apple-targets` + `ExtensionStorage`. Prebuild/EAS denemesi bekliyor. | Hayır |
| 6 | Davet ilişkilendirmesi | Önerilen yol uygun. AASA'ya `/d/*` eklenmeli. Android App Links bugün doğrulanmıyor. | Hayır |

---

## 1. Metin seçimi menüsü

**Bugünkü durum [D]:** Okuyucu (`features/story/components/reader/ReaderBody.tsx`) her paragrafı ayrı bir `<Text>` olarak çiziyor ve `selectable` kullanmıyor.

**RN 0.85.3 çekirdeği [D]** (`node_modules/react-native` kaynağı):
- **iOS Fabric:** `<Text selectable>` metnin bir kısmını seçtirmiyor. `RCTParagraphComponentView` yalnızca `copy:` eylemine izin veriyor ve her zaman metnin tamamını kopyalıyor.
- **Android:** `setTextIsSelectable` ile metnin bir kısmı seçilebiliyor.
- **Özel menü:** İki platformda da Text için özel menü maddesi ekleyen ya da `onSelectionChange` veren bir prop yok.
- **`TextInput editable={false}`:** Android'de görünüm devre dışı kaldığı için seçim yapılamıyor. Bu yol elendi.

**Kütüphaneler [D]:**
- **`react-native-uitextview` (Bluesky):** v2.7.1, yalnızca yeni mimari, bakımı sürüyor (son push 24 Kas 2026).
  - Yalnızca iOS.
  - Metnin bir kısmı seçilebiliyor ve `onSelectionChange` olayı geliyor.
  - İç içe stiller destekleniyor.
  - Kendi ShadowNode'u var, yani Yoga ölçümü çözülmüş.
  - Özel menü maddesi **yok**.
- **`@rob117/react-native-selectable-text` ve fork'ları:** Özel menü maddesi var. Ancak iOS tarafı kullanımdan kalkmış `UIMenuController` kullanıyor ve RN görünümlerinden metni kazıyor. Üretime uygun değil.

**Önerilen yol (A, hibrit, ~3-5 gün) [Ç]:**
- **iOS:** `react-native-uitextview` patch ya da fork ile kullanılır. iOS 16+ API'si `textView(_:editMenuForTextIn:suggestedActions:)` ile menüye üç `UIAction` eklenir: Alıntı kartı oluştur, Akış'ta paylaş, Paragrafa yorum yaz. Olay olarak `{key, start, end}` yayılır. Dağıtım hedefimiz 16.4, uygun.
- **Android:** Yeni bir Expo modülü (`modules/bluma-selection-menu`) paragrafı sarar. İçindeki `ReactTextView` için `customSelectionActionModeCallback` atanır. Text, RN Text olarak kalır; böylece lineHeight ve Türkçe harf kırpılması sorunları geri gelmez.
- **Paragraf bilgisi:** Bileşen düzeyinde zaten biliniyor. Seçim paragraf sınırını aşamaz; bu, "Paragrafa yorum yaz" için iyi bir şey.
- **Ofsetler:** Ofsetler gösterilen metne göre gelir (`_` işaretleri hariç). Ham metne `parseItalic` ile çevrilir. Drop-cap'li ilk paragrafta +1 kaydırma gerekir.
- **Elenen yol (B):** Sıfırdan bir attributed-text modülü 8-12 gün sürer. Expo Modules API özel Yoga ölçümü vermediği için yükseklik JS'e gidip gelmek zorunda kalır; bu da uzun bölümlerde zıplamaya yol açar.

**Kalan risk ve yapılacak iş:** Yarım günlük cihaz denemesi.
- `react-native-uitextview` 0.85.3'te kuruluyor ve okuyucunun kaydırma görünümünde doğru ölçüm yapıyor mu?
- Seçim ile kaydırma çakışıyor mu?
- iOS 17+'da debug derlemede `RCTSurfaceTouchHandler` assert'i görülebilir. Düzeltmesi (RN PR #57696) 0.85.3'te mi, kontrol edilmeli. Release derlemeyi etkilemiyor.

Deneme başarısız olursa yedek tasarım (C) devreye girer: paragrafa uzun basınca açılan alt sayfada cümle seçici. **Bu, tasarımı değiştireceği için o noktada Samet'e sorulacak.**

Native kısım v4 binary'sine girmeli (Faz 1 native iskeleti).

### Faz 3 PR 3.1 uygulaması (7 Ara 2026; iOS cihazda geçti, Android doğrulanmadı)

Yedek artık C değil **A1** (Samet'in kararı, `V4-FAZ3-PLANI.md` §10-1): tasarımdaki katman olmazsa sistem menüsüne maddeler.

- **iOS:** `react-native-uitextview` 2.7.1, `scripts/nativePatches/uitextview.cjs` ile kurulumda yamalanır
  (yamalı dosyalar `scripts/nativePatches/uitextview/`). Eklenenler: `menuActionKeys/Titles` → sistem menüsünün
  başına `UIAction` (`editMenuForTextInRange`), `hideSystemMenu` → boş menü (tasarım kipi), seçimin pencere
  dikdörtgeni `onSelectionChange`'te, son satırın sağ kenarı/üstü/yüksekliği `onTextLayout`'ta, `clearSelectionToken`.
  Paketin kendi taşıdığı bayat codegen çıktısı (`ios/generated`) silinir; uygulama codegen'i yamalı spesifikasyondan üretir.
- **Android:** `modules/bluma-selection-menu`: `<Text selectable>`'ı saran Expo görünümü, içteki TextView'a
  `customSelectionActionModeCallback`. Sistem kipinde maddeler menünün başına, gizli kipte menü boşaltılır ve seçim
  sınırı JS'e gider. Gizli kipte seçim değişimi yalnız aksiyon kipinin geri çağrılarından gelir (tutamaç sürüklerken
  gecikebilir): cihazda bakılacak.
- **Ortak JS:** `SelectableText` (`spans`, `menuActions`, `hideSystemMenu`, `onMenuAction`, `onSelectionChange`,
  `onLastLine`). Native parça yoksa düz RN Text'e düşer.
- **Deneme yeri:** Native testler › Seçim menüsü (iki kip, ters renkli katman, olay günlüğü, paragraf sonu işareti).

**Cihaz sonucu (iOS preview build `eca27669`, runtime `705b15b`, iPhone 11):**
- **Seçim menüsü tasarım kipi çalışıyor → A1'e düşülmedi.** Sistem menüsü gizli, tutamaçlar çalışıyor, ters
  renkli katman seçimi takip ediyor, aksiyonlar olay günlüğüne düşüyor. A1 kipi (sistem menüsüne maddeler) de
  çalışıyor. Seçim varken kaydırmada sorun yok. Paragraf sonu işareti son satırın sonunda; Türkçe harf kırpılması yok.
- **Apple Music:** yeni izin metni, bölge kontrolü (`canPlay`), konum/süre (`progress`) çalışıyor.
- **Ses karışımı:** Apple Music + ambiyans + YouTube WebView birlikte çalıyor. Arka planda Apple Music ve
  ambiyans sürüyor, YouTube duruyor; kilit ekranında oynatıcı yok; dönüşte "Devam et" var. YouTube'da 152/153 hatası yok.
- İlk iOS build (`a5d83316`) yamalı `RNUITextView.mm`'de derlenmedi: `__block` değişkenler C++ lambda'sına
  yakalanamaz. `onTextLayout` olayı lambda'sız kurulacak şekilde düzeltildi (`ce368f1`).
- **Android: cihazda DOĞRULANMADI.** Android preview build (`14892dd6`) derlendi ama Android cihaz yoktu.
  Seçim menüsü (iki kip, gizli kipte tutamaç sürüklerken seçim güncellemesi), paragraf sonu işareti ve
  ambiyans + YouTube karışımı Android'de denenmedi. Faz 6 uçtan uca test listesinde.

## 2. Paragraf kimliği

**Prototip:** scratchpad'de saf TS olarak yazıldı. Faz 3'te `features/story/utils/paragraphKey.ts` olarak testleriyle eklenecek.

**Algoritma:**
- **Normalize:** NFC, `_` ve `*` işaretleri silinir, `toLocaleLowerCase('tr')`, noktalama boşluğa çevrilir, boşluklar sıkıştırılır.
- **Anahtar:** Kelime 1-gram ve 2-gram'larından simhash64, 16 hex karakter. Aynı metin bölümde tekrar ediyorsa `~2`, `~3` soneki eklenir (ör. iki ayrı "Evet." satırı).
- **Yorum alamayanlar:** Medya paragrafları ve normalize sonrası boş kalanlar (`***`) anahtar almaz.
- **Eşleştirme:**
  1. Önce birebir anahtar eşleşmesi.
  2. Sonra eşleşmemiş paragraflar arasında Hamming mesafesi ≤ 14 olan en yakın aday. Eşitlikte eski sıraya en yakın olan seçilir.
  3. Eşleşme yoksa yorum bölüm yorumlarına düşer.
- **Avantaj:** Anahtar benzerliği kendisi taşıdığı için hem yorum dokümanları hem sayaç haritası ek alan olmadan bulanık eşleşebilir. Yorum dokümanına `paragraphKey` ve `paragraphOrder` (sıra yedeği) yazılır.

**Ölçüm** (12 özgün Türkçe paragraf, sentetik düzenlemeler):

| Durum | Mesafe |
|---|---|
| Farklı paragraflar | en az 24, medyan 32 |
| Noktalama ya da italik değişikliği | 0 |
| Yazım düzeltmesi | 6-13 |
| Kelime ekleme | 2-11 |
| Cümle ekleme | 5-16 |
| Cümle silme | 0-31 (çoğu eşik üstü, bölüme düşer) |
| Baştan yazma | 19-36 (doğru şekilde bölüme düşer) |

**Senaryo testi:** Başa paragraf eklendi, bir paragraf düzeltildi, biri silindi, iki kısa satırın yeri değişti. Sonuç: 11/11 doğru eşleşme; silinen paragrafın yorumları bölüme düştü.

**Sınırlar:** 4 kelimeden kısa satırlar ("Evet.") yalnızca birebir eşleşir. Eşik değeri gerçek bölüm verisiyle bir kez daha ölçülmeli.

**Sayaçlar ve teknik öneri [D, mevcut kod]:**
- Bölüm dokümanları sıra numarasıyla tutuluyor (`stories/{id}/chapters/0,1,2…`, `chapterWrites.ts`).
- Ortadan bir bölüm silinince sonraki bölümlerin içeriği bir alttaki dokümana kayıyor. `merge: true` olduğu için `likesCount` ve `likes` alt koleksiyonu yerinde kalıyor.
- Yani **bugün de bölüm beğenileri ve bölüm bağlı yorumlar silme sonrası yanlış bölüme yapışıyor** (mevcut hata).
- Plandaki "bölüm dokümanında paragraf anahtarı → sayı haritası" aynı kaymaya uğrar.
- **Öneri:** Paragraf yorumlarını ve sayaçları bölümün kalıcı kimliğine (`sourceId`, zaten yazılıyor) bağlamak. Seçenekler:
  - Sayaç dokümanını `stories/{id}/paragraphCounts/{sourceId}` yapmak.
  - Ya da yayın transaction'ında sayaç haritasını `sourceId` ile taşımak.
- Mevcut kayma hatası ayrı bir düzeltme olarak ele alınmalı.

**Uygulandı (2 Ara, Faz 1):**
- **Kuru çalıştırma (canlı veri):** 348 hikâye, 94'ünde bölüm var. Kesin kaymış 1 hikâye, 2 beğeni ve 0 yorum; şüpheli 1 hikâye ama kaydı yok; sahipsiz kayıt yok; sourceId'siz bölüm 237.
- **Kod (`features/story/utils/chapterIdentity.ts`):**
  - Hikâye dokümanında `chapterIds` ve `chapterHashes` tutuluyor. Okuyucu kimliği bölüm metninin özetinden çözüyor. Mağazadaki eski sürüm ortadan bölüm silerse kayan içerik özetinden tanınıyor; tanınamazsa bugünkü sıra numaralı yola düşülüyor.
  - Beğeniler `chapterStats/{chapterId}` altında. Yorumlarda ve okuma ilerlemesinde `chapterId` tutuluyor.
- **Göç:** `server/push-worker/assign-chapter-ids.js` (yalnızca ekler).
- **Eski beğeniler:** push-worker'daki sürekli dinleyici (`chapterLikeMirror.js`) eski sürümün beğenilerini yeni yola yansıtıyor. OTA'dan önce çalışıyor olmalı.
- **Sayaçlar:** Paragraf yorumu sayaçları da `chapterStats/{chapterId}` dokümanında olacak.

## 3. Şarkı arama ve eşleştirme

**iTunes Search API [D]:**
- Anahtar istemiyor, ücretsiz.
- Sınır yaklaşık 20 çağrı/dk ve **IP başına**. Bu yüzden arama **istemcide** yapılmalı; sunucudan geçerse tüm kullanıcılar tek IP'nin sınırını paylaşır.
- `country` parametresi cihazın bölgesinden verilir.
- Canlı yanıtta `trackId`, Apple Music bağlantısındaki `?i=` değeriyle aynı. [Ç] MusicKit katalog kimliği olarak doğrudan kullanılabilir; cihazda bir kez denenmeli.
- **Kısıt:** Kapak ve 30 sn ön dinleme "mağaza içeriğini tanıtmak için" kullanılabilir, ve "provided courtesy of iTunes" ibaresi gerekli.
  - Kapak, "Apple Music'te dinle" bağlantısı ve rozetle birlikte gösterilir.
  - **Ön dinlemeyi oynatıcı olarak kullanmıyoruz.**

**YouTube Data API v3 [D]:**
- **Kota:** Haziran 2026'dan beri `search.list` ayrı bir kotada ve **günde 100 çağrı**. `videos.list` 1 birim (ortak 10.000 birimden).
- **Saklama:** API verisi en fazla 30 gün tutulabilir, sonra yenilenmeli.
  - Plan: eşleşen `videoId` saklanır, ≤30 günde bir `videos.list` ile toplu yenilenir (tek çağrıda 50 kimlik). Bu kota açısından neredeyse bedava ve silinen videoları da yakalar.
- **Oynatıcı kuralları:**
  - Gömülü oynatıcı en az 200×200 olmalı; kompakt 200×200 tasarımı kurala uyuyor.
  - Üstüne katman konamaz.
  - Reklam gizlenemez.
  - Arka planda çalma yasak.
  - Otomatik oynatma ancak oynatıcının yarısından fazlası görünürken başlayabilir.
  - Bunlar tasarım notlarıyla örtüşüyor.
- **Otomatik eşleştirme:** Yasaklayan bir madde bulunamadı [Ç].

**song.link / Odesli [D, canlı denendi]:**
- Anahtarsız erişim kapatılmış; istek `401 PUBLIC_API_ACCESS_DEPRECATED` dönüyor.
- Anahtar alınırsa tek çağrıda Apple Music bağlantısından YouTube ve Spotify bağlantıları gelir. Bu durumda en iyi birincil eşleştirici olur. Anahtar developers@song.link adresinden istenir; anahtarlı kullanımın şartları ve sınırı doğrulanamadı.

**Spotify [D]:**
- Şubat 2026'dan beri geliştirme modu en fazla 5 kullanıcıyla sınırlı. Genişletilmiş erişim büyük uygulamalara ayrılmış. 850 kullanıcıyla Web API'ye üretimde erişilemez.

**Karar önerisi:**
- **Arama:** İstemcide iTunes.
- **YouTube eşleştirme (sunucu):** song.link anahtarı gelirse birincil eşleştirici odur. Gelmezse `search.list` kuyruğu kullanılır, günde ≤90 yeni şarkı.
- **Yenileme:** Her durumda 30 günlük `videos.list` yenilemesi.
- **Spotify:** song.link bir Spotify bağlantısı verdiyse o kullanılır. Vermediyse `https://open.spotify.com/search/<sanatçı şarkı>` açılır.

> **Samet'e not (küçük tasarım etkisi):** song.link anahtarı yoksa "Spotify'da aç" şarkının kendisini değil, Spotify'da arama sonucunu açar. Anahtarı istemek senin hesabınla yapılmalı.

## 4. MusicKit

**Doğrulananlar [D]:**
- **API:** Swift MusicKit kullanılıyor.
  1. `MusicAuthorization.request()`
  2. `MusicSubscription.current` (`canPlayCatalogContent`)
  3. `MusicCatalogResourceRequest<Song>` ile şarkı
  4. `ApplicationMusicPlayer`
- **Token:** App ID'de MusicKit App Service açılınca developer token **otomatik üretiliyor**. Uygulamaya JWT gerekmez.
- **Sunucu JWT'si:** Yalnızca VPS'ten Apple Music REST çağrısı yapılacaksa gerekir. ES256, `.p8` anahtarı, `kid`, `iss` = Team ID, en fazla ~6 ay geçerlilik. Plandaki "Apple anahtarı VPS'te" ilkesi bu durumda geçerli.
- **Kurulum:**
  - App ID → MusicKit kutusu işaretlenir.
  - `NSAppleMusicUsageDescription` eklenir; `app.json` infoPlist'te 11 dil için.
  - [Ç] Ayrı bir entitlement ya da config plugin gerekmiyor gibi görünüyor.
- **Simülatör:** Çalma simülatörde güvenilir değil. **Test için Apple Music'e girişli fiziksel cihaz gerekiyor.**
- **Arka planda çalma:** `ApplicationMusicPlayer` arka plan için `UIBackgroundModes: audio` ister. expo-audio eklentisinin `enableBackgroundPlayback` seçeneği varsayılan olarak true ve bu anahtarı ekliyor. Prebuild çıktısında kontrol edilmeli.
- **Abone olmayanlar:** Katalogdan çalamaz. Abonelik teklifi `.musicSubscriptionOffer` ile uygulama içinde gösterilebilir (SwiftUI, köprü gerekir).

**Risk [Ç]:** `ApplicationMusicPlayer` ile ambiyans seslerimizin aynı anda çalması belirsiz; forumlarda karışmadığına dair raporlar var.
- Öneri: şarkı çalarken ambiyansı kısmak ya da durdurmak.
- Erken bir cihaz denemesi şart.
- **Karar (Samet, 2 Ara):** İki ses birlikte çalamazsa Apple Music çalarken ambiyans pasif olur ve Ses panelinde tek satırla açıklanır. Tekrar sorulmayacak.

**Kütüphane:** Hazır kütüphaneler zayıf (`@lomray/react-native-apple-music`: yeni mimari desteği doğrulanmamış). `bluma-context-menu` deseninde kendi modülümüzü yazıyoruz.
- Yüzey: `authorize`, `subscriptionStatus`, `play(id)`, `pause`, `stop`, durum olayı.
- Tahmin ~2,5-3 gün.

## 5. Widget hedefi

**Proje durumu [D]:**
- `ios/` gitignore'da; proje CNG kullanıyor. Bu yüzden hedef ve entitlement mutlaka config plugin ile eklenmeli.
- `app.config.js` yerel build'de bundle id'yi `com.asamethon.bluma.local` yapıyor. Widget bundle id'si ve App Group bu varyant için de türetilmeli.

**Seçenekler [D]:**
- **`@bacons/apple-targets` 5.0.0** (Temmuz 2026):
  - Widget SwiftUI ile native yazılır.
  - `ExtensionStorage` ile JS'ten App Group'a yazılır ve widget yenilenir. Ek modül gerekmez.
  - EAS kimlik bilgisi yardımcısı var.
  - SDK 56 ile açıkça test edildiği yazmıyor.
- **Resmî `expo-widgets` (~56.0.27):**
  - Widget'lar JSX ile yazılıyor.
  - Ancak widget hedefine React Native ve Hermes bağlanıyor. Widget'ın ~30 MB bellek sınırı ve `useFrameworks: static` + RN Firebase birleşimi açısından riskli [Ç].

**Öneri:** `@bacons/apple-targets`.
- App Group: `group.com.asamethon.bluma`; `.local` varyantı için ayrı bir grup.
- Widget hedefinin `deploymentTarget` değeri 17.0.

**Fingerprint:** Hedef eklemek native fingerprint'i değiştirir; yeni binary gerekir, OTA ile gelemez. Plandaki "native önce" stratejisiyle uyumlu.

**Cihaz/build denemesi (sırayla):**
1. Bir dalda paketi kur, `create-target widget` çalıştır.
2. `LANG=en_US.UTF-8 npx expo prebuild -p ios --clean`, ardından `expo run:ios`.
3. Widget hedefine Firebase ve Hermes pod'larının bağlanmadığını kontrol et.
4. `ExtensionStorage` ile streak verisini yaz; simülatörde dört aile için doğrula.
5. `eas build --profile preview` ile EAS'ın ikinci bundle id için profil ve App Group capability'si oluşturduğunu doğrula.

**Riskler:**
- App Group'un Apple Developer'da iki bundle id'ye de atanması gerekiyor.
- Mevcut pod eklentileri (`withIosPodDeploymentTarget` vb.) yeni hedefe de uygulanıyor mu, kontrol edilmeli.

## 6. Davet ilişkilendirmesi

Plandaki yol uygun: Uygulama yüklüyse universal link `/d/<kullanıcı-adı>` sayfasını doğrudan açar. Yüklü değilse onboarding'de "Seni davet eden var mı?" alanı gösterilir. Pano okunmaz. Kodda bulunanlar [D]:

- **AASA:** `public/.well-known/apple-app-site-association` yalnızca `/user/*` ve `/story/*` yollarını içeriyor.
  - `/d/*` eklenmeli ve `firebase.json` rewrite'ına `/d/**` → `link.html` girmeli.
  - Bu bir hosting dağıtımı, binary gerektirmez. `associatedDomains` zaten `applinks:bluma-dc10e.web.app`.
  - Uygulama tarafındaki `app/d/[username].tsx` rotası JS olduğu için OTA ile gelebilir.
- **Android:** `public/.well-known/assetlinks.json` içinde parmak izi hâlâ `REPLACE_WITH_SHA256_FINGERPRINT`.
  - Yani `autoVerify` başarısız oluyor ve **Android'de App Links bugün de doğrulanmıyor**; `/user` ve `/story` bağlantıları tarayıcıda ya da seçim diyaloğunda açılıyor.
  - Play Console → App signing'deki SHA-256 parmak izi eklenmeli (Samet).
  - `/d` için `intentFilters`'a yeni bir `pathPrefix` eklemek native değişiklik sayılır; **v4 binary'sine girmeli**.
- **Kullanıcı adı → kullanıcı:** `features/auth/services/userByUsername.ts` zaten var (`where('username','==',…)`).
  - Gizli hesaplar ve "Aramada Göster" kapalı olanlar için davet eşleşmesi yine de çalışmalı; kurallarda kontrol edilecek.
- **Rozetler:** Bahçıvan ve Fidan rozetlerinin istismara karşı sayılması sunucuda yapılmalı (push-worker, davet edilen hesap e-postasını doğrulayınca). Ayrıntı Faz 5'te.
