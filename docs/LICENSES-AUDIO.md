# Ses lisansları

Uygulamaya gömülü her ses dosyası burada kayıtlıdır: kaynak, lisans ve üzerinde yapılan değişiklik.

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
