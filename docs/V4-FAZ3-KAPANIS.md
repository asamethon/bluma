# Bluma v4 · Faz 3 kapanış raporu

11 Aralık 2026, PR 3.15 ile. Plan: `docs/V4-FAZ3-PLANI.md`. Durum etiketleri: **bitti** · **Faz 4'e devredildi** ·
**21 Aralık sonrası** (push-worker dondurması) · **native build** (`V4-KODLAMA-PLANI.md` §5 bekleyen liste) ·
**Faz 6** (uçtan uca / cihaz) · **Samet** (deploy, dosya, karar).

Yayın öncesi yapılacakların tek listesi: `V4-YAYIN-ONCESI.md`.

Canlı bayraklar (11 Ara): `feed`, `paragraphComments`, `selectionMenu`, `chapterEnd`, `presence` açık;
`chapterSong`, `appleMusic`, `ambience`, `premiere`, `widgets` kapalı.

## PR'lar

| # | Kapsam | Durum | Açık kalan |
|---|---|---|---|
| 3.1 | native: seçim menüsü (iOS uitextview yaması, Android modülü), MusicKit `canPlay`/ilerleme, izin metni 11 dil, ses oturumu | **bitti** (iOS cihazda, tasarım kipi; A1'e düşülmedi) | Android seçim menüsü cihazda denenmedi → **Faz 6**. MusicKit `resume()` → **native build** (§5 #1; şimdilik ▶ şarkıyı baştan başlatır). |
| 3.2 | ChapterExtras, `nextChapter`, paragraf anahtarı, kurallar/indeksler, bayraklar, demo verisi | **bitti** | — |
| 3.3 | sunucu: `003_reader.sql`, okuyucu uçları, YouTube eşleştirme + kota, anket, hatırlatma, presence | **bitti** (anket/hatırlatma/presence canlıda kullanılıyor) | `YOUTUBE_API_KEY` ve kotası → **Samet**, `chapterSong` açılmadan önce. |
| 3.4 | Okuma Ayarları › Okurken | **bitti** | — |
| 3.5 | ambiyans motoru, Ses paneli, ruh hali önerisi | **bitti** (bayrak kapalı) | 5 ambiyans dosyası (`DATA_DIR/sounds/`) → **Samet**; şimdilik yer tutucu ses. |
| 3.6 | şarkı kartı, ListeningPathSheet, Spotify | **bitti** (bayrak kapalı) | — |
| 3.7 | Apple Music yolu, MusicBar | **bitti** (bayrak kapalı) | `resume()` → **native build**. Gerçek abone hesapla cihaz testi bayrak açılmadan önce. |
| 3.8 | YouTube alanı (satır içi, 3.8.2) | **bitti** (bayrak kapalı) | Hosting `yt-player.html` deploy'u → **Samet** (`firebase deploy --only hosting`), `chapterSong` öncesi. |
| 3.9 | paragraf işaretleri, yeniden çapalama | **bitti** (canlı) | — |
| 3.10 | paragraf yorum sayfası, sayaçlar, bildirimler | **bitti** (canlı) | Gece sayaç yeniden hesabı, yetim yanıt budaması → **21 Aralık sonrası** (plan §7, madde 1-4). |
| 3.11 | seçim menüsü aksiyonları | **bitti** (iOS, canlı) | Android cihaz → **Faz 6**. Alıntı kartı bilerek gizli (karar §10-2) → Faz 5/6. |
| 3.12 | bölüm sonu, `chapterStats.commentsCount` | **bitti** (canlı) | `reconcile-counters.js` gece koşusu → **21 Aralık sonrası** (madde 5). Aşağıda risk 1. |
| 3.13 | geri sayım, prömiyer girişi, tek bildirim | **bitti** (demo veriyle cihazda) | Gerçek planlama yolu uçtan uca → **Faz 4'e devredildi** (yazar planlama ekranı). Prömiyer odası → Faz 4. push-worker tür eşlemesi → **21 Aralık sonrası** (madde 6). |
| 3.14 | şu an okuyor | **bitti** (canlı) | — |
| 3.15 | metinler + kapanış | **bitti** (bu PR) | Google Sites politika metni ve App Privacy → **Samet** (`docs/GIZLILIK-POLITIKASI-V4.md`). Marka rozeti görselleri → **Samet** (`brandBadges.ts`'e eşlenecek). |

## 3.15'in kendisi

- **Gizlilik:** Gizlilik ekranında "Okurken işlenen veriler" (şu an okuyor, paragraf yorumları, YouTube, Apple Music
  ve Spotify, hatırlatmalar ve anketler, Akış sunucusu) 11 dilde. Politika Google Sites'ta olduğu için hosting
  deploy'u yok; yapıştırılacak İngilizce metin ve App Privacy listesi `docs/GIZLILIK-POLITIKASI-V4.md`'de.
- **Atıflar:** ListeningPathSheet'te YouTube satırına Google Gizlilik Politikası eklendi (iTunes atfı zaten vardı).
  Ayarlar › Hakkında altında iTunes atfı, YouTube Hizmet Şartları + Google Gizlilik Politikası, marka sahipleri.
- **Marka rozetleri:** `features/story/components/reader/song/brandBadges.ts` tek eşleme yeri; görsel verilmeyen yol
  kesik çizgili yer tutucuyla çizilir. Rozet ekran okuyucudan gizli (yolun adı yanındaki metinde okunuyor).
- **Çevrimdışı bölüm:** sunucu → Firestore önbelleği → offline kütüphane. Üçü de yoksa "Bu bölüm internet olmadan
  açılamıyor" ekranı (Tekrar dene, offline kütüphane önerisi). Bağlantı gelince (NetInfo) ya da 15 sn'de bir sessiz
  denemeyle kendiliğinden yüklenir.
- **AKIS-API.md:** okuyucu hata kodları, hız sınırı eşlemesi, `/config` bayrakları güncellendi.

### Analitik denetimi (§11)

| Olay | Kodda | Not |
|---|---|---|
| `song_play` | var (`songPlayback.ts`) | `src` hep `card`: panel ve MusicBar yalnız duraklat/sürdür yapıyor, sürdürme sayılmıyor. `panel`/`music_bar` değerleri hiç gelmez. |
| `song_path_select` | var | `first_play` · `settings` · `fallback`; aynı yolu yeniden onaylamak da sayılır. |
| `apple_music_auth` | var | **Düzeltildi:** `authorized` her bölümün ▶'inde yeniden sayılıyordu; artık oturum başına bir kez. 3.15 öncesi veride `authorized` şişkin. |
| `youtube_area` | var | Plandakine ek `action: open` + `result` (eşleşme sonucu). |
| `ambience_play`, `mood_suggestion`, `sound_panel_open` | var | `shown` bölüm başına bir kez (tekrar sayım koruması var). |
| `paragraph_comments_open`, `paragraph_comment_create` | var | — |
| `selection_action` | var | `quote_card` yok (alıntı kartı gizli). |
| `chapter_poll_vote`, `chapter_poll_notify` | var | İyimser: sunucu hatasında da sayılır (409 hariç nadir). |
| `chapter_end_next` | var | `card` · `bottom_bar` |
| `reminder_set`, `premiere_join`, `chapter_share` | var | — |
| `author_follow` | **ayrı olay yok** | Genel `follow` olayı `src: chapter_end` ile atılıyor (`useFollow`). Ayrı olay eklenmedi: çift sayım olurdu. Raporlarda `follow` + `src = chapter_end` kullanılmalı. |

Fazla olay yok. Çift sayım: yalnız `apple_music_auth` (düzeltildi).

## Açık riskler

1. **`chapterEnd` canlıda, gece sayaç koşusu 21 Aralık sonrası.** Bölüm sonundaki yorum sayısı
   (`chapterStats.commentsCount`) yalnız 3.12 istemcisinin yazdığı yorumları sayıyor; eski bölümlerde eksik görünür.
   Plan §7 madde 5 "bayrak açılmadan önce koşu yapılmış olmalı" diyordu. 21 Aralık sonrası ilk iş.
2. **push-worker tür eşlemesi 21 Aralık sonrası.** O zamana kadar `chapter_reminder` / `poll_result`, "Hikâye
   bildirimleri" kapalı olana da push olarak gider (madde 6).
3. **Hesap silmede Akış verisi — kapatıldı (PR 3.16, 11 Ara), deploy bekliyor.** Koddan bakıldı: sync yalnız
   aynayı (users, follows, blocks, pano, hikâyeler) siliyordu; gönderiler, beğeni/yeniden paylaşım/anket oyları,
   bölüm anketi oyları, Haber ver/Hatırlat, şu an okuyor, sessize almalar ve şikâyetler kalıyordu. Üstelik aynada
   olmayan yazar "açık hesap" sayıldığı için silinmiş kullanıcının gönderileri herkese görünmeye devam ediyordu.
   Artık `users/{uid}` silinince sync hepsini temizliyor (`server/feed/services/accountPurge.js`); bu özellikten
   önce silinmiş hesaplar için deploy sonrası bir kez `purge-user.js --orphans`. Gizlilik metnine "silinir" ancak
   deploy ve canlı doğrulamadan sonra yazılmalı (`V4-YAYIN-ONCESI.md`).
4. **Okuyucuda erişilebilirlik.** Okuyucu sayfası tek bir `Pressable`'a sarılı (çubukları açıp kapamak için); ekran
   okuyucu içerideki düğmeleri ayrı öğe olarak görmüyor ("Tekrar dene", bölüm sonu düğmeleri). 3.15 simülatör
   testinde fark edildi, önceden de böyleydi. Faz 6 erişilebilirlik turuna.
5. **Gizlilik metinleri yayında değil.** Google Sites ve App Privacy güncellemesi `chapterSong` / `appleMusic`
   açılmadan önce yapılmalı (YouTube API Hizmetleri şartı).
6. **Android seçim menüsü** cihazda hiç denenmedi (Faz 6).
7. **SDK 57 — karar verildi.** Expo SDK 57 (RN 0.86.3) `v4/sdk57` dalında; 28 Aralık native build'e girecek
   (§5 #2 kapandı). Kalan risk: SDK 57 denemesinde görülen açılışta beyaz ekran donması (Sentry + dyld);
   28 Aralık build'inde cihazda soğuk açılış denenmeli. SDK 56'daki üst üste reload çökmesini SDK 57 düzeltiyor.
8. **Çevrimdışı bölüm, önbellek yolu:** simülatörde sunucuya ulaşılamayan ve sonra kendiliğinden yüklenen bölüm
   denendi. "Önceden okunmuş bölüm önbellekten açılır" yolu birim testinde var, simülatörde ayrıca denenmedi.
   Gerçek uçak kipiyle cihazda Faz 6 listesine.
