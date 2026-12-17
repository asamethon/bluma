# Bluma v4 · Faz 3: Okuyucu planı

7 Aralık 2026. Dal: `v4/faz3-0-plan` (`v4/native`'den). Kaynaklar: `docs/V4-KODLAMA-PLANI.md` (Faz 3),
`docs/V4-BILESENLER.md` (#7, #8, #15, #30-40), `docs/V4-SPIKE-NOTLARI.md`, `docs/AKIS-API.md`,
tasarım `design-refs/v4-tasarim/tur2-okuyucu/` (18 pano + `canvas.json` notları).

Plan 7 Aralık 2026'da onaylandı; açık soruların cevapları §10'da karar olarak işlendi. PR'lar §8 sırasıyla ilerler.

## 0. Verilmiş kararlar (değişmez)

1. Şarkı ve ambiyans **birlikte** çalar. Kilit ekranı / Now Playing / `MPRemoteCommandCenter` kullanılmaz.
   Ses oturumu her zaman `mixWithOthers`; `setActiveForLockScreen` hiç çağrılmaz. (Native testler ekranındaki
   deneme bunu doğruladı: kilit ekranı açıkken oturum `doNotMix`'e geçiyor ve iPhone 11'de Apple Music ambiyansı kesiyordu.)
2. song.link yok. "Spotify'da aç" = `spotify:search:<sanatçı şarkı>`; açılamazsa `https://open.spotify.com/search/<…>`.
   API anahtarı yok.
3. Şarkı dosyası asla bizim sunucumuzdan çalmaz. Apple Music aboneleri MusicKit (iOS), diğerleri YouTube gömülü
   oynatıcı (≥200×200 görünür, üstünde öğe yok, reklam gizlenmez, arka planda durur), Spotify yalnız bağlantı.
   30 sn önizleme fon müziği olarak kullanılmaz.
4. YouTube eşleştirmesi sunucuda (`server/feed`), şarkı başına önbellek, günde en çok 100 arama, video kimliği
   30 günde bir yenilenir. iTunes araması istemcide.
5. Ambiyans: 5 ses, VPS'ten. Dosyaları Samet seçer; şimdilik `assets/sounds/ambience-test.m4a` yer tutucu.
6. Gizlilik politikasına YouTube API Services ve Google gizlilik politikası atfı (metin önerisi §9'da).

## 1. Mevcut durum (v4/native, d817be7)

Hazır olanlar, bu faz bunların üstüne kurulur:

- `modules/bluma-music-kit`: yetki, abonelik, `play(id)`, `pause`, `stop`, durum olayı. **Eksik:** çalma süresi /
  konumu (MusicBar'daki `1:34 / 3:42` ve 2 px ilerleme çizgisi için).
- `expo-audio` arka plan çalma (`UIBackgroundModes: audio`), `NSAppleMusicUsageDescription` (yalnız Türkçe; metin
  tasarımdakinden farklı, bkz. §5).
- Uzak bayraklar: `features/flags/flags.ts` (`chapterSong`, `appleMusic`, `ambience`, `paragraphComments` var),
  `server/feed GET /config`.
- Bölüm kimliği: `chapterIdentity.ts`, `chapterStats/{chapterId}` (beğeni), yorumlarda `chapterId`.
- Okuyucu paleti accent'leri (`getReadingAccent`).
- Akış'ta `SongCard`, `PollCard`, şarkı arama (`SongSheet`, iTunes istemcide), `FeedSong` tipi.
- Native testler ekranı (`features/devtools`): MusicKit, ambiyans, widget denemeleri.

Henüz olmayanlar: metin seçimi native parçası (spike yolu A, cihaz denemesi yapılmadı), YouTube oynatıcısı,
okuyucu tarafındaki bütün Tur 2 bileşenleri, Faz 3 sunucu uçları.

## 2. Veri modeli

### İlke: neresi, neden

| Veri | Yer | Neden |
|---|---|---|
| Bölüm şarkısı (iTunes üstverisi), ruh hali, prömiyer işareti, "anket var mı" | **Firestore** `stories/{id}/chapterExtras/{chapterId}` | Yazarın durağan içeriği; bölüm açılırken bölümle birlikte gerekir, Akış servisi çökse de okuyucu çalışır, çevrimdışı katmana bölümle girer. |
| Planlı yayın / geri sayım bilgisi | **Firestore** hikâye dokümanında `nextChapter` | Okuyucu ve hikâye sayfası zaten hikâye dokümanını okuyor: ek okuma yok. Yayını push-worker yapacak (Faz 4, Firestore tarafı). Postgres'e sync ile yansır. |
| Paragraf yorumları | **Firestore** mevcut `comments` koleksiyonu, ek alanlarla | Beğeni, yanıt, şikâyet, moderasyon, bildirim, yazar silmesi hazır; ayrı sistem kurulmaz. |
| Paragraf yorum sayaçları, bölüm yorum sayısı | **Firestore** mevcut `chapterStats/{chapterId}` | Okuyucu bu dokümanı beğeni için zaten okuyor: işaretler için ek okuma yok. `increment()`. |
| YouTube eşleşmesi, kota sayacı | **Postgres** | API verisi (video kimliği) 30 günde yenilenmek zorunda; şarkı başına tek kayıt, kota tek yerde sayılır. İstemciye hiç yazdırılmaz. |
| Bölüm anketi, oylar, "Haber ver" | **Postgres** | Tek oy kuralını sunucu uygular (Akış anketleriyle aynı desen); Firestore'da oy sayacını kurallarla korumak zor. Kapanış "sonraki bölüm çıkınca" = sync'in zaten ürettiği `new_chapter` olayı. |
| Hatırlatma ("Hatırlat", "42 kişi bekliyor") | **Postgres** | Sayım + yayında toplu bildirim; Akış servisi yayın olayını görüyor. Prömiyer sohbeti de orada (Faz 4). |
| Şu an okuyor | **Postgres** | Dakikada bir sinyal; Firestore'da yazma faturası olurdu (kodlama planı §3). |

### Neden bölüm dokümanına değil

Bölüm dokümanları sıra numarasıyla (`chapters/0,1,2…`) ve `merge: true` ile yazılıyor. Eski sürüm ortadan bölüm
silince içerik bir alttaki dokümana kayıyor ama yeni alanlar yerinde kalıyor: şarkı, ruh hali ve anket yanlış
bölüme yapışırdı (beğeni hatasının aynısı). Bu yüzden bölüme bağlı her yeni veri `chapterId` (kalıcı kimlik,
`sourceId`) anahtarlı ayrı dokümanda. Kimlik çözülemeyen bölümde (`resolveChapterId` → null) şarkı, ruh hali,
anket ve paragraf yorumları **gösterilmez**; okuyucu bugünkü gibi çalışır.

### Firestore

**`stories/{storyId}/chapterExtras/{chapterId}`** (yeni; Faz 4 editörü yazar, Faz 3 okur)

```ts
type ChapterExtras = {
  song?: {                       // Akış'taki FeedSong ile aynı şekil → types/song.ts'e taşınır
    provider: 'itunes';
    trackId: number;             // Apple Music katalog kimliği
    title: string; artist: string;
    artworkUrl: string; durationMs: number;
    appleMusicUrl: string;
    storefront: string;          // aramanın yapıldığı ülke ('tr'); bölge dışı uyarısı için
  };
  mood?: 'rain' | 'fireplace' | 'cafe' | 'night' | 'sea';   // "Yok" = alan yok
  hasPoll?: boolean;             // true ise istemci bölüm sonunda anketi sunucudan ister
  premiere?: { startsAt: Timestamp };                         // prömiyerle yayınlanan bölüm
  updatedAt: Timestamp;
};
```

- Okuma: bölüm açılınca 1 doküman (`getDoc`, dinleyici yok). Çevrimdışı katmana bölümle birlikte yazılır.
- Hikâye silinirken `storyDeletion.ts` alt koleksiyon listesine eklenir; bölüm silinirken editör (Faz 4) siler.

**`stories/{storyId}`**: yeni alan `nextChapter` (Faz 4 yazar, push-worker yayınlayınca `null` yapar)

```ts
nextChapter?: { chapterId: string; number: number; title: string; publishAt: Timestamp; premiere: boolean } | null;
```

Eski sürümler alanı bilmez, yok sayar. Hikâye listelerinde taşınan ek boyut ~150 bayt.

**`stories/{storyId}/chapterStats/{chapterId}`**: mevcut dokümana alanlar

```ts
paragraphCounts?: Record<string, number>;   // çapa anahtarı → yorum sayısı (okur ±1)
lastParagraphKey?: string;                  // okurun bu yazımda oynattığı çapa (kural için, aşağıda)
paragraphAnchors?: Record<string, string>;  // çapa → paragrafın son bilinen anahtarı (yalnız yazar)
commentsCount?: number;                     // bölüm yorum sayısı (okur ±1)
```

**`stories/{storyId}/comments/{commentId}`**: mevcut dokümana alanlar (yalnız paragraf yorumunda)

```ts
paragraphKey: string;      // çapa (bkz. §4)
paragraphOrder: number;    // yazıldığı andaki sıra, yedek
paragraphExcerpt: string;  // paragrafın ilk ≤160 karakteri; paragraf kaybolursa bağlam
```

Bileşik indeksler (`firestore.indexes.json`): `comments (chapterId ==, paragraphKey ==, likesCount desc)` ve
`(chapterId ==, paragraphKey ==, createdAt desc)` (Popüler · Yeni).

### firestore.rules taslağı

```
// stories/{storyId} içinde
match /chapterExtras/{chapterId} {
  allow read: if get(/databases/$(database)/documents/stories/$(storyId)).data.isPublished == true
    || isStoryAuthor();
  allow create, update: if isStoryAuthor() && !onBannedDevice()
    && request.resource.data.keys().hasOnly(['song', 'mood', 'hasPoll', 'premiere', 'updatedAt'])
    && (!('mood' in request.resource.data)
        || request.resource.data.mood in ['rain', 'fireplace', 'cafe', 'night', 'sea'])
    && (!('song' in request.resource.data) || validChapterSong(request.resource.data.song));
  allow delete: if isStoryAuthor();
}

// Hikâye güncellemesinde yazar yolu: nextChapter şekli doğrulanır
function validNextChapter(value) {
  return value == null || (value is map
    && value.keys().hasOnly(['chapterId', 'number', 'title', 'publishAt', 'premiere'])
    && value.chapterId is string && value.number is int && value.title is string
    && value.publishAt is timestamp && value.premiere is bool);
}

// chapterStats/{chapterId}: mevcut beğeni kurallarına ek yollar
function bumpsOneParagraph() {
  let before = resource == null ? {} : resource.data.get('paragraphCounts', {});
  let after = request.resource.data.get('paragraphCounts', {});
  let changed = after.diff(before).affectedKeys();
  return changed.size() == 1
    && after[changed.toList()[0]] - before.get(changed.toList()[0], 0) in [1, -1]
    && after[changed.toList()[0]] >= 0;
}
// Okur: yalnız paragraphCounts'ta tek anahtar ±1 ve/veya commentsCount ±1
// (mevcut hikâye commentsCount yolu kadar gevşek; ispat yok — aşağıda not)
// Yazar: yalnız paragraphAnchors'ı değiştirebilir
```

**Uygulamada (PR 3.2):** Kurallarda Set'i listeye çevirecek fonksiyon yok (`toList()` yok), yani değişen tek
anahtar kuraldan okunamıyor. Okur, oynattığı çapayı aynı yazımda `lastParagraphKey` alanıyla bildirir; kural,
`paragraphCounts` farkının yalnız o anahtarda ve ±1 olduğunu doğrular. Test: `scripts/tests/readerData.rules.test.cjs`.

Not: Sayaç ispatı (yorum dokümanı aynı yazımda oluşuyor mu) kurala bağlanmadı, çünkü yorum kimliği kuralda
bilinmiyor; bugünkü `stories.commentsCount` yoluyla aynı güven düzeyi. Şişirmeye karşı **`reconcile-counters.js`
her gece** `paragraphCounts`'u ve `chapterStats.commentsCount`'u gerçek yorum dokümanlarından yeniden hesaplar
(paragraf yorumları `paragraphKey`'e göre gruplanır; sıfıra inen anahtar silinir). Eski sürümün yazdığı bölüm
yorumları da böylece `commentsCount`'a girer.

Deploy: `firebase deploy --only firestore:rules,firestore:indexes` (Samet).

### Postgres (`server/feed/migrations/003_reader.sql`)

```sql
-- YouTube eşleşme önbelleği (şarkı başına tek satır)
CREATE TABLE song_matches (
  track_id      bigint PRIMARY KEY,           -- iTunes trackId
  title         text NOT NULL,                -- sunucunun iTunes lookup'ından (istemciye güvenilmez)
  artist        text NOT NULL,
  video_id      text,
  status        text NOT NULL CHECK (status IN ('matched', 'no_match', 'queued', 'gone')),
  matched_at    timestamptz,
  refreshed_at  timestamptz,                  -- 30 gün kuralı: < now() - 25 gün olanlar yenilenir
  requested_at  timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE youtube_quota (day date PRIMARY KEY, searches integer NOT NULL DEFAULT 0);

-- Bölüm anketi (soru ve seçenekler Faz 4 editöründen PUT ile)
CREATE TABLE chapter_polls (
  chapter_id  text PRIMARY KEY,
  story_id    text NOT NULL,
  author_id   text NOT NULL,
  question    text NOT NULL,
  options     text[] NOT NULL CHECK (cardinality(options) BETWEEN 2 AND 4),
  created_at  timestamptz NOT NULL DEFAULT now(),
  closed_at   timestamptz                      -- sonraki bölüm yayınlanınca sync kapatır
);
CREATE INDEX chapter_polls_open_idx ON chapter_polls (story_id) WHERE closed_at IS NULL;
CREATE TABLE chapter_poll_votes (
  chapter_id text NOT NULL REFERENCES chapter_polls ON DELETE CASCADE,
  user_id    text NOT NULL,
  option     smallint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (chapter_id, user_id)
);
-- "Haber ver" (anket sonucu) ve "Hatırlat" (planlı bölüm): yayında bildirilir, sonra silinir
CREATE TABLE chapter_watchers (
  story_id   text NOT NULL,
  chapter_id text NOT NULL,      -- poll_result: anketin bölümü; reminder: planlı bölümün kimliği
  user_id    text NOT NULL,
  reason     text NOT NULL CHECK (reason IN ('poll_result', 'reminder')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (chapter_id, user_id, reason)
);
CREATE INDEX chapter_watchers_story_idx ON chapter_watchers (story_id);

-- Şu an okuyor
CREATE TABLE presence (
  story_id text NOT NULL,
  user_id  text NOT NULL,
  seen_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (story_id, user_id)
);
CREATE INDEX presence_recent_idx ON presence (story_id, seen_at);

-- Hikâye aynasına planlı bölüm
ALTER TABLE stories ADD COLUMN next_chapter_id text,
  ADD COLUMN next_chapter_at timestamptz,
  ADD COLUMN next_chapter_premiere boolean NOT NULL DEFAULT false;
```

## 3. "Şu an okuyor"

- **Nerede:** Postgres `presence`, `server/feed`. Firestore'a hiç yazılmaz.
- **Nasıl sayılır:** Okuyucu ekranı odakta **ve** uygulama ön plandayken (`AppState === 'active'`) ilk sinyal
  15 sn sonra (hızlı geçenleri saymamak için), sonra 60 sn'de bir `POST /v1/presence/:storyId` (UPSERT
  `seen_at = now()`). Okuyucudan çıkınca ya da arka plana geçince sinyal durur, çıkışta `DELETE` (en iyi çaba).
  Sayı = `seen_at > now() - 2 dk` satırları; yazarın kendisi sayılmaz; misafir sayılmaz (token yok).
- **Okuma:** `GET /v1/presence?storyIds=a,b,…` (≤50, misafir de çağırabilir) → `{ "counts": { "a": 8 } }`.
  **3'ün altındaki hikâye yanıtta hiç yer almaz** (0, 1, 2 ayırt edilemez). Sunucu sayımları 15 sn bellek
  önbelleğinde tutar. Gizli/yayında olmayan hikâye için sayı dönmez.
- **İstemci:** Hikâye sayfası künyesi, Ana Sayfa `StoryRow` ve `StoryCardFeature`. Görünen hikâyeler için ekran
  başına tek toplu istek, ekran odaktayken 60 sn'de bir; sayı sessizce değişir (animasyon yok). Raf kartları ve
  okuyucu içinde yok (tasarım). `LiveReadersBadge` bileşeni ortak (`components/ui` değil, `features/presence`).
- **Maliyet:** Firestore 0 okuma / 0 yazma. Postgres: aktif okur başına dakikada 1 UPSERT; 852 kullanıcıda
  ihmal edilir (aynı anda 100 okur ≈ 1,7 yazma/sn). Liste isteği ekran başına dakikada 1.
- **Temizlik:** Akış servisi içinde saatlik iş: `DELETE FROM presence WHERE seen_at < now() - interval '1 day'`.
- **Gizlilik:** Hiçbir uç kimin okuduğunu dönmez, yalnız toplam; 3 eşiği küçük hikâyede kişiyi tahmin
  edilebilir kılmamak için. Satırlar en geç 24 saatte silinir, log'a kullanıcı kimliği yazılmaz. Gizlilik
  politikasına bir paragraf (§9).

**Uygulamada (PR 3.14, 11 Ara 2026):**
- **Pencere 90 sn** (2 dk değil): sinyali kesilen okur sunucuda 90 sn + 15 sn önbellekle en geç ~105 sn'de düşer.
  Ekranda rozet bir sonraki 60 sn'lik yoklamada kalkar (simülatörde son sinyalden 118 sn sonra). Çıkışta ve
  arka plana geçişte `DELETE` gittiği için düzgün çıkan okur ≤ 75 sn'de düşer.
- **Engel:** yazarla arasında (iki yönde) engel olan okur sayılmaz; engelli zaten sinyal yollayamaz (404).
  İzleyiciye göre süzme yok (sayı farkı engellenen kişiyi ele verirdi).
- **Hız sınırı:** POST/DELETE kullanıcı başına dakikada 10 (`limits.presence`); satır 20 sn'den sık güncellenmez.
  `GET` `read` sınırında.
- **İstemci:** `features/presence` (sinyal `startReaderPresence`, yoklama `watchLiveReaders`, `LiveReadersBadge`,
  `store/slices/presenceSlice`). Okuyucunun üstüne yorum listesi açılınca da sinyal durur (odak).
  Önizleme künyesi sabit yükseklikte: rozet görünürken açıklama 3 yerine 2 satır.
- **Analitik:** §11'de "şu an okuyor" olayı yok; yeni olay eklenmedi.
- **Bayrak:** `presence` (varsayılan kapalı).

## 4. Paragraf yorumlarının kalıcı kimliği

Sıra numarası kullanılmaz (başa paragraf eklenince bütün yorumlar kayar). Spike 2'deki anahtar kullanılır ve
"çapa" kavramıyla düzenlemeye dayanıklı hâle getirilir.

1. **Anahtar** (`features/story/utils/paragraphKey.ts`, saf TS + test): normalize (NFC, `_`/`*` silinir,
   `toLocaleLowerCase('tr')`, noktalama → boşluk, boşluk sıkıştırma) → kelime 1-2 gram simhash64, 16 hex.
   Bölümde tekrar eden metne `~2`, `~3` soneki. Medya paragrafı ve boş kalan (`***`) anahtar almaz, işaret almaz.
   **Birim = dolu satır (karar 7 Ara 2026, Samet).** Yorum birimi `\n` ile ayrılan, boş olmayan her satırdır;
   anahtar, çapa ve sayaçlar satır düzeyinde. Neden: yayındaki 80 hikâyenin 336 bölümünün (≥300 karakter)
   109'u yalnız tek `\n` ile yazılmış (okuyucuda bütün bölüm tek görsel paragraf), 67'si karışık; `\n\n` birimi
   bunlarda bölüme tek işaret verirdi. **Okuyucunun görünümü değişmez:** görsel paragraflar bugünkü gibi `\n\n`
   ile ayrılır, satır araları açılmaz, ilk harf büyütmesi ve tırnak görsel paragrafa uygulanır. İşaret, yorumu
   olan satırın son görsel satırının sonunda çıkar (yalnız yorumu varsa); konum görsel paragrafın
   `onTextLayout`'undan ya da satır başına ayrı (arasız, piksel piksel aynı) Text ile bulunur, hangisi görünümü
   bozmuyorsa. Seçim menüsündeki "Yorum yaz" seçimin başladığı satıra bağlanır. 3.9'da 336 bölümlük örneklemle
   satır başına anahtarın çakışma (`~N` oranı) ve düzenleme sonrası eşleşme oranı ölçülüp raporlanır.
2. **Çapa:** Bir paragrafa ilk yorum yazıldığında o anki anahtarı **çapa** olur ve yorum dokümanına
   `paragraphKey` olarak yazılır. Sonraki yorumlar, paragraf mevcut bir çapayla eşleşiyorsa o çapayı kullanır
   (yeni anahtar üretmez). Böylece metin düzenlense de bir paragrafın bütün yorumları tek anahtar altında kalır
   ve sorgu birebir eşitlikle yapılır.
3. **Eşleştirme (okurken):** `chapterStats.paragraphCounts` çapalarını bugünkü paragraflarla eşler:
   önce birebir, sonra eşleşmemişler arasında Hamming ≤ 14 olan en yakın (eşitlikte eski sıraya yakın olan);
   1:1 atama, çok yorumlu çapa önce. Karşılaştırmada çapa yerine `paragraphAnchors[çapa]` (son bilinen anahtar)
   varsa o kullanılır.
4. **Yeniden çapalama (yazarken):** Yeni istemcinin yayın yolu (`chapterPublication.ts`; Faz 4 editörü de aynı
   yardımcıyı kullanır) yayından önce aynı eşleştirmeyi çalıştırır ve eşleşen her çapa için
   `paragraphAnchors[çapa] = yeni anahtar` yazar. Küçük düzenlemeler zincirlenir, sürüklenme birikmez.
   Eski sürümün düzenlemesi bunu güncellemez; o durumda eşik içi değişiklik yine tanınır, fazlası bölüme düşer.
5. **Düşen yorumlar:** Hiçbir paragrafla eşleşmeyen çapanın yorumları kaybolmaz: bölüm yorumlarında
   `paragraphExcerpt` alıntısıyla görünür. Paragrafı yerinde duran paragraf yorumları bölüm yorumlarında
   **görünmez** (yeni istemci). Eski sürüm hepsini düz bölüm yorumu olarak gösterir; bu kabul edildi (§10-9).
6. **Sınırlar:** 4 kelimeden kısa satırlar yalnız birebir eşleşir. Eşik gerçek bölüm verisiyle bir kez daha
   ölçülür (PR 3.8'de `server/push-worker` altında salt okuma ölçüm betiği, Samet çalıştırır).

**Uygulamada (PR 3.9, 8 Ara 2026):**
- **Kod yerleri:** Eşleştirme `features/story/utils/paragraphAnchors.ts` (`chapterLines`, `matchAnchors`, `reanchor`; eşik 14, en az 4 kelime). Okuyucuda `useParagraphMarkers` var.
- **İşaretin konumu:** İşaret `onTextLayout` ile ölçülmüyor. Paragraf Text'inin içinde satır sonuna konan satır içi bir View (`body/ParagraphCommentMarker.tsx`). Satırlar aynı Text'te kalır, görünüm değişmez.
- **Satır sonu boşlukları:** İşaretli satırda silinir, çünkü yayındaki metinlerde çok ve işareti alt satıra itiyordu.
- **Sağ kenar:** İşaretten önce sözcük birleştirici (U+2060) var. Sağ kenara dayanan satırda işaret tek başına alt satıra kaçmaz, son sözcükle birlikte iner.
- **Dokunma:** PR 3.10'a kadar bölüm yorumlarını açar.
- **Yeniden çapalama:** Yayından ÖNCE değil, yayın başarılı olduktan SONRA yapılır (`services/paragraphReanchor.ts`). Yalnız gövdesi değişen bölümlerde çalışır, yayını bekletmez. Başarısız yayında çapa yazılmasın diye bu sıra seçildi.
- **Eşik ölçümü:** `server/push-worker/measure-paragraph-keys.js` (salt okuma; `--file` ile yerel metin). Anahtarın JS kopyası `server/push-worker/paragraphKey.js`, eşitliğini `__tests__/paragraphKeyPort.test.ts` denetler.
- **Kurallar:** Deploy bütün dosyayı değiştirdiği için `firestore.rules`'a wrapped-2026 dalındaki üç blok da eklendi (`users/{uid}/wrapped`, `stats`, `config`). Böylece v4 deploy'u yayındaysa Wrapped'ı kapatmaz. 3.0.1 yolları için `scripts/tests/legacyClient301.rules.test.cjs` var.

Elenen yol: metne görünmez paragraf kimlikleri gömmek. Eski editör ve kopyala-yapıştır bunları çoğaltır ya da
siler; içerik bütün sürümlerde paylaşıldığı için güvenilmez.

## 5. Seçim menüsü ve native işler

### Seçim menüsü (spike 1, yol A)

- **iOS:** `react-native-uitextview` (Bluesky, yeni mimari) yamayla; iOS 16+ `textView(_:editMenuForTextIn:suggestedActions:)`.
- **Android:** yeni Expo modülü `modules/bluma-selection-menu`; RN `ReactTextView` için
  `customSelectionActionModeCallback`. Metin RN Text kalır (lineHeight / Türkçe harf kırpılması geri gelmez).
- **Tasarım farkı:** Tasarım, sistem menüsünün **yerini alan ters renkli yüzen katman** istiyor (Alıntı kartı ·
  Akış'ta paylaş · Yorum yaz · Kopyala). Spike'ın yolu A sistem menüsüne madde ekliyordu. Tasarıma uymak için
  native taraf sistem menüsünü boş döndürüp seçim tutamaçlarını korur ve `{paragraphIndex, start, end, rect}`
  olayını JS'e yollar; menüyü JS çizer. Bunun iki platformda tutamaçları kaybetmeden çalıştığı **PR 3.1'in
  cihaz denemesinde** doğrulanır. **Olmazsa A1** (karar §10-1): sistem menüsüne maddeler, sistem görünümünde;
  rapora açıkça yazılır. Faz 3'te "Alıntı kartı" maddesi gizli, yani menüde üç madde: Akış'ta paylaş · Yorum
  yaz · Kopyala (Kopyala sistemin kendi maddesi kalır).
- **İşaret ile birlikte:** iOS'ta paragraflar UITextView'a geçince paragraf sonu işaretinin konumu (son satırın
  sonu) `onTextLayout` ile ölçülemeyebilir; uitextview'ın satır bilgisi olayı denemede kontrol edilir, yoksa
  yamaya eklenir.
- **v4 binary'sine girmeli: EVET.** İki platformda da native kod. Girmezse seçim menüsü v4.2 binary'sine kalır.
  Native parça `selectionMenu` bayrağıyla kapalı gelir; JS tarafı OTA ile açılır.

### Native gerektiren her şey (yeni preview build: EVET)

| Parça | Neden native | PR |
|---|---|---|
| `react-native-uitextview` + yama (iOS) | yeni pod, seçim olayı, menü | 3.1 |
| `modules/bluma-selection-menu` (Android) | yeni Expo modülü | 3.1 |
| MusicKit modülüne `playbackTime`, `duration`, `canPlay(id)` (bölge kontrolü) | Swift değişikliği | 3.1 |
| `NSAppleMusicUsageDescription` metni tasarımdakiyle aynı ("Bölüm şarkılarını uygulama içinde çalmak için.") ve 11 dil (`app.json` `locales`) | Info.plist | 3.1 |

Native **gerekmeyenler** (OTA): ses oturumu (`setAudioModeAsync`, JS), ambiyans (expo-audio + expo-file-system
kurulu), YouTube (`react-native-webview` kurulu), Spotify (`Linking.openURL` dene → başarısızsa https; bu yüzden
`LSApplicationQueriesSchemes`/Android `<queries>` eklenmez), paragraf yorumları, bölüm sonu, şu an okuyor.

PR 3.1 `v4/native`'e girince **bir preview build** (iOS + Android) gerekir; geri kalan PR'lar OTA ile o binary'ye
gider. Apple Developer'da App ID'de (ve `.local` için) MusicKit hizmetinin açık olduğu doğrulanmalı (Samet).

## 6. Bileşenler ve davranış (Tur 2 → kod)

Hepsi `features/story/components/reader/` (ya da `reader/sound`, `reader/paragraph`, `reader/end` alt
klasörleri) altında, renkleri `ReaderColors` paletinden (accent, accentSoft, onAccent dahil). Ses/şarkı durumu
`store/slices/readerAudioSlice.ts` (çalan yol, şarkı, ambiyans sesleri ve seviyeleri); native olay
abonelikleri feature hook'larında.

- **Üst çubuk:** Aa'nın soluna "Ses" (headset). Şarkı ya da ambiyans çalarken içinde sabit küçük nokta.
- **SongCard (okuyucu)** + **MoodSuggestion:** bölüm künyesinin altında, metinle birlikte kayar. Şarkısız bölümde
  kart hiç yok. Durumlar: hazır · çalıyor · duraklatıldı. "Değiştir" dinleme yolunu değiştirir → ListeningPathSheet.
  MoodSuggestion'da küçük ×: o bölümde bir daha çıkmaz, cihazda kalıcı (AsyncStorage, `chapterId` listesi).
- **ListeningPathSheet:** ilk ▶'de bir kez; sonra Okuma Ayarları › Şarkı çalma yolu. Apple Music seçeneği yalnız
  iOS'ta ve modül varsa; Android'de hiç görünmez. YouTube seçeneğinin altında tek satır "YouTube Hizmet Şartları
  geçerlidir" bağlantısı; sayfanın en altında küçük "Şarkı bilgileri iTunes'un izniyle" (provided courtesy of
  iTunes) satırı. Aynı satır Ayarlar › Hakkında'da da.
- **AppleMusicConnect → sistem izni → çal.** Reddedilirse ya da abonelik yoksa (veya bölgede yoksa, `canPlay`
  false) kayıtlı yol **YouTube'a geçer** ve tek satır not çıkar ("Apple Music aboneliği bulunamadı · YouTube ile
  çalıyor"); geri almak Okuma Ayarları › Şarkı çalma yolu'ndan.
- **MusicBar:** alt çubuğun hemen üstünde; kapak, ad, süre, duraklat; üst kenarda 2 px şarkı ilerlemesi; ambiyans
  sayacı → Ses paneli. Çubuklarla birlikte gizlenir, şarkı sürer. Apple Music çalarken hep; YouTube'da yalnız
  oynatıcı ekrandan çıkınca (kapatılmamışsa), ada / kapağa dokunuş okuyucuyu oynatıcıya kaydırır (karar §10-20).
- **Ömür (karar §10-4):** Hikâye içinde bölümden bölüme şarkı ve ambiyans sürer. Hikâyeden çıkınca ikisi fade-out
  ile durur. Uygulama arka plana geçince Apple Music ve ambiyans sürer, YouTube durur. Sonraki bölümün farklı
  şarkısı varsa çalan şarkı biter, yenisi kendiliğinden başlamaz (kart "hazır" hâlinde bekler).
- **YouTubeMusicArea (karar §10-20, 3.8.2):** bölümün başında, şarkı kartının hemen altında kenardan kenara bir
  bant; metinle birlikte kayar (web sayfasındaki gömülü video gibi). Metnin üst boşluğu sabittir. Kompakt 200×200
  (varsayılan) · geniş 16:9 (sütun − 40) · kapalı (60 px satır, şarkı durur) · arka plandan dönüş ("Devam et").
  Oynatıcı ekrandan çıkınca (48 pt'den azı görünüyorsa) MusicBar belirir, geri gelince kaybolur. Bölüm değişince
  alan yeni bölümün başında durur; aynı WebView kalır, çalan şarkı kaldığı yerden sürer. Oynatıcı sayfası
  uygulamanın paketinden `baseUrl` = Hosting adresiyle yüklenir (`public/yt-player.html` aynısı; YouTube
  referer'sız gömmeyi 152/153 hatasıyla reddediyor). Arka plana geçişte `stopVideo()` (kilit ekranında oynatıcı
  kalmaz; kalınan saniye saklanır, "Devam et" oradan sürer). Otomatik oynatma yok; çalma kullanıcının dokunuşuyla
  ve ekrandaki oynatıcıdan başlar (kartın ▶'i alanı hemen altında açar).
- **SoundPanel:** üstte bölüm şarkısı, altta 5 ambiyans (anahtar + seviye), birden fazlası karışır, "Hepsini
  durdur". Dosyalar ilk açılışta indirilip `documentDirectory/ambience/` altında önbelleğe alınır, döngüde çalar.
  Adresler sürümlü (`rain-v1.m4a`): değişince yeni ad, OTA ile.
- **Okuma Ayarları › Okurken:** Paragraf yorumları (aç/kapa) · Ambiyans önerisi (aç/kapa) · Şarkı çalma yolu.
  `preferencesStore` + AsyncStorage, mevcut desen.
- **ParagraphCommentMarker:** son satırın sonunda, görsel 20 pt, dokunma 44×44 (hitSlop 12), ≥20 accent, 99+.
  Son satır sağ kenara dayandığında işaret alt satıra kaçmasın diye paragraf sonuna görünmez dar boşluk eklenir,
  konum `onTextLayout`'un son satırından alınır. Metin kaymaz.
- **ParagraphCommentsSheet:** başta paragrafın kendisi (serif, alıntı tonu), Popüler · Yeni, boş hâl "İlk yorumu
  sen yaz", Yazar rozeti. Faz 3'te yalnız Yazar rozeti; Sadık Okur Faz 4 verisi gelince.
- **Bölüm sonu sırası:** anket → sonraki bölüm kartı ya da CountdownCard → beğen/yorum/paylaş → yazar künyesi ve
  takip → (prömiyerse) PremiereChatEntry (`premiere` bayrağı arkasında yer tutucu). Önceki bölüm sessiz satır.
  Planlıysa alt çubuğun birincil aksiyonu "Hatırlat / Hatırlatıldı".
- **Sayılar:** Alt çubuk hikâye sayılarını gösterir (bugünkü gibi); bölüm sonundaki beğeni/yorum bölümündür
  (`chapterStats.likesCount` / `commentsCount`).
- **Anket kapandı hâli:** mevcut Akış `PollCard` sonuç görünümü. Anket sonraki bölüm yayınlanınca ya da en geç
  30 gün sonra kapanır.
- **"N kişi bekliyor" avatarları:** yalnız izleyicinin takip ettikleri arasından; yoksa avatarsız sayı.
- **Üst çubuk prömiyer işareti:** yalnız prömiyerin 1 saatlik süresinde ("Bölüm 12 / 12 · prömiyer").

## 7. Sunucu değişiklikleri (`server/feed`)

Sözleşme `docs/AKIS-API.md`'ye "Okuyucu (Faz 3)" bölümü olarak eklenir. Kimlik, hata gövdesi, hız sınırı
genel kuralları aynı.

| Uç | Kimlik | Açıklama |
|---|---|---|
| `GET /v1/songs/:trackId/youtube` | giriş | `200 { videoId }` · `202 { status: "queued" }` (kota doldu, ertesi gün) · `404 no_match`. Önbellekte yoksa: sunucu iTunes `lookup?id=` ile adı/sanatçıyı kendisi alır (istemcinin gönderdiğine güvenmez), kota varsa `search.list` (`type=video`, `videoEmbeddable=true`, en iyi aday: "Topic" kanalı / "official audio"; klip, canlı, cover, karaoke, lyric video en sonda; remix/slowed hiç), kaydeder. |
| `GET /v1/chapters/:chapterId/poll?storyId=` | misafir | `{ question, options:[{label, votes?}], totalVotes, closed, myVote, notify }`; oy vermeden yüzdeler dönmez. |
| `POST /v1/chapters/:chapterId/poll/vote` `{ option }` | giriş | tek oy, değişmez (`already_voted` 409, `poll_closed` 409) |
| `POST` / `DELETE /v1/chapters/:chapterId/poll/notify` | giriş | "Haber ver" |
| `PUT` / `DELETE /v1/chapters/:chapterId/poll` | yazar | Faz 4 editörü için; Faz 3'te test edilir, istemci kullanmaz |
| `GET /v1/stories/:storyId/next-chapter` | misafir | `{ chapterId, waiting, waitingAvatars:[≤3], reminded }`; `waiting < 3` ise sayı ve avatar dönmez; avatarlar yalnız çağıranın takip ettiklerinden (misafirde boş) |
| `POST` / `DELETE /v1/stories/:storyId/next-chapter/remind` | giriş | hatırlatma |
| `POST` / `DELETE /v1/presence/:storyId`, `GET /v1/presence?storyIds=` | giriş / misafir | §3 |

Sync ve işler:
- `sync/mappers.js`: hikâye aynasına `nextChapter` sütunları.
- Anket kapanışı: `new_chapter` olayı ya da günlük işte `created_at < now() - 30 gün` (hangisi önce). 30 gün
  kapanışında da `poll_result` izleyicilerine bildirim gider.
- `sync/events.js` `new_chapter` olayında: hikâyenin açık anketlerini kapatır (`closed_at`), `chapter_watchers`
  satırlarını (poll_result + yayınlanan bölümün reminder'ları) kişi başına **tek** bildirime (karar §10-13) indirip
  `lib/firestoreNotifier.js` ile yazar, satırları siler. Bildirim türleri: `chapter_reminder`, `poll_result`
  (push-worker ve istemci bildirim listesi bunları tanır; metinler Türkçe, 11 dil Faz 6).
- YouTube yenileme: günlük iş, `refreshed_at < now() - 25 gün` satırları 50'lik `videos.list` ile; silinmiş /
  gömülemez → `gone` ve ertesi gün yeniden arama kuyruğu. `queued` satırlar kota açılınca aranır. Kota sayacı
  `youtube_quota`'da atomik, sınır `YOUTUBE_DAILY_SEARCH_LIMIT` (varsayılan 100).
- Presence temizliği saatlik.
- Bayraklar: `FLAG_DEFAULTS`'a `chapterEnd`, `premiere`, `presence`, `selectionMenu` eklenir (hepsi kapalı).

Ambiyans dosyaları kod değişikliği istemez: görsel servisinin `/i` statik yolu (`DATA_DIR`) altına
`sounds/` klasörü → `https://blumaimg.d4tecompany.com/i/sounds/rain-v1.m4a`.

### Deploy zamanlaması (karar 7 Ara 2026, Samet)

Faz 3 PR'ları birleştikçe **deploy yapılmaz**; her parça ilk gerçekten gerektiği PR'da yayınlanır. Claude
raporlarında o PR'a gelene kadar deploy adımı önermez.

- **Firestore kuralları + indeksler** (PR 3.2'de yazıldı): paragraf yorumları gerçek veriye yazmaya başladığında
  (3.9-3.10). O zamana kadar `chapterExtras` yalnız bayrak açıkken okunur; bayraklar kapalı. Yayındaki kurallar
  yeni alt koleksiyonu tanımadığı için okuma varsayılan olarak reddedilir; istemci bunu boş ek sayar.
- **Sunucu** (003 göçü, okuyucu uçları, push-worker türleri): PR 3.8'de YouTube anahtarıyla tek seferde.
  `YOUTUBE_API_KEY` yokken saatlik işlerin YouTube adımları hiç kurulmaz, hata loglanmaz (test:
  `songs.test.js` › "saatlik işler, anahtarsız"); `/v1/songs/:id/youtube` 503 döner.
- **Hosting** (`yt-player.html`): PR 3.8.
- **Ambiyans dosyaları** (VPS `DATA_DIR/sounds/`): beş CC0 ses seçildi (18 Ara 2026, docs/LICENSES-AUDIO.md);
  yükleme ve doğrulama komutları docs/EAS-OTA.md › Ambiyans. Adları taşıyan OTA, dosyalar sunucuda değilse
  çıkmaz (`scripts/ota/check-ambience.cjs`). İndirme başarısızsa yer tutucu `assets/sounds/ambience-test.m4a`.

### Samet'in deploy adımları (Claude hiçbirini çalıştırmaz)

1. Google Cloud: YouTube Data API v3 anahtarı, VPS IP'siyle kısıtlı. Feed systemd birimine
   `YOUTUBE_API_KEY=…`, `YOUTUBE_DAILY_SEARCH_LIMIT=100`.
2. `server/feed/scripts/deploy.sh` (rsync, npm ci, `node migrate.js` ile 003, `systemctl restart
   bluma-feed-sync bluma-feed`) → `/health` kontrolü. YouTube ortam değişkenleri yalnız `bluma-feed` birimine.
3. `firebase deploy --only firestore:rules,firestore:indexes`.
4. `firebase deploy --only hosting` (`public/yt-player.html`).
5. Ambiyans: 5 `.m4a` dosyası (CC0 ya da kendi üretim) `DATA_DIR/sounds/` altına.
6. push-worker'a yeni bildirim türleri (rsync + restart).
7. Gizlilik politikası (Google Sites) güncellemesi (§9).
8. Preview build (PR 3.1 sonrası) ve en sonda `FEATURE_FLAGS` ile bayrakların açılması.

### 21 Aralık sonrası: push-worker (karar 10 Ara 2026, Samet)

20 Aralık Wrapped push'u bitene kadar push-worker'a dokunulmaz (rsync, cron, reconcile yok). 21 Aralık'tan
sonra, 3.10.2'nin VPS tarafı:

1. `server/push-worker/` rsync (yeni `paragraphCounters.js`, genişletilmiş `reconcile-counters.js`).
2. İlk koşu `reconcile-counters.js --paragraph-only --dry-run`; çıktı okunup onaylanınca yazan koşu
   (okuma rehberi: `server/push-worker/README.md`, "Paragraf yorum sayaçları").
3. `cron/install.sh` ile gece 04:45 `--paragraph-only` satırı. Servis yeniden başlatması gerekmez.
4. Yetim yanıt temizliği (PR #33): rsync'e `commentPrune.js` de girer. Tam koşu (`--paragraph-only`'siz)
   artık ana yorumu olmayan yanıtları beğeni alt koleksiyonuyla birlikte budar, `commentsCount`,
   `paragraphCommentsCount` ve `chapterStats.paragraphCounts`'u buna göre düşürür. Silme geri alınamaz:
   önce `reconcile-counters.js --dry-run`, `[budama] … (yetim yanıt (ana yorum yok))` satırları okunup
   onaylanınca yazan koşu. Bu yetimler 3.0.1'in paralel silmesinden kalır (ana yorum önce silinince
   başkasının beğendiği yanıtın silinmesi kuralda reddedilir); v4 onları listede zaten göstermez.
5. Bölüm yorum sayısı (PR 3.12): `chapterStats.commentsCount` gece koşusuna girdi. Rsync'e
   `paragraphCounters.js` ve `reconcile-counters.js` (ikisi de 3.12'de değişti) girer; başka dosya yok.
   İlk koşu `reconcile-counters.js --paragraph-only --dry-run`: 3.12'den önceki bütün kimlikli bölüm
   yorumları ilk kez sayıldığı için çok sayıda `[bölüm] … commentsCount: 0 → n` ve `(yok) →
   commentsCount n` satırı beklenir (okuma rehberi: `server/push-worker/README.md`, "Bölüm yorum
   sayaçları"). Onaydan sonra yazan koşu. Cron satırı 3. maddedekinin aynısı, ayrı satır gerekmez:
   `45 4 * * *  /opt/bluma-push-worker/cron/bluma-cron.sh reconcile-counters.js --paragraph-only`
   (`cron/crontab.example`'da zaten var; `cron/install.sh` ile kurulur). Gece kipi artık
   `commentsCount > 0` olan hikâyelerin bölüm kimlikli bütün yorumlarını okur (önceden yalnız paragraf
   yorumlarını); okuma sayısı bölüm yorumu sayısı kadardır. Firestore indeksi gerekmez (tek alanlı
   sorgular). O zamana kadar `chapterStats.commentsCount` yalnız 3.12 istemcisinin yazdığı yorumları
   sayar; `chapterEnd` bayrağı açılmadan önce bu koşunun yapılmış olması gerekir.

6. Okuyucu bildirimleri (PR 3.13): push-worker kodu 3.13'te değişmedi. `pushRepository.js`'teki
   `chapter_reminder` / `poll_result` → `storyNotifications` eşlemesi (3.3'te yazıldı) 1. maddedeki rsync ile
   canlıya çıkar; o zamana kadar bu iki tür "Hikâye bildirimleri" ayarı kapalı olana da push olarak gider
   (tür eşlemesi yoksa süzgeç uygulanmaz). Push metni sunucunun Türkçe başlığıdır; uygulama içi liste
   okuyanın dilinde (`data.i18n`). `pushRepository.js` servis başlarken yüklendiği için bu rsync'ten sonra
   `systemctl restart bluma-push-worker` gerekir (yalnız cron betikleri değişseydi gerekmezdi).

O zamana kadar paragraf sayaçlarındaki kaymalar (yarıda kalan yazım, 3.0.1'in tek sayaçlı silmesi) düzeltilmez;
istemci sıfırın altına düşmez ve ilk yorumda eksik `chapterStats`'ı kendisi oluşturur (efdd2ea).

## 8. PR listesi

Dal adları `v4/faz3-N-…`, hepsi `v4/native`'e. Her PR'da `npx tsc --noEmit`, `yarn lint`, `yarn test`,
`yarn deadcode`; sunucu PR'larında `server/feed` testleri. Her özellik bayrakla kapalı gelir.

| # | Kapsam | Bağımlılık | Cihazda test |
|---|---|---|---|
| **3.1** native | uitextview + yama (iOS), `bluma-selection-menu` (Android), MusicKit `playbackTime/duration/canPlay`, plist metni + 11 dil. Native testler ekranına seçim paneli (bir paragraf, dört madde, olay günlüğü). Ses oturumu yardımcısı (`mixWithOthers`) ve "Apple Music + ambiyans + YouTube WebView birlikte" denemesi. | — | Preview build: iPhone 11 + bir Android'de seçim, tutamaçlar, kaydırma çakışması, menü; Apple Music çalarken ambiyans karışıyor mu; YouTube WebView + ambiyans. **Sonuç spike notlarına yazılır; seçim menüsü tasarıma uymuyorsa burada durulup sorulur.** |
| **3.2** veri + demo | `ChapterExtras` tipi ve servisi, `nextChapter` okuma, `paragraphKey.ts` + testler, kurallar ve indeksler, bayraklar, `useReaderExtras` hook'u. **Okuyucu demo verisi** (aşağıda). | — | Native testler › "Okuyucu demo verisi" açıkken herhangi bir bölümde şarkı/ruh hali/anket/plan verisi görünüyor (henüz yer tutucu bileşenle). |
| **3.3** sunucu | `003_reader.sql`, uçlar, sync değişiklikleri, YouTube eşleştirme + kota + yenileme, presence, testler, `seed-reader-demo.js` (yerel dev-db). | — (3.2 ile paralel) | Yerel `dev-db.sh` + `EXPO_PUBLIC_FEED_API_URL` LAN adresi; `curl` ile uçlar; sahte YouTube yanıtıyla kota testi. |
| **3.4** okurken ayarları | Okuma Ayarları › Okurken grubu, tercih kalıcılığı. | 3.2 | Ayarları değiştir, uygulamayı kapat-aç, korunuyor. |
| **3.5** ambiyans | ses oturumu, ambiyans motoru (indirme, önbellek, döngü, seviyeler), SoundPanel, üst çubuk Ses butonu + nokta, MoodSuggestion. `ambience_play`. | 3.2, 3.4 | Demo verisiyle "Başlat"; iki ses karışıyor; bölüm değişince sürüyor; ekran kilitli/arka planda sürüyor, kilit ekranında oynatıcı yok. |
| **3.6** şarkı kartı | SongCard (okuyucu), ListeningPathSheet, Spotify'da aç, YouTube'a geçiş noktası (yer tutucu). `song_play`. | 3.2, 3.4 | Spotify yüklü/yüklü değil iki cihaz; ilk ▶'de sayfa bir kez. |
| **3.7** Apple Music | AppleMusicConnect, izin, abonelik/bölge yedeği, MusicBar (ilerleme, ambiyans sayacı, çubuklarla gizlenme). | 3.1 build, 3.5, 3.6 | Abone hesapla iPhone'da: çal, duraklat, ambiyansla birlikte, arka planda sürüyor; aboneliksiz hesapla yedek satır; izni reddet. |
| **3.8** YouTube | `yt-player.html`, YouTubeMusicArea dört hâli, arka planda duraklatma, `GET /songs/:id/youtube` istemcisi, 202/404 hâlleri. | 3.3, 3.6 | Yerel sunucuyla; uygulamayı arka plana al → durdu, dönüşte "Devam et"; geniş/kompakt; reklamlı video. Hosting deploy'u öncesi `baseUrl` yedeğiyle yerelde denenir. |
| **3.9** paragraf işaretleri | çapa eşleştirme, `paragraphCounts` okuma, işaret bileşeni (44×44), ayardan kapatma, yayın yolunda yeniden çapalama, eşik ölçüm betiği. | 3.2 | Demo bölümünde işaretler; başa paragraf ekleyip yayınla → işaretler doğru paragrafta. |
| **3.10** paragraf yorumları | ParagraphCommentsSheet (Popüler/Yeni, boş hâl, yaz, yanıtla, beğen), sayaç artışları, düşen yorumların bölüm yorumlarında görünmesi. | 3.9 | İki hesapla yorum; sayılar artıyor; yorum silince azalıyor. |
| **3.11** seçim menüsü | SelectionMenu (3.1 sonucuna göre JS katmanı ya da A1): Yorum yaz (seçili cümle alıntılı sayfa), Akış'ta paylaş (bölüme bağlı taslak + alıntı), Kopyala. Alıntı kartı Faz 3'te gizli. | 3.1 build, 3.10 | Seçim → üç aksiyon, iki platform. |
| **3.12** bölüm sonu | sıra, PollCard (okuyucu, oy/haber ver/kapandı = Akış sonuç görünümü), sonraki bölüm kartı, ChapterEndActions (bölüm sayıları), yazar künyesi + takip, `chapterStats.commentsCount` + `reconcile-counters.js`'e gecelik `commentsCount`/`paragraphCounts` yeniden hesabı. | 3.3 | Demo anketine oy; ikinci hesapla yüzdeler; "Haber ver". |
| **3.13** geri sayım + prömiyer | CountdownCard (okuyucu; Tur 1 bileşeni ortak), hatırlatma, alt çubuk birincil aksiyonu, PremiereChatEntry (`premiere` bayrağı; oda Faz 4). Yayında `chapter_reminder` / `poll_result` bildirimi. | 3.12 | Demo `nextChapter` ile; yerel sunucuda sahte yayın olayı → bildirim tek kez. |
| **3.14** şu an okuyor | okuyucu sinyal hook'u, LiveReadersBadge, hikâye sayfası / StoryRow / StoryCardFeature / Akış olay kartları. | 3.3 | Üç hesapla aynı hikâyeyi aç → 3. kişide sayı görünür; biri çıkınca 2 dk içinde kaybolur. |
| **3.15** metinler + kapanış (+ çevrimdışı bölüm durumu) | gizlilik metni, YouTube şartları satırı, iTunes atfı (ListeningPathSheet + Ayarlar › Hakkında), marka rozeti yer tutucuları, analitik listesinin son kontrolü, `docs/AKIS-API.md` güncel. | hepsi | — |

**Editörsüz test yolu (okuyucu demo verisi):**
- İstemci: gizli Native testler ekranına "Okuyucu demo verisi" anahtarı (yalnız `__DEV__` ve preview kanalı).
  Açıkken `useReaderExtras` her bölüme sabit bir paket döner: gerçek bir iTunes `trackId` (Apple Music'te ve
  YouTube'da bulunan), `mood: 'rain'`, `hasPoll: true`, 2 gün sonrasına prömiyerli `nextChapter`, sahte
  paragraf sayaçları. Firestore'a hiçbir şey yazmaz; anket ve hatırlatma sunucusuz da çalışsın diye bayraklı
  sahte istemci yanıtları.
- Sunucu (yerel): `server/feed/scripts/seed-reader-demo.js --story <id>` dev-db'ye anket, oylar, hatırlatmalar,
  presence satırları ekler (mevcut `seed-demo.js` deseni).
- Gerçek veri (isteğe bağlı): `@bluma_test` hikâyesine `chapterExtras` yazan Admin betiği; kuru çalıştırma
  varsayılan, **çalıştıran Samet** (canlı Firestore).

**Faz 4'e devredilen cihaz testi (3.13, 11 Ara 2026):**
- [ ] **Faz 4: yazar planlama ekranı gelince uçtan uca cihaz testi.** `stories.nextChapter`'ı yazan bir yazar
  arayüzü Faz 3'te yok; 3.13'ün cihaz testi demo veriyle geçti. Gerçek yol cihazda henüz denenmedi: yazar
  bölümü planlar (`nextChapter` yazılır) → okur geri sayımı görür, **Hatırlat**'a basar (sunucuda
  `chapter_watchers`) → push-worker zamanı gelince yayınlar → sync `new_chapter` olayı → okura **tek**
  `chapter_reminder` bildirimi (push + uygulama içi liste), "N kişi bekliyor" eşiği ve yazarın kendi
  hikâyesinde Hatırlat'ın çıkmaması. Yazan ekran Faz 4 kapsamında: PublishSheet "Şimdi · Planla"
  (`V4-BILESENLER.md` #47), ScheduledChapterRow (#48), "Planlı yayın sunucuda" (`V4-KODLAMA-PLANI.md` Faz 4).

## 9. Gizlilik politikası metin önerisi

> **YouTube.** Bluma, bölüm şarkılarını çalmak için YouTube API Hizmetleri'ni kullanır. Bir şarkıyı YouTube
> yoluyla dinlediğinde oynatıcı doğrudan YouTube tarafından sunulur; YouTube ve Google cihazından bilgi
> (ör. IP adresi, çerezler, izleme bilgisi) toplayabilir. Bu kullanım
> [YouTube Hizmet Şartları](https://www.youtube.com/t/terms)'na ve
> [Google Gizlilik Politikası](https://policies.google.com/privacy)'na tabidir. Şarkıyı uygun YouTube
> videosuyla eşleştirmek için sunucumuz YouTube Data API'ye yalnızca şarkının adını ve sanatçısını gönderir;
> senin hakkında bilgi gönderilmez. Eşleşen video kimlikleri en fazla 30 gün saklanır ve yenilenir. Bluma
> YouTube hesabına erişmez.
>
> **Apple Music.** Apple Music yolunu seçersen şarkı, Apple Music hesabınla doğrudan Apple tarafından çalınır.
> Bluma kitaplığına bir şey eklemez ve dinleme geçmişini saklamaz. Şarkı aramaları cihazından doğrudan
> Apple'ın iTunes Search hizmetine gider.
>
> **Spotify.** "Spotify'da aç" yalnızca Spotify uygulamasını ya da sitesini şarkının adıyla açar; Spotify'a
> bizden veri gitmez.
>
> **Şu an okuyor.** Okuyucu açıkken hangi hikâyeyi okuduğun, hikâyenin anlık okur sayısını hesaplamak için
> hesabınla birlikte dakikada bir sunucumuza gönderilir. Kimin okuduğu hiçbir kullanıcıya gösterilmez;
> 3'ten az okur varken sayı gösterilmez. Bu kayıtlar en geç 24 saat içinde silinir.

## 10. Kararlar (Samet, 7 Aralık 2026)

Açık soruların cevapları. Yukarıdaki bölümler bunlara göre güncellendi.

1. **Seçim menüsü:** tasarımdaki kendi katmanımız denenir; tutamaçları koruyarak yapılamazsa **A1** (sistem
   menüsüne maddeler). A1'e düşülürse PR 3.1 raporunda açıkça belirtilir.
2. **Alıntı kartı** maddesi Faz 3'te gizli.
3. **YouTube alanı** çubuklar gizlenince güvenli alanın hemen altına kayar; metnin üst boşluğu alan kadar artar,
   okuma yeri korunur. **8 Aralık'ta değişti → §10-20.**
4. **Ömür:** hikâye içinde bölümler arası şarkı ve ambiyans sürer; hikâyeden çıkınca ikisi fade-out ile durur.
   Arka planda Apple Music ve ambiyans sürer, YouTube durur. Sonraki bölümün farklı şarkısı varsa çalan biter,
   yenisi otomatik başlamaz.
5. **MoodSuggestion:** küçük ×; o bölümde bir daha çıkmaz, cihazda kalıcı.
6. **"Değiştir"** dinleme yolunu değiştirir.
7. **Android'de Apple Music** seçeneği gizli.
8. **Abonelik yoksa** kayıtlı yol YouTube'a geçer, tek satır not; ayarlardan geri alınır.
9. **Bölüm yorumlarında** yalnız paragrafı kaybolmuş paragraf yorumları alıntıyla görünür. Eski sürümün
   (hepsini düz gösterme) davranışı kabul.
10. **Sayılar:** alt çubuk hikâye sayıları (bugünkü gibi), bölüm sonu bölüm sayıları. `chapterStats.commentsCount`
    + `reconcile-counters.js` eklentisi.
11. **Rozet:** Faz 3'te yalnız Yazar rozeti.
12. **Anket** sonraki bölüm yayınlanınca ya da en geç 30 gün sonra kapanır. Kapandı hâli mevcut `PollCard` sonuç
    görünümüyle.
13. **Bildirim:** tek bildirim.
14. **Avatarlar** yalnız izleyicinin takip ettiklerinden; yoksa avatarsız sayı.
15. **PremiereChatEntry** `premiere` bayrağı arkasında yer tutucuyla.
16. **YouTube Hizmet Şartları** satırı ListeningPathSheet'te YouTube seçeneğinin altında.
17. **Marka rozetleri** Samet sağlayacak, şimdilik yer tutucu. "Provided courtesy of iTunes" ListeningPathSheet'in
    altına ve Ayarlar › Hakkında'ya küçük satır.
18. **LiveReadersBadge** Akış olay kartlarına da, PR 3.14'te.
19. **Prömiyer işareti** üst çubukta yalnız prömiyerin 1 saatlik süresinde.
20. **Tasarım farkı — YouTube alanı satır içi (Samet, 8 Aralık 2026, PR 3.8.2).** Panolardaki (YouTube-Kompakt /
    YouTube-Genis) "üst çubuğun altında sabit alan" bırakıldı. Alan bölümün başında, şarkı kartının altında,
    içerikle birlikte durur ve aşağı kaydırınca metin gibi yukarıda kalır. Oynatıcı ekrandan çıkınca altta
    Apple Music'teki MusicBar'ın aynısı belirir (kapak, ad, süre, ⏸/▶, ilerleme çizgisi, ambiyans sayacı),
    oynatıcı yeniden ekrana girince kaybolur. Çubuklar gizlenince bar da gizlenir, şarkı sürer. Bara ad / kapağa
    dokunmak okuyucuyu oynatıcıya kaydırır. Çalma her zaman görünür oynatıcıdan başlar. Arka plan kuralı aynı
    (durur, kilit ekranında kayıt yok, dönüşte "Devam et"). Bölüm değişince oynatıcı yeni bölümün başında
    durur; çalan şarkı aynıysa kaldığı yerden sürer (farklıysa §10-4: çalan biter, yenisi kartın ▶'iyle).
    Eşleştirmede Topic kanalı ve "Official Audio" öncelikli; klip, canlı kayıt, cover, karaoke ve lyric video
    elenmez, en sona düşer (`server/feed/lib/pickVideo.js`).

Ek: `reconcile-counters.js` gece `paragraphCounts`'u gerçek paragraf yorumlarından yeniden hesaplar (kural
sayacı ispat edemediği için şişirmeye karşı).

## 11. Analitik

`features/story/services/readerEvents.ts` (Akış'taki `feedEvents.ts` deseni, fire-and-forget, kişisel veri yok):

| Olay | Parametreler |
|---|---|
| `song_play` | `path` (apple_music · youtube · spotify), `story_id`, `chapter_id`, `src` (card · panel · music_bar) |
| `song_path_select` | `path`, `src` (first_play · settings · fallback) |
| `apple_music_auth` | `result` (authorized · denied · no_subscription · not_in_region) |
| `youtube_area` | `action` (expand · shrink · close · resume · open · skip · fallback), `result` (open: ok · queued · no_match · unplayable · error; skip: ok · unplayable; fallback: spotify · apple_music) |
| `ambience_play` | `sound`, `src` (mood · panel), `with_song` (0/1) |
| `mood_suggestion` | `action` (shown · start · dismiss), `mood` |
| `sound_panel_open` | `src` (top_bar · music_bar) |
| `paragraph_comments_open` | `story_id`, `chapter_id`, `count` |
| `paragraph_comment_create` | `src` (sheet · selection) |
| `selection_action` | `action` (quote_card · share_feed · comment · copy) |
| `chapter_poll_vote` / `chapter_poll_notify` | `story_id`, `chapter_id` |
| `chapter_end_next` | `src` (card · bottom_bar) |
| `reminder_set` | `src` (chapter_end · bottom_bar) (kodlama planındaki olay) |
| `premiere_join` | `src: chapter_end` (kodlama planındaki olay) |
| `chapter_share`, `author_follow` | `src: chapter_end` |

**Son kontrol (PR 3.15, 11 Ara 2026):** bütün olaylar kodda. `author_follow` ayrı olay değil, genel `follow`
olayı `src: chapter_end` ile (çift sayım olmasın). `apple_music_auth: authorized` her ▶'de sayılıyordu, oturum başına
bire indi. `song_play`'in `panel` / `music_bar` değerleri hiç gelmez (oralarda yalnız duraklat/sürdür var). Ayrıntı:
`docs/V4-FAZ3-KAPANIS.md`.

Başarı göstergeleri: şarkılı bölümlerde `song_play / bölüm açılışı`, yol dağılımı, ambiyanslı oturum oranı,
paragraf yorumu yazan okur yüzdesi, bölüm sonundan sonraki bölüme geçiş oranı.
