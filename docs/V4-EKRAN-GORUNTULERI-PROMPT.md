# Görev: v4 tasarımı için güncel ekran görüntüleri

v4'ün yeni özelliklerinin UI/UX tasarımını Claude Design'a yaptıracağız. Tasarımcının bugünkü uygulamaya birebir uyum sağlaması için güncel ekran görüntüleri gerekiyor. Senden bu ekranları iOS simülatöründe, açık ve koyu temada çekmeni istiyorum.

Bu bir çekim işi. Uygulamanın davranışını ya da kodunu değiştirmek bu görevin parçası değil.

## Kurallar

- **Uygulama koduna dokunma, commit atma.** Tek çıktı `design-refs/` klasörü. Klasörü `.gitignore`'a ekle.
- **Üretim verisine yazma.** Beğenme, takip etme, yorum yazma, yayınlama, gönderi bırakma, mesaj gönderme yok. Yeni taslak ya da yeni hesap açma. Yayınlama alt sayfasını yalnızca aç, çek, vazgeç. Uygulama içi tema ve okuyucu paleti yerel ayar; bunları değiştirmek serbest, iş bitince eski hâline getir.
- **Demo hesabını kullan.** Bilgiler `.argent/secrets.env` içinde. İçeriğini ekrana, loga ya da bir dosyaya yazdırma.
- **Gizlilik.** Mesajlar ekranı kapsam dışı. E-posta adresi görünen bir kare varsa e-posta görünmeyecek şekilde kaydırıp çek. Başka kullanıcıların herkese açık profil ve gönderilerinin görünmesi sorun değil; bu görüntüler yalnızca Claude Design'da kullanılacak.
- **Hazır altyapıyı kullan:** `docs/GOLDIE-CALISTIRMA.md`, `scripts/goldie-build.sh`, `.argent/flows/` (`store-00-login.yaml` cihazı demo hesabına sokar; diğer akışlar gezinme örneği). Uygulama rotaları `app/` altında (expo-router), deep link scheme'i `bluma`.

## Ortam

- **Build:** release build kullan (`scripts/goldie-build.sh`, `.app` dosyası `goldie/build/bluma.app`). Debug build karelere LogBox bandı basıyor. Release build mümkün değilse debug build kullan ama hiçbir karede LogBox, hata kutusu ya da Metro uyarısı olmasın.
- **Cihaz:** iPhone 6.9" simülatör (goldie config'indeki `iphone-6.9` ile aynı model). Simülatör dili ve bölgesi Türkçe.
- **Durum çubuğu:** `xcrun simctl status_bar booted override --time 9:41 --dataNetwork wifi --wifiBars 3 --cellularBars 4 --batteryState charged --batteryLevel 100`
- **Tema:** `xcrun simctl ui booted appearance light` / `dark`. Uygulama sistem temasını izlemiyorsa uygulamanın kendi tema ayarını kullan.
- **Çekim:** `xcrun simctl io booted screenshot <dosya>`. Her çekimden önce iskeletlerin bittiğinden, kapakların ve avatarların yüklendiğinden, geçiş animasyonlarının durduğundan emin ol. Boş kapak, yarım animasyon ya da klavye açık kare olmasın (editör hariç).
- **Gezinme:** argent akışları, `xcrun simctl openurl booted bluma://...` deep linkleri ya da ikisi birden. Hangisi güvenilirse.

## Çekilecek ekranlar

Aksi yazmadıkça her ekran **açık ve koyu** temada çekilir. Hikâye gereken yerlerde kapaklı, çok bölümlü, popüler bir hikâye seç; mümkünse hep aynı hikâyeyi kullan.

| No | Dosya adı | Ekran | Nasıl / not | v4 prompt bölümü |
|---|---|---|---|---|
| 01 | ana-sayfa-ust | Ana Sayfa, en üst | `(tabs)/index` | 5, 6.1 |
| 02 | ana-sayfa-raflar | Ana Sayfa, aşağı kaydırılmış | Raflar ve kart çeşitleri görünsün | 6.1 |
| 03 | arama-bos | Ara, arama yapılmadan önce | `(tabs)/search` (Gündem buraya gelecek) | 6.1.6 |
| 04 | arama-sonuc | Ara, bir sonuç listesi | Tür ya da metin araması | 6.1.6 |
| 05 | hikaye-ust | Hikâye sayfası, üst | `story/[id]` | 6.3.5 |
| 06 | hikaye-bolumler | Hikâye sayfası, kaydırılmış | Bölüm listesi, yazar, takip | 6.3.5 |
| 07 | okuyucu-acik | Okuyucu, bölüm ortası, çubuklar görünür | Okuyucu paleti: açık. Uygulama teması açık | 6.2 |
| 08 | okuyucu-sepya | Okuyucu, aynı yer | Okuyucu paleti: sepya. Yalnızca bir kez | 6.2 |
| 09 | okuyucu-koyu | Okuyucu, aynı yer | Okuyucu paleti: koyu. Yalnızca bir kez | 6.2 |
| 10 | okuyucu-oled | Okuyucu, aynı yer | Okuyucu paleti: OLED siyah (varsa). Yalnızca bir kez | 6.2 |
| 11 | okuyucu-cubuksuz | Okuyucu, çubuklar gizli | Aşağı kaydırınca. Açık palette bir kez | 6.2 |
| 12 | okuyucu-ayarlar | Okuyucu ayar alt sayfası | Punto, palet, yazı tipi | 6.2, 6.4.8 |
| 13 | okuyucu-icindekiler | İçindekiler sayfası | Üst çubuktaki künyeden | 6.2 |
| 14 | bolum-sonu | Devam eden hikâyede bölüm sonu | Sonraki bölüm kartı, beğen/yorum, yazar künyesi | 6.2.5 |
| 15 | bolum-sonu-bitti | Tamamlanmış hikâyenin son bölüm sonu | Varsa | 6.2.5 |
| 16 | yorumlar | Bölüm ya da hikâye yorumları | `story/[id]/comments` | 6.1.5, 6.2.3 |
| 17 | yazi-studyosu | Yaz sekmesi | `(tabs)/write` | 6.3 |
| 18 | editor | Bölüm editörü | Demo hesabının MEVCUT bir taslağı. Yeni taslak açma. Klavye açık ve kapalı iki kare | 6.3.1 |
| 19 | yayinla-sheet | Yayınlama alt sayfası | Aç, çek, vazgeç. Yayınlama | 6.3.2 |
| 20 | paylasim-karti | Mevcut paylaşım kartı ekranı | `story/[id]/launch` | 6.4.1 |
| 21 | kitaplik | Kitaplık | `(tabs)/library` | 6.4.2 |
| 22 | profil-ust | Kendi profilin, üst | `(tabs)/profile`, rozetler ve XP görünsün | 6.3.4, 6.4.2 |
| 23 | profil-pano | Kendi profilin, Gönderiler (pano) sekmesi | Gönderi varsa | 6.1.2 |
| 24 | profil-baskasi | Başka bir yazarın profili | `user/[id]`, hikâyesi ve takipçisi olan bir yazar | 6.3.4 |
| 25 | bildirimler | Bildirimler | `notifications` | 6.4.7 |
| 26 | gorevler | Görevler | `profile/challenges` | 6.4.2, 6.4.3 |
| 27 | ayarlar | Ayarlar ana ekranı | `profile/settings` | 6.4.8 |
| 28 | ayarlar-bildirim | Bildirim ayarları | `profile/notification-settings` | 6.4.8 |
| 29 | ayarlar-gizlilik | Gizlilik ayarları | `profile/privacy` | 6.4.8 |
| 30 | kutlama | Kutlama / dönüm noktası ekranı | `celebration` ya da `milestone`; yalnızca veri yazmadan açılabiliyorsa | 6.3.7 |
| 31 | misafir-ana-sayfa | Çıkış yapılmış Ana Sayfa | EN SONA bırak | 6 (misafir durumu) |
| 32 | misafir-kapi | Misafirken bir etkileşimde açılan giriş kapısı | Örneğin beğen'e dokununca | 6 (misafir durumu) |
| 33 | walkthrough | Tanıtım ekranı | `(auth)/walkthrough` | 6.4.5 |
| 34 | giris | Giriş ekranı | `(auth)/signin` | 6.4.5 |
| 35 | onboarding-turler | Onboarding'in tür seçimi adımı | `(auth)/onboarding`. Hesap açmadan ulaşılamıyorsa ATLA ve INDEX'e not düş | 6.4.5 |

31-35'i en sona bırak. Bitince `store-00-login` akışıyla cihazı tekrar demo hesabına sok, uygulama temasını ve okuyucu paletini başladığın hâle getir, durum çubuğu override'ını kaldır (`xcrun simctl status_bar booted clear`).

## Teslim

1. Görüntüler: `design-refs/ios/<No>-<dosya-adı>-<light|dark>.png` (tek temalı karelerde tema eki yok, örneğin `08-okuyucu-sepya.png`).
2. `design-refs/INDEX.md`: her dosya için ekran adı, nasıl ulaşıldı, hangi hikâye kullanıldı ve v4 prompt bölümü. Çekilemeyenleri ve nedenini ayrı bir başlıkta listele.
3. `design-refs/design-refs.zip`: bütün PNG'ler ve INDEX.md, Claude Design'a tek seferde yüklemek için.
4. Bana kısa rapor: kaç kare çekildi, hangi build kullanıldı, eksik olanlar ve nedeni. Kodda bir şey değiştirmen gerektiğini düşünürsen yapma, rapora yaz.
