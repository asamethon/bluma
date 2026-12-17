# Ses lisansları

Uygulamaya gömülü ya da sunucudan çalan her ses dosyası burada kayıtlıdır: kaynak, lisans ve üzerinde yapılan değişiklik.

## assets/sounds/wrapped-2026-bg.m4a

| | |
|---|---|
| Parça | Tender Breeze (loop) |
| Sanatçı | HarumachiMusic |
| Bağlantı | https://pixabay.com/music/modern-classical-tender-breeze-loop-111523/ |
| Lisans | Pixabay Content License (https://pixabay.com/service/license-summary/) |
| İndirme tarihi | 2026-12-06 |
| Nerede | Wrapped 2026 arka plan müziği (`features/wrapped/hooks/useWrappedMusic.ts`) |

Yapılan değişiklikler (kaynak MP3 repoda değil):

1. Döngü: son 1 saniye (dosya sonundaki sönüş), ilk 1 saniyenin üstüne eşit güçlü
   (qsin) 1 saniyelik çapraz geçişle bindirildi; parça 90,04 sn'den 89,05 sn'ye indi.
   Böylece dosyanın sonu, başındaki çapraz geçişin ilk örneğine kesintisiz bağlanır.
2. Ses seviyesi: doğrusal -1,44 dB kazanç; -16,6 LUFS'tan -17,9 LUFS'a (hedef -18).
   Dinamik sıkıştırma yok; tepe -3,5 dBFS.
3. Kodlama: AAC (AudioToolbox), 96 kbps, stereo, 44,1 kHz, .m4a (~1,09 MB).

## Ambiyans sesleri (sunucuda, `/i/sounds/`)

Okuyucunun ses panelindeki beş ambiyans (`AMBIENCE_FILES`,
`features/story/services/ambience/ambienceCatalog.ts`). Dosyalar repoda değil;
VPS görsel servisinden sunulur: `https://blumaimg.d4tecompany.com/i/sounds/<ad>`
(sunucuda `DATA_DIR/sounds/` = `/var/lib/bluma-images/sounds/`).

Kural: yalnız **CC0** (Freesound'da yalnız "Creative Commons 0" filtresiyle) ya da
**Pixabay Content License**. Atıf isteyen (CC BY) ya da ticari kullanımı yasaklayan
(NC) hiçbir şey kullanılmaz. CC0 atıf istemez; bu tablo kaynağı belgelemek için.

| Ses | Dosya | Kaynak | Yazar | Lisans | İndirme |
|---|---|---|---|---|---|
| Yağmur | `rain-v1.m4a` | [Freesound #833924](https://freesound.org/people/bassimat/sounds/833924/) "Rain on the House Roof Window #001" | bassimat | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 18 Ara 2026 |
| Şömine | `fireplace-v1.m4a` | [Freesound #734248](https://freesound.org/people/yfjesse/sounds/734248/) "(binaural) fire crackling" | yfjesse | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 18 Ara 2026 |
| Kafe | `cafe-v1.m4a` | [Freesound #689957](https://freesound.org/people/Matias44/sounds/689957/) "Ambience Coffee" | Matias44 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 18 Ara 2026 |
| Gece | `night-v1.m4a` | [Freesound #425425](https://freesound.org/people/AnthonyRamirez/sounds/425425/) "AMB_Rural_Summer_Night.wav" | AnthonyRamirez | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 18 Ara 2026 |
| Deniz | `sea-v1.m4a` | [Freesound #831572](https://freesound.org/people/ReflektWave/sounds/831572/) "Sea. Surf. Waves" | ReflektWave | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 18 Ara 2026 |

Lisans, her sesin kendi Freesound sayfasından okundu (18 Ara 2026): sayfada yalnız
CC0 bağlantısı var, Attribution / NonCommercial yok. Kaynak olarak Freesound'un
herkese açık HQ önizlemesi (MP3, ~180 kbps) kullanıldı; asıl dosya giriş istiyor.
Önizleme aynı CC0 eserin kopyası.

### İşleme

Betik ve önizlemeler Mac'te: `~/Desktop/fantasy/bluma-sounds/kaynak/`
(`build.py`, ffmpeg 8). Her ses için:

1. Kaydın en durağan 83 sn'si seçildi (yarım saniyelik RMS: en düşük sapma, ani
   tepe yok; araba, köpek, gök gürültüsü döngüye girmesin). Başlangıçlar: yağmur
   742 sn, şömine 3 sn, kafe 22 sn, gece 37,5 sn, deniz 77 sn.
2. 44,1 kHz stereo, 35 Hz yüksek geçiren.
3. Döngü: son 3 sn, ilk 3 sn'nin üstüne eşit güçlü (qsin) geçişle bindirildi.
   Dosyanın sonu kaydın kesintisiz devamına bağlanır; ekleme yerinde tık olmaz.
4. Uzunluk tam 3446 AAC çerçevesi (3.528.704 örnek, 80,016 sn): sonda dolgu
   sessizliği yok, döngü noktasında boşluk duyulmaz.
5. Seviye: doğrusal kazançla ~-20 LUFS (Wrapped müziği -18). Tepesi aşan üçünde
   (yağmur, kafe, şömine) yalnız tepe sınırlayıcı.
6. AAC (AudioToolbox) 96 kbps stereo, `.m4a`, `faststart`. Her dosya ~953 KB.

Ölçülen sonuçlar (ffmpeg `ebur128`):

| Dosya | Tümleşik | Tepe | SHA-256 |
|---|---|---|---|
| `rain-v1.m4a` | -20,1 LUFS | -1,5 dBFS | `12b526c4…` |
| `fireplace-v1.m4a` | -19,8 LUFS | -1,6 dBFS | `2dd240b5…` |
| `cafe-v1.m4a` | -20,1 LUFS | -1,0 dBFS | `46cb40e5…` |
| `night-v1.m4a` | -20,1 LUFS | -10,4 dBFS | `c74cc1d4…` |
| `sea-v1.m4a` | -20,1 LUFS | -3,7 dBFS | `c90230c0…` |

Tam özetler: `~/Desktop/fantasy/bluma-sounds/SHA256SUMS` (yükleme sonrası
doğrulama bunu kullanır, bkz. docs/EAS-OTA.md › Ambiyans).

### Ses değişirse

Yeni dosya yeni adla yüklenir (`rain-v2.m4a`); eski ad değiştirilmez. Sunucu
`/i` altını 1 yıl `immutable` önbellekle sunar, uygulama da indirdiği dosyayı
adıyla saklar: aynı adla yeni içerik okura hiç ulaşmaz. Bu tabloya yeni satır
eklenir, eski satır silinmez.

İndirme başarısız olursa çalan yer tutucu `assets/sounds/ambience-test.m4a`: ffmpeg
ile üretilmiş 20 sn kahverengi gürültü, dış kaynak yok.
