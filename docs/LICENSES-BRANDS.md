# Marka simgeleri — kaynaklar ve kullanım kuralları

Bölüm şarkısının dinleme yolu seçeneklerinde (`ListeningPathOption`, Apple Music bağlama sayfası) kullanılan resmî marka simgeleri. Hepsi markanın kendi indirme sayfasından alındı (17 Ara 2026). Bu simgeler markalarının sahiplerine aittir; Bluma yalnız "şarkıyı orada dinle" bağlantısını göstermek için kullanır, ortaklık ya da onay ima etmez.

Dosyalar: `assets/images/brands/` · Eşleme: `features/story/components/reader/song/brandBadges.ts` · Çizim: `BrandBadge.tsx`

## Bizim dosyalara uyguladığımız işlem

Yalnız şu yapıldı, başka bir şey değil:

1. Resmî dosya (Apple Music: SVG; Spotify ve YouTube: PNG) büyük boyda çizildi, saydam kenarı kırpıldı.
2. Simge oranı **bozulmadan** (contain) 512×512 saydam bir tuvalin ortasına, kenarın %60'ı kadar yerleştirildi. Kalan %20'lik kenar her yanda koruma boşluğudur.
3. Renk, şekil, gölge, köşe değiştirilmedi; filtre ya da yeniden renklendirme yok.

Uygulamada simge düz **beyaz** zeminde durur (okuyucu teması koyuysa düz **siyah**). Sepya ya da vurgu rengi zemin kullanılmaz: Spotify yeşili yalnız siyah/beyaz zeminde, YouTube simgesi tek renk düz zeminde kullanılabilir.

Yeniden üretmek için: kaynak dosyayı indir, `assets/images/brands/*.png` ile aynı işlemi (kırp → oran koruyarak 512 tuvalde %60, ortada) uygula.

## Apple Music — `apple-music.png`

- Dosya: `Apple Music_Icon_2020.zip` › `AppleMusic_Icon_Color/RGB/SVG/Large/Apple_Music_Icon_RGB_lg_073120.svg` (renkli simge, 361×361).
- Kılavuz: https://marketing.services.apple/apple-music-identity-guidelines (bölüm "Apple Music Icon")
- Kılavuzdaki indirme bağlantısı: http://apple.co/am-icon-2020 → https://apple.box.com/s/mkdbvi5dwdyq4yk4x8g60kbg1t2cm96q (Apple'ın kendi Box alanı)
- Doğrudan indirme: https://apple.ent.box.com/index.php?rm=box_download_shared_file&shared_name=mkdbvi5dwdyq4yk4x8g60kbg1t2cm96q&file_id=f_717290965219
- Apple Music Toolbox: https://tools.applemediaservices.com/apple-music
- Yerelleştirilmiş "Listen on Apple Music" rozetleri (kullanmadık): https://apple.box.com/s/hqwi9116wlzatqlp7gas3cty8qwftob2

Kurallar:
- Simge, uygulama içinde müzik içeriğine bağlantı için ve "rozet sığmadığında" kullanılabilir; benzer biçim/boydaki başka servis simgeleriyle yan yana durabilir.
- Yalnız onaylı sürümler: renkli (tercih), beyaz (koyu zemin), siyah (açık zemin). Kendi simgeni yapma; değiştirme, eğme, döndürme, canlandırma, gölge/parıltı ekleme.
- Başka müzik servisleriyle bir dizideyse **Apple Music ilk sırada** (`listeningPaths.ts` buna göre sıralar).
- Ad her zaman tam "Apple Music" yazılır, yalnız "Apple" değil. Üstünlük sıfatı yok; sponsorluk/onay ima edilmez.
- Rozet için koruma boşluğu rozet yüksekliğinin 1/10'u, en küçük 30 px; simge için ayrı alt sınır verilmemiş.

## Spotify — `spotify.png`

- Dosya: `2024-spotify-logo-icon.zip` › `Spotify_Primary_Logo_RGB_Green.png` (939×940; siyah ve beyaz sürümleri de pakette).
- Kılavuz: https://developer.spotify.com/documentation/design ("Using our logo")
- Doğrudan indirme: https://developer.spotify.com/images/guidelines/design/2024-spotify-logo-icon.zip

Kurallar:
- Yalnız simge, tam logoya (simge + yazı) yer olmadığında kullanılabilir. 40 pt rozette tam logo sığmaz.
- Koruma boşluğu: simge yüksekliğinin yarısı. Bizde simge 24 pt (gerekli boşluk 12 pt); tuvalin kendi boşluğu 8 pt + metne `Spacing.md` (12 pt) = 20 pt.
- En küçük boy: dijitalde 21 px (bizde en az 24 pt ≈ 48 px).
- Renk: yeşil yalnız siyah ya da beyaz zeminde; başka açık zeminde siyah, başka koyu zeminde beyaz simge. Yeni renk yok.
- Döndürme, doldurma, germe, yeniden biçimlendirme, cümle içinde harf gibi kullanma, kalabalık/düşük kontrastlı zemine koyma yok.
- Not: Kılavuzdaki "markaları eşleştirme / benzer servislerin içeriğiyle yan yana koyma" maddeleri Spotify API (Developer Terms) entegrasyonları içindir. Bluma Spotify API'sini ya da Spotify üstverisini kullanmaz, yalnız arama bağlantısı açar. Yine de seçim listesinde üç servis yan yana durduğu için bu madde bilinçli bir risk olarak not edildi.

## YouTube — `youtube.png`

- Dosya: `youtube-icon.zip` › `YouTube_Icon/Digital/01 Red/yt_icon_red_digital.png` (1255×1075; "Almost Black" ve "White" sürümleri de pakette).
- Kılavuz: https://brand.youtube/youtube-icon (https://www.youtube.com/howyoutubeworks/resources/brand-resources/ buraya yönlenir)
- API marka kılavuzu: https://developers.google.com/youtube/terms/branding-guidelines
- Doğrudan indirme: https://www.gstatic.com/marketing-cms/78/29/3e68a1414bb28d0b7e47b44c3c91/youtube-icon.zip

Kurallar:
- Yalnız üç sürüm: tam renk (kırmızı, üçgen her zaman beyaz), siyah, beyaz. Kırmızının görünmediği yerde tek renk sürüm.
- Koruma boşluğu: her yanda en az içteki üçgen kadar.
- Kontur, gölge, özel renk, döndürme, eğme, ezme/germe yok. Zemin tek düz renk; simgenin üstü kapanmaz.
- Uygulamadaki YouTube simgesi YouTube içeriğine bağlanmalı (bizde YouTube yolu, gömülü YouTube oynatıcısıyla çalar).
- Sayfanın en baskın öğesi olmaz; YouTube'un onayı ima edilmez.
- En küçük yükseklik genel kılavuzda dijital 100 px; API kılavuzu API kullanan uygulamalar için 12 px'e izin verir. Bluma YouTube IFrame API'sini kullandığı için API kılavuzuna dayanıyoruz (40 pt rozette simge ~17 pt yüksek).
