# Bluma v4 · Faz 4: Yazar tarafı ve prömiyer planı

11 Aralık 2026. Dal: `v4/native` (d26a91d üstüne). Takvim: **11 – 16 Aralık**, üç paralel şerit (Faz 3 bitti;
11 Ara Samet kararı, §8). 4.0n 28 Aralık build'ine, 4.14 21 Aralık sonrasına. Kaynaklar: `docs/V4-KODLAMA-PLANI.md` (Faz 4), `docs/V4-BILESENLER.md`
(#41-58), `docs/V4-FAZ3-PLANI.md` (Faz 4'e devredilenler), `docs/V4-FAZ3-KAPANIS.md`, `docs/V4-YAYIN-ONCESI.md`,
`docs/AKIS-API.md`, tasarım `design-refs/v4-tasarim/tur3-yazar/` (32 pano + `canvas.json` notları).

**Durum: onaylandı (11 Aralık 2026).** Açık soruların cevapları §12'de karar olarak işlendi ve yukarıdaki
bölümler onlara göre güncellendi. PR'lar §8 sırasıyla ilerler.

## 0. Verilmiş kararlar (değişmez)

1. **Planlı yayın sunucuda** (kodlama planı Faz 4). Planlanan bölümün metni yayın anına kadar okurların
   okuyabildiği hiçbir yere yazılmaz; yayını sunucu yapar. İstemciye güvenilmez; **eski sürümler (3.0.x) planlı
   bölümü yayın anından önce asla görmez** (`V4-YAYIN-ONCESI.md` 4.2).
2. **Prömiyer:** Akış'ta geri sayım, okur hatırlatması, yayından sonra **1 saat** canlı sohbet, sohbet yalnızca
   **bölümü bitirene** açık, "İlk okurlardan" rozeti **ilk 50** kişiye, yazara özet. Konfeti yok.
3. **Bildirim:** okura yayında **tek** bildirim (Faz 3 karar §10-13). Hatırlat diyen `chapter_reminder`, diğer
   takipçi/okur `new_chapter` alır; ikisi birden gitmez.
4. **Yazara Sor:** anonim seçenek yazara anonimdir, Bluma kimin sorduğunu bilir. Metin: "kural ihlallerinde ve
   yasal bir zorunluluk olduğunda". Yanıtlanmayan soru hiçbir yerde görünmez. Yanıt Akış'a ve profil
   Gönderiler'ine düşer.
5. **Sadık Okur:** hikâye başına en çok okuyan 5 kişi, gecelik iş, rozet yalnız o hikâyenin bağlamında
   (yorumlar, prömiyer sohbeti, ilgili Akış gönderileri).
6. **Kart ailesi:** yedi kart tek iskelet (`ShareCard9x16`), gradyan ve süs yok, üç zemin (kâğıt `#F8F7FC`,
   gece `#121116`, mor `#EEEAFB`). "Bin kişi olduk" kartı olduğu gibi kalır.
7. Akış/okuyucu altyapısı Faz 2-3'teki gibi: Postgres tek sahibi olduğu veride (`ALTYAPI` §2), Firestore
   kaynak olduğu veride; sayaçlar `increment()`, bildirim `await` edilmez, her özellik bayrakla kapalı gelir.
8. **Göçler yalnız ekleme:** `CREATE TABLE`, `ADD COLUMN`, `CREATE INDEX`. Mevcut CHECK'ler, sütunlar ve
   tablolar değiştirilmez, silinmez (yayındaki 3.0.x ve Faz 3 istemcileri aynı sunucuyu kullanıyor).
9. **Eski binary uyumu (11 Ara):** Faz 4'ün JS'i bugünkü binary'ye de OTA ile gider. Native isteyen tek parça
   PR 4.0n (tarih seçici + galeriye kaydetme), 28 Aralık build'ine girer. O binary'den önce: "Başka" gün/saat
   **gizli**, yalnız hazır çipler; "Kaydet" **paylaşım sayfasına düşer**. Karar native modülün çalışma anında
   var olup olmadığına göre verilir (sürüm numarasına göre değil).

## 1. Mevcut durum (v4/native, d26a91d)

Hazır olanlar, bu faz bunların üstüne kurulur:

- **Okur tarafı planlı yayın (Faz 3, 3.13):** `stories.nextChapter` okunuyor (`nextChapterStatus.ts`,
  `useChapterCountdown`), `CountdownCard`, `ReminderRow`, `PremiereChatEntry` yer tutucusu (`premiere` bayrağı).
  Sunucuda `GET /v1/stories/:id/next-chapter`, `POST|DELETE …/remind`, `chapter_watchers`, ayna sütunları
  `next_chapter_id/at/premiere`, `sync/events.js` `new_chapter` → `releaseChapter` (tek bildirim, deterministik
  kimlik). Kuralda `validNextChapter` var. **Yazan taraf yok**: `nextChapter`'ı yazan ekran ve bölümü yayınlayan
  sunucu işi bu faz.
- **Bölüm ekleri okur tarafı:** `stories/{id}/chapterExtras/{chapterId}` (song, mood, hasPoll, premiere),
  `validChapterExtras` kuralı, okuyucu bileşenleri. **Yazan editör yok.** Anket için `PUT|DELETE
  /v1/chapters/:chapterId/poll` Faz 3'te yazıldı ve test edildi, istemci kullanmıyor.
- **Yayın yolu:** `publishChapterDraft` (`features/story/services/chapterPublication.ts`): taslağın **bütün**
  bölümlerini tek transaction'da `chapters/{sıra}`'ya yazar, fazlasını siler, hikâye üstverisini
  (`chapterMetadata`, `chapterIdentityFields`) günceller; yeni bölüm duyurusunu istemci yapar
  (`announceStory`: takipçiler + `views.count ≥ MIN` okurlar). Taslak `draftChapters/` altında (yalnız yazar).
  Onay iOS `Alert`'i (`useComposerPublish.ts`).
- **Akış:** `PollEditor`, `SongSheet` (iTunes arama), `QuoteBlock`, `PostCard` ailesi, Teoriler ekranı
  (`app/story/[id]/theories.tsx`), profil Hikâyeler · Gönderiler sekmeleri.
- **Paylaşım:** `features/launch` (lansman, `react-native-view-shot` + `react-native-share`, Instagram Story),
  `features/milestone` ("Bin kişi olduk"), `features/celebration` (poster/rozet).
- **Şu an okuyor** (`features/presence`), canlı.
- **Sunucunun Firestore'a yazma yetkisi:** `server/feed/lib/firestoreNotifier.js` Admin SDK'yı (sync ile aynı
  servis hesabı) kullanıyor; Akış servisi Firestore'a push-worker olmadan yazabiliyor (§7'de önemli).

Henüz olmayanlar: Tur 3'ün bütün yazar bileşenleri, prömiyer odası, Yazara Sor, Sadık Okur, dönüm noktası
kartları, `ShareCard9x16`. Kodda soru/yanıt (`QuestionBlock`) kartı da yok (Tur 1'deydi, Faz 2'de yapılmadı).

Bilinen engel: `stories/{id}/views/{uid}.count` kuralda **en çok 3** (`firestore.rules` `views`). Kodlama
planının "Sadık Okur `views.count` üzerinden" maddesi bu yüzden çalışmaz; yerine §2 `chapter_finishes`.

## 2. Veri modeli

### İlke: neresi, neden

| Veri | Yer | Neden |
|---|---|---|
| Planlanan bölümün metni | **Firestore** `stories/{id}/scheduledChapters/{chapterId}` (yalnız yazar) | Bölüm metni Firestore'da yaşıyor; okur kuralı `chapters/`'ta olduğu için ayrı alt koleksiyon okurlara ve eski editöre görünmez (aşağıda). |
| Plan künyesi (zaman, prömiyer) | **Firestore** `stories.nextChapter` (Faz 3'te tanımlı) | Okur tarafı zaten bunu okuyor. Ayna sütunları sunucunun yayın işine kuyruk olur. |
| Bölüm ekleri (şarkı, ruh hali, anket var mı, prömiyer) | **Firestore** `chapterExtras` (Faz 3'te tanımlı) | Faz 3 kararı. Editör yazar; `premiere` alanını sunucu yayında yazar. |
| Ek aynası (soundtrack listesi için) | **Postgres** `chapter_extras_mirror` | Hikâye sayfasının "Soundtrack"ı bütün bölümlerin şarkısını ister; Firestore'da bölüm başına bir okuma olurdu. Sync `chapterExtras` collection group'unu yansıtır. |
| Anket soru/seçenek | **Postgres** `chapter_polls` (Faz 3) + `reveal_next` sütunu | Faz 3 kararı. |
| Bölümü bitirme kaydı | **Postgres** `chapter_finishes` | Prömiyer sohbet kapısı, İlk okurlar sırası, Sadık Okur sıralaması ve prömiyer özeti aynı kayıttan. Firestore'da her bitişe yazma olurdu; `views.count` 3'te kesiliyor. |
| Prömiyer odası, mesajlar, İlk okurlar | **Postgres** | Kodlama planı §2: prömiyer sohbeti Postgres'in. 4 sn yoklama Firestore'da okuma faturası olurdu. |
| Kapanan sohbetin mesajları | **Firestore** `comments` (sunucu taşır) | Tasarım: "mesajlar bölüm yorumlarına taşınır". Yanıt/beğeni/şikâyet orada hazır. |
| Sorular, soru kutusu ayarları | **Postgres** | Kodlama planı §2: Yazara Sor Postgres'in. Anonimlik sunucu tarafında korunur (asker kimliği istemciye hiç dönmez). |
| Soru-Cevap gönderisi | **Postgres** `posts` + yeni `question_id` sütunu | Akış kartı; `kind` CHECK'ine dokunmadan (karar 8). |
| Sadık Okurlar, rozetler | **Postgres** `loyal_readers`, `reader_badges` | Gecelik iş `chapter_finishes`'tan hesaplar; rozet okuması Akış uçlarıyla birlikte. |
| Dönüm noktası tespiti | **Postgres** ayna farkı → Firestore bildirimi | Sync zaten hikâye/kullanıcı aynasını farklıyor (`diffStory`). |
| Hikâye bildirimlerini kapatma | **Firestore** `users/{uid}/storyMutes/{storyId}` + Postgres aynası | İstemci yazdığı bildirimler (yeni bölüm) de süzülmeli; push-worker Firestore'u okuyor, Akış servisi aynayı. |

### Neden `scheduledChapters` ayrı koleksiyon

`draftChapters` eski editörde de açılıyor ve eski `publishDraft` taslaktaki **bütün** bölümleri yayınlıyor.
Planlı bölüm taslakta kalsaydı, yazar 3.0.x'te başka bir bölümü düzeltip "Yayınla" dediğinde planlı bölüm
de zamansız yayına girerdi. Bu yüzden planlanan bölüm planlama anında `draftChapters`'tan **çıkarılır** ve
`scheduledChapters/{chapterId}`'ye taşınır:

- Eski editör onu hiç görmez; yaptığı yayın planlı bölüme dokunmaz (yazmadığı koleksiyon).
- Yeni editör bölüm listesinde `draftChapters` + `scheduledChapters`'ı birleştirir; planlı bölüm sonda,
  "Planlandı · Cuma 21:00" rozetiyle, salt okunur değil (düzenleme `scheduledChapters`'a yazar).
- Yeni editörün yayın yolu `chapters/`'a yalnız taslağı yazar (bugünkü `writeChapterSnapshot` fazlayı
  sildiği için planlı bölüm `chapters/`'ta hiç olmamalı; olmayacak).

Kural sınırı: **tek planlı bölüm**, o da **taslağın sonuna eklenen yeni bölüm**. Yayındaki bir bölümün
düzenlemesi planlanmaz (bugünkü gibi hemen yayınlanır).

### Firestore

**`stories/{storyId}/scheduledChapters/{chapterId}`** (yeni)

```ts
type ScheduledChapter = {
  sourceId: string;          // = chapterId (kalıcı kimlik)
  title: string;
  content: string;           // `\n§§\n` içermez (tek bölüm)
  wordCount: number;
  publishAt: Timestamp;      // stories.nextChapter.publishAt ile aynı (sunucu ikisini karşılaştırır)
  premiere: boolean;
  updatedAt: Timestamp;
};
```

**`stories/{storyId}`.nextChapter** (Faz 3 şekli, değişmiyor): `{ chapterId, number, title, publishAt, premiere }`.
`number` görüntü içindir; sunucu yayında gerçek sırayı yeniden hesaplar.

**`stories/{storyId}/chapterExtras/{chapterId}`**: Faz 3 şekli. Editör `song`, `mood`, `hasPoll` yazar;
`premiere: { startsAt }` alanını **yalnız sunucu** yazar (yayın anında). Kural yazarın `premiere` yazmasına
bugün izin veriyor; bu PR'da yazar yolundan çıkarılır (istemci kendi bölümünü "prömiyer" gösteremesin).

**`users/{uid}/storyMutes/{storyId}`** (yeni): `{ createdAt }`. Yalnız sahibi okur/yazar.

### firestore.rules taslağı

```
// stories/{storyId} içinde
match /scheduledChapters/{chapterId} {
  allow read, delete: if isStoryAuthor();
  allow create, update: if isStoryAuthor() && !onBannedDevice()
    && request.resource.data.keys().hasOnly(['sourceId', 'title', 'content', 'wordCount',
         'publishAt', 'premiere', 'updatedAt'])
    && request.resource.data.sourceId == chapterId
    && request.resource.data.content is string && request.resource.data.content.size() <= 200000
    && request.resource.data.publishAt is timestamp
    && request.resource.data.publishAt > request.time + duration.value(10, 'm')
    && request.resource.data.publishAt < request.time + duration.value(31, 'd')
    && request.resource.data.premiere is bool;
}

// Hikâye güncellemesi: nextChapter yalnız eşleşen planlı bölüm varken ya da null'a
function validNextChapterWrite(storyId) {
  let value = request.resource.data.get('nextChapter', null);
  return value == null
    || (validNextChapter(value)
        && existsAfter(/databases/$(database)/documents/stories/$(storyId)/scheduledChapters/$(value.chapterId)));
}

// chapterExtras: yazar yolundan 'premiere' çıkar (yalnız Admin SDK yazar)
// validChapterExtras(data): ... && !('premiere' in data.diff(resource == null ? {} : resource.data).affectedKeys())

// users/{userId} içinde
match /storyMutes/{storyId} {
  allow read, write: if isOwner(userId);
}
```

Testler: `scripts/tests/scheduledChapters.rules.test.cjs` (okur okuyamaz, başka yazar yazamaz, geçmiş zaman
reddedilir, `nextChapter` planlı doküman olmadan reddedilir, yazar `premiere` yazamaz) +
`legacyClient301.rules.test.cjs`'e "3.0.1 editörü yayınlar, `nextChapter`'a dokunmaz" yolu.

Deploy: `firebase deploy --only firestore:rules` (Samet), **PR 4.7 canlıya çıkmadan önce**. `firestore.indexes.json`
değişmez (yeni sorgu yok: sunucu planlı bölümleri Postgres aynasından bulur).

### Postgres (`server/feed/migrations/004_author.sql`, `005_premiere.sql`, `007_questions.sql`)

Hepsi yalnız ekleme. Göç başına bir sunucu PR'ı (§8). `006` Faz 3 şarkı düzeltmesinin
(`006_song_candidates.sql`, YouTube yedek adayları, 12 Ara); Yazara Sor bu yüzden `007`.

```sql
-- 004_author.sql ------------------------------------------------------------
-- Bölüm bitişi: okuyucu bölüm sonuna gelince (ChapterEnd görünür) POST /finish.
CREATE TABLE chapter_finishes (
  story_id          text NOT NULL,
  chapter_id        text NOT NULL,
  user_id           text NOT NULL,
  first_finished_at timestamptz NOT NULL DEFAULT now(),
  last_finished_at  timestamptz NOT NULL DEFAULT now(),
  finish_count      integer NOT NULL DEFAULT 1,      -- yeniden okuma ("2 kez"); 6 saatte en çok +1
  PRIMARY KEY (chapter_id, user_id)
);
CREATE INDEX chapter_finishes_story_idx ON chapter_finishes (story_id, user_id);

-- Planlı yayın günlüğü: sunucu işinin ne yaptığı (tekrar yayın koruması + destek)
CREATE TABLE scheduled_releases (
  chapter_id   text PRIMARY KEY,
  story_id     text NOT NULL,
  publish_at   timestamptz NOT NULL,
  premiere     boolean NOT NULL,
  status       text NOT NULL CHECK (status IN ('published', 'skipped', 'failed')),
  detail       text,
  attempts     smallint NOT NULL DEFAULT 1,
  done_at      timestamptz NOT NULL DEFAULT now()
);

-- chapterExtras aynası (soundtrack, prömiyer)
CREATE TABLE chapter_extras_mirror (
  chapter_id  text PRIMARY KEY,
  story_id    text NOT NULL,
  song        jsonb,                -- { trackId, title, artist, artworkUrl, durationMs, appleMusicUrl }
  mood        text,
  has_poll    boolean NOT NULL DEFAULT false,
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX chapter_extras_story_idx ON chapter_extras_mirror (story_id) WHERE song IS NOT NULL;

-- Anket: "Sonucu sonraki bölümde açıkla" (açıksa oy verenler otomatik "Haber ver")
ALTER TABLE chapter_polls ADD COLUMN reveal_next boolean NOT NULL DEFAULT true;

-- Hikâye bildirimlerini kapatma aynası (users/{uid}/storyMutes)
CREATE TABLE story_mutes (
  user_id    text NOT NULL,
  story_id   text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (story_id, user_id)
);

-- Sadık Okurlar (gecelik) ve rozetler
CREATE TABLE loyal_readers (
  story_id     text NOT NULL,
  user_id      text NOT NULL,
  rank         smallint NOT NULL CHECK (rank BETWEEN 1 AND 5),
  chapters     integer NOT NULL,     -- farklı bitirilen bölüm
  rereads      integer NOT NULL,     -- toplam finish_count - chapters
  since        timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (story_id, user_id)
);
CREATE TABLE reader_badges (
  user_id     text NOT NULL,
  kind        text NOT NULL CHECK (kind IN ('loyal_reader', 'first_reader')),
  story_id    text NOT NULL,
  chapter_id  text NOT NULL DEFAULT '',   -- first_reader için; loyal_reader'da ''
  rank        smallint,
  awarded_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, kind, story_id, chapter_id)
);
-- Dönüm noktaları: aynı eşik iki kez kutlanmaz
CREATE TABLE milestones_reached (
  subject_id text NOT NULL,              -- hikâye ya da kullanıcı
  kind       text NOT NULL CHECK (kind IN ('story_readers', 'followers', 'chapters')),
  threshold  integer NOT NULL,
  reached_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (subject_id, kind, threshold)
);

-- 005_premiere.sql ----------------------------------------------------------
CREATE TABLE premieres (
  chapter_id     text PRIMARY KEY,
  story_id       text NOT NULL,
  author_id      text NOT NULL,
  starts_at      timestamptz NOT NULL,
  ends_at        timestamptz NOT NULL,          -- starts_at + 1 saat
  reminded       integer NOT NULL DEFAULT 0,    -- yayında Hatırlat diyen sayısı (özet "38/42")
  closed_at      timestamptz,                   -- kapanış işi bitti
  moved_at       timestamptz,                   -- mesajlar yorumlara taşındı
  summary        jsonb                          -- kapanışta dondurulan özet
);
CREATE INDEX premieres_open_idx ON premieres (ends_at) WHERE closed_at IS NULL;
CREATE TABLE premiere_reminded (               -- releaseChapter satırları silmeden önce kopya
  chapter_id text NOT NULL REFERENCES premieres ON DELETE CASCADE,
  user_id    text NOT NULL,
  PRIMARY KEY (chapter_id, user_id)
);
CREATE TABLE premiere_messages (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  chapter_id    text NOT NULL REFERENCES premieres ON DELETE CASCADE,
  user_id       text NOT NULL,
  body          text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
  quote_text    text CHECK (char_length(quote_text) <= 300),   -- seçimden "sohbete alıntı"
  paragraph_key text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz
);
CREATE INDEX premiere_messages_room_idx ON premiere_messages (chapter_id, id);
CREATE TABLE premiere_first_readers (
  chapter_id  text NOT NULL REFERENCES premieres ON DELETE CASCADE,
  user_id     text NOT NULL,
  rank        smallint NOT NULL CHECK (rank BETWEEN 1 AND 50),
  PRIMARY KEY (chapter_id, user_id),
  UNIQUE (chapter_id, rank)
);
CREATE TABLE premiere_reports (
  message_id  bigint NOT NULL REFERENCES premiere_messages ON DELETE CASCADE,
  reporter_id text NOT NULL,
  reason      text NOT NULL,
  status      text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'removed', 'dismissed')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id, reporter_id)
);

-- 007_questions.sql ---------------------------------------------------------
CREATE TABLE question_settings (
  user_id          text PRIMARY KEY,
  enabled          boolean NOT NULL,
  allow_anonymous  boolean NOT NULL DEFAULT false,   -- karar §12-10: anonim soru varsayılan KAPALI
  followers_only   boolean NOT NULL DEFAULT false,
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE questions (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  recipient_id  text NOT NULL,
  asker_id      text,                           -- anonimde de saklanır; istemciye hiç dönmez. NULL: soran hesabını sildi
  anonymous     boolean NOT NULL,
  body          text NOT NULL CHECK (char_length(body) <= 300),   -- uç 1-300 ister; saklama işi boşaltır
  status        text NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending', 'answered', 'deleted', 'removed')),
  answer_post_id bigint REFERENCES posts (id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  resolved_at   timestamptz
);
CREATE INDEX questions_inbox_idx ON questions (recipient_id, status, created_at DESC);
CREATE INDEX questions_asker_idx ON questions (asker_id, created_at);
CREATE INDEX questions_answer_idx ON questions (answer_post_id) WHERE answer_post_id IS NOT NULL;
ALTER TABLE posts ADD COLUMN question_id bigint REFERENCES questions (id);
CREATE UNIQUE INDEX posts_question_idx ON posts (question_id) WHERE question_id IS NOT NULL;
CREATE TABLE question_reports (
  question_id bigint NOT NULL REFERENCES questions ON DELETE CASCADE,
  reporter_id text NOT NULL,                     -- yalnız alıcı şikâyet edebilir
  reason      text NOT NULL,
  note        text CHECK (char_length(note) <= 300),
  status      text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'removed', 'dismissed')),
  resolved_by text,
  resolved_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (question_id, reporter_id)
);
CREATE INDEX question_reports_status_idx ON question_reports (status, created_at);
```

Neden `reports`'a eklenmedi: `reports.post_id NOT NULL` ve `UNIQUE (reporter_id, post_id)`; soru ve sohbet
mesajı gönderi değil, CHECK'i gevşetmek karar 8'e aykırı. Moderasyon ekranı (`app/admin/reports.tsx`) üç
kaynağı tek listede birleştirir (PR 4.12).

**Hesap silme** (`services/accountPurge.js`, PR 3.16): yeni tablolardaki bütün satırlar kullanıcıyla silinir
(`chapter_finishes`, `loyal_readers`, `reader_badges`, `premiere_messages`, `premiere_first_readers`,
`premiere_reminded`, `premiere_reports`, `questions` (iki yönde), `question_settings`, `question_reports`,
`story_mutes`). **`chapter_finishes` bu listede zorunlu (karar §12-5)** ve PR 4.2'de eklenir, tablo ilk
satırı yazılmadan önce. Firestore'a taşınmış prömiyer mesajları zaten yorum olarak mevcut hesap silme yolundan geçer.
`V4-YAYIN-ONCESI.md` "Doğrulama sorgusu"na bu tablolar eklenir (PR 4.13).

## 3. Planlı yayın (sunucuda)

### Akış

1. **Planla (yazar, istemci):** PublishSheet › Planla › "Cuma 21:00'de yayınla". Tek Firestore batch:
   `scheduledChapters/{id}` yazılır, `draftChapters/{sıra}` o bölümden arındırılır (`_meta` güncellenir),
   `stories.nextChapter` yazılır. `chapterExtras` (şarkı/ruh hali/anket) editörde zaten yazılmıştı.
2. **Okur görür (Faz 3 hazır):** sync `next_chapter_*` sütunlarını yansıtır; hikâye sayfasında
   NextChapterBanner, okuyucuda CountdownCard, Akış'ta geri sayım kartı, Hatırlat.
3. **Yayın (sunucu, `server/feed/services/scheduledPublish.js`):** API sürecinde **dakikalık** iş
   (`jobs.js`'e `startMinuteJobs`; saatlik iş aynı kalır):
   ```sql
   SELECT id FROM stories WHERE next_chapter_at <= now() AND next_chapter_id IS NOT NULL
     AND next_chapter_id NOT IN (SELECT chapter_id FROM scheduled_releases WHERE status = 'published')
   ```
   Her hikâye için Admin SDK transaction'ı:
   - `stories/{id}` ve `scheduledChapters/{chapterId}` okunur. `nextChapter.chapterId` eşleşmiyor ya da planlı
     doküman yoksa (yazar iptal etti / şimdi yayınladı) → `skipped`, dokunma.
   - `publishAt` Firestore'da da geldi mi (ayna gecikmesine karşı ikinci kontrol). Gelmediyse bekle.
   - `chapters/{n}` (n = bugünkü `chaptersCount`) yazılır (`sourceId`, `title`, `content`, `order`,
     `wordCount`, `updatedAt`); hikâyeye `chapterTitles`, `chapterWordCounts`, `chaptersCount`, `isBook`,
     `readingTime`, `chapterIds`, `chapterHashes`, `lastNotifiedChapterCount`, `nextChapter: null`, `updatedAt`.
     Hesaplar istemcinin `chapterMetadata` / `chapterIdentityFields`'ının JS kopyası
     (`server/feed/lib/chapterMeta.js`), eşitliği `__tests__/chapterMetaPort.test.ts` denetler
     (`paragraphKeyPort` deseni).
   - `draftChapters/{n}` ve `_meta` de aynı bölümle güncellenir (yeni editör açınca bölüm "Yayında" görünür,
     eski editör de görür).
   - `scheduledChapters/{chapterId}` silinir. Prömiyerse `chapterExtras/{chapterId}.premiere = { startsAt }`.
   - Commit'ten sonra `scheduled_releases` satırı. Transaction hata verirse `failed` + `attempts`; 3 denemeden
     sonra yazara `schedule_failed` bildirimi ve `alert.js` deseninde uyarı. Bölüm taslağa geri dönmez (yazar
     menüden "Şimdi yayınla" der).
4. **Bildirimler:** sync `chapters_count` artışını görür → mevcut `new_chapter` olayı → `releaseChapter`
   (anketler kapanır, Hatırlat diyenlere `chapter_reminder`). **Yeni:** planlı yayında yazarın istemcisi
   orada olmadığı için `announceStory`'nin sunucu karşılığı (`services/chapterAnnounce.js`): takipçiler
   (ayna `follows`) + `views.count ≥ MIN_READER_VIEWS` okurlar (Admin sorgusu, en çok `MAX_READER_RECIPIENTS`);
   Hatırlat bildirimi alanlar, `story_mutes`'takiler ve engelliler çıkarılır; `new_chapter` türü, deterministik
   kimlik (`newChapter_<chapterId>_<uid>`). Hemen yayında duyuru bugünkü gibi istemcide kalır.
5. **Prömiyer:** yayınla aynı anda `premieres` satırı (`ends_at = starts_at + 1 saat`), `premiere_reminded`'a
   `releaseChapter`'ın sildiği hatırlatma satırlarının kopyası. Takipçilere giden bildirimin metni
   "Prömiyer başladı" olur (`premiere_started` türü, aynı tek-bildirim kuralı).

### Yazar işlemleri (Stüdyo › planlı bölüm menüsü)

| İşlem | İstemci | Sunucu etkisi |
|---|---|---|
| Zamanı değiştir | `scheduledChapters.publishAt` + `nextChapter.publishAt` (batch) | ayna güncellenir; Hatırlat satırları kalır (aynı `chapterId`) |
| Prömiyeri aç/kapa | iki dokümanda `premiere` | aynı |
| Şimdi yayınla | `POST /v1/scheduled/:chapterId/publish-now` (4.7 düzeltmesi; istemci duyurusu YOK) | dakikalık işin transaction'ı ve `chapterAnnounce`'u, plan zamanı beklenmeden: Hatırlat diyene tek `chapter_reminder`, susturana yok. Prömiyer açıksa oda bu andan başlar (`premieres` satırını sync açar: `nextChapter.premiere` true iken sayı arttıysa). Stüdyo menüsü ve editördeki PublishSheet aynı uca gider (editör önce taslağı kaydeder); yalnız planlı bölüm yayına girer, taslaktaki diğer değişiklikler taslakta kalır |
| Planı iptal et | `scheduledChapters` → `draftChapters` sonuna geri; `nextChapter: null` | sync: `next_chapter_id` boşaldı, sayı artmadı → `chapter_postponed` bildirimi Hatırlat diyenlere, satırlar silinir |

Yarış: sunucu işi ile "Şimdi yayınla"/"İptal" aynı saniyede olursa ikisi de transaction'da
`scheduledChapters` dokümanının varlığına bakar; biri kazanır, öteki `skipped`/istemcide "Bölüm az önce
yayınlandı" hatası.

### Sınırlar

- `publishAt`: en erken şimdi + 15 dk (kural 10 dk, saat kayması payı), en geç 30 gün. Hikâye başına tek planlı
  bölüm. İlk bölüm (hikâye hiç yayında değilken) **planlanamaz** (Faz 4'te yok; §12-9).
- Saat dilimi: çipler cihaz saatinde, kayıt UTC `Timestamp`. Geri sayım sunucu saatiyle (`useServerNow`, Faz 3).
- Gecikme: dakikalık iş + sync → bölüm en geç ~90 sn içinde okurda; prömiyer sohbeti `starts_at` = gerçek
  yayın anı (planlanan an değil).
- Sunucu kapalıysa planlı bölüm bekler; servis açılınca ilk turda yayınlanır (geç kalan yayın). `/health`'e
  "gecikmiş planlı bölüm sayısı" eklenir; >0 ve 10 dk'dan eskiyse uyarı.

## 4. Prömiyer odası

- **Kapı:** odayı açmak `GET /v1/premieres/:chapterId` ile; okur `chapter_finishes`'ta o bölüm için satırı
  yoksa `{ locked: true, readersInRoom, progress? }` (ilerleme yüzdesi istemcide, okuma ilerlemesinden). Yazar
  her zaman girer. Misafir giremez (GuestGate).
- **Bitirme sinyali:** okuyucu bölüm sonuna (`ChapterEnd` görünür, metnin son %5'i) gelince
  `POST /v1/chapters/:chapterId/finish` (fire-and-forget; aynı oturumda bölüm başına bir kez). Sunucu
  bölümün yayında olduğunu (`chapter_ids` içinde) doğrular. Yanıt prömiyer penceresindeyse
  `{ firstReaderRank }` (1-50) döner → İlk okurlar sayfası. Sıra `premiere_first_readers`'a
  `INSERT … SELECT count(*)+1` ile, oda başına `pg_advisory_xact_lock` altında.
- **Mesajlar:** `GET /v1/premieres/:chapterId/messages?after=<id>` oda açıkken **4 sn'de bir** (kodlama planı
  "Canlılık"); ilk açılışta son 50. `POST …/messages` `{ body, quoteText?, paragraphKey? }`: kullanıcı başına
  3 sn'de 1, dakikada 15. Mesajda yazar rozeti (`author_id`) ve Sadık Okur rozeti (`loyal_readers`) sunucudan
  işaretli gelir. **Herkes kendi mesajını silebilir** (oda açıkken; silinen mesaj yorumlara taşınmaz); yazar
  odadaki her mesajı silebilir; şikâyet `premiere_reports`. Oda açıkken giriş alanının üstünde sabit, açık
  uyarı: **"Sohbet bitince mesajlar bölümün yorumlarına taşınır."** (karar §12-4)
  Engel: yazarla engelli okur odaya giremez; okurlar arası engel mesaj listesinde süzülür.
- **Sayılar:** "64 kişi bölümü bitirip burada" = son 2 dk'da mesaj listesini yoklayanlar (bellekte, 15 sn
  önbellek, 3 altı gösterilmez — presence deseni). Tasarım notu: "Sayılar birkaç saniye gecikmeli".
- **Kapanış (dakikalık iş):** `ends_at <= now()` ve `closed_at IS NULL` → oda salt okunur (`closed_at`),
  özet dondurulur (`summary` jsonb), mesajlar Firestore'a taşınır (karar §12-4: yazar adına
  tek kök yorum "Prömiyer sohbeti · 212 mesaj" ve mesajlar onun yanıtları, `premiereMessageId` alanıyla,
  bildirimsiz — karar §12-4; `chapterStats.commentsCount` ve `stories.commentsCount` `increment()` ile), `moved_at`. Yazara
  `premiere_summary` bildirimi. Taşıma yarıda kalırsa kaldığı `premiereMessageId`'den sürer (deterministik
  yorum kimliği `premiere_<mesajId>`).
- **Özet** (`GET /v1/premieres/:chapterId/summary`, yalnız yazar): ilk saatte bitiren okur
  (`chapter_finishes.first_finished_at < ends_at`), sohbet mesajı, bölüm yorumu (Firestore
  `chapterStats.commentsCount` — istemci okur, sunucu değil), Hatırlatan geldi
  (`premiere_reminded ∩ chapter_finishes` / `premieres.reminded`), en çok konuşulan an (en yüksek
  `paragraphCounts` — istemci — ve sohbette aynı `paragraph_key`'li mesaj sayısı), anket (mevcut uç), İlk okurlar
  (5 avatar + sayı). Birincil aksiyon "Akış'ta teşekkür et": Akış oluşturma ekranı, bölüm bağlı ve İlk okurlar
  etiketli taslakla.

## 5. Yazara Sor

- **Giriş:** profilde istatistiklerin altında `QuestionBoxEntry` ("Mert'e soru sor · 14 soruyu yanıtladı ·
  anonim sorabilirsin"). Soru kutusu kapalıysa, soran engelliyse ya da "yalnız takipçiler" açık ve soran takip
  etmiyorsa satır **hiç görünmez** (kapalı hâli görünmezlik). Kendi profilinde görünmez; yerine Stüdyo'da ve
  profil taşma menüsünde "Gelen sorular · 6 yanıt bekliyor".
- **Varsayılan (karar §12-10):** en az bir yayınlanmış hikâyesi olan yazarda kutu **açık**, anonim soru
  **kapalı**, yalnız takipçiler kapalı. Ayar satırı yoksa bu varsayılanlar geçerli (`question_settings`'e satır
  yazmadan). Şikâyet ve engelleme **ilk günden** (4.10'un parçası, sonraya kalmaz).
- **AskSheet:** 300 karakter, "Adımı gizle" (yazar `allow_anonymous` kapalıysa anahtar yok), dürüstlük metni
  tasarımdaki gibi. `POST /v1/users/:id/questions` → `201`; hız sınırı kullanıcı başına alıcıya günde 5, toplam
  günde 20. Metin Akış'ın mevcut metin denetiminden (`lib/text.js`) geçer.
- **Gelen sorular** (yalnız yazar): Yanıt bekleyen · Yanıtlanan sekmeleri, `GET /v1/questions/inbox?status=`.
  Anonim soruda avatar yerine "?", ad "Anonim okur"; **sunucu `asker` alanını anonimde hiç doldurmaz**.
  Satır: Yanıtla · Sil · taşma (Şikâyet et; soran anonim değilse Engelle — engelleme mevcut Firestore yolu).
- **Yanıtla:** Akış oluşturma ekranının dili, 500 karakter, ekler kapalı (görsel/GIF/şarkı/anket/bölüm bağı).
  `POST /v1/questions/:id/answer { body }` tek transaction'da `posts` satırı (`question_id`) + soru `answered`.
  Kart Akış'ta ve profil Gönderiler'de `QuestionBlock` + yanıt; "Sen de Mert'e sor" girişi. Soran kişiye
  `question_answered` bildirimi (anonimde de; bildirim alıcının kendisine). Yanıt silinirse soru da görünmez
  olur (`answer_post_id` `SET NULL`, soru `deleted`).
- **Bildirimler:** yazara `question_received` — **gönderen kimliği bildirim dokümanına yazılmaz** (anonim
  olmasa da tek tip; ad metinde yalnız adlı soruda). Günde en çok 3 bildirim, fazlası "N yeni soru" olarak
  birleşir (deterministik kimlik `questions_<uid>_<gün>`).
- **Ayarlar:** `GET|PUT /v1/me/question-settings`. Tur 3 sayfası (Gelen sorular › dişli). Ayarlar › Gizlilik
  satırları Faz 5 (Tur 4).
- **Soru-Cevap paylaş:** `ShareScreen` + Soru-Cevap kartı (Instagram Story birincil, Kaydet, Mesajla gönder).

## 6. Bileşenler ve davranış (Tur 3 → kod)

Klasörler: editör ve stüdyo `features/story/components/studio/` (ekler `studio/attachments/`, yayın
`studio/publish/`), hikâye sayfası `features/story/components/preview/` ve `info/`, prömiyer `features/premiere/`,
soru kutusu `features/questions/`, sadık okur `features/loyal/`, kart ailesi ve kutlama `features/sharecards/`
(lansman ve milestone buradan çizer). Sunucu istemcileri feature'ın `services/`'inde, Akış'taki `feedApi` deseni.

### 1 · Editör ekleri

- **ChapterAttachments (#41):** araç çubuğuna tek "Ekler" hapı, sayaç (0-3); başlığın altında ek şeridi
  ("Gece Treni · Kuzey Sesi", "Ruh hali: Yağmur") metni bölmeden, dokununca AttachmentsSheet. Beş mevcut buton
  yerinde. Kimliği çözülemeyen (`resolveChapterId` null, eski içerik) bölümde hap gizli.
- **AttachmentsSheet (#42):** üç satır, dolu "Değiştir" / boş "Ekle"; kaldırma her ekin kendi sayfasında.
- **SongPicker (#43):** Akış `SongSheet`'inin araması ve satırı ortak bileşene çıkar (`features/song/` ya da
  `components/ui` molekülü; Akış oluşturma da kullanır). Üstte "Okur böyle görecek" önizlemesi (okuyucu
  SongCard), seçili satır "Seçildi", "Şarkıyı kaldır" hata renginde ikincil. Yazım `chapterExtras.song`
  (`storefront` cihaz bölgesi).
- **PollEditor (#44):** Akış `PollEditor`'ı ortak; soru + 2-4 seçenek, "Sonucu sonraki bölümde açıkla"
  (`reveal_next`). Kaydet → `PUT /v1/chapters/:id/poll` (Faz 3 ucu; yalnız `reveal_next` alanı eklenir) +
  `chapterExtras.hasPoll`. Bölüm yayındaysa (`chapter_ids` içinde) sunucu seçenek değişimini `409 poll_locked`
  ile reddeder; editör seçenekleri kilitli gösterir, soru metni de kilitli.
- **MoodPicker (#45):** altı karo (`ChoiceTile`), "Dinle" ambiyans motoruyla önizler (`ambience` bayrağından
  bağımsız; yer tutucu ses Samet'in dosyaları gelene kadar).
- **PollPreviewBlock (#46):** editörde son paragraftan sonra kesikli çerçeveli, düzenlenemez blok; "Düzenle"
  PollEditor'ı açar. Metne yazılmaz (`content`'e girmez).
- Ekler bölüm kimliğine bağlı ve **hemen** yazılır (taslak kaydından bağımsız); bölüm silinirse editör
  `chapterExtras`'ı ve anketi siler (`DELETE /poll`), Faz 3 planı "bölüm silinirken editör siler".

### 2 · Yayınlama ve planlama

- **PublishSheet (#47)** iOS `Alert` onayının yerine (`useComposerPublish`). Künye ("12. Bölüm: Üçüncü Durak ·
  Son Tren · 1.842 kelime · 9 dk · 3 ek"), dolu SegmentedControl "Şimdi yayınla · Planla", "42 takipçin ve 128
  okurun haber alır" (takipçi: kullanıcı dokümanı sayacı; okur: `views` `count ≥ MIN` için Firestore `count()`
  toplama sorgusu, sayfa açılışında bir kez), içerik uyarısı satırı (mevcut `contentWarnings` alanı, hikâye
  bilgisi sayfasına gider), alt not. **İlk yayın:** başlık "Hikâyeni yayınla"; tür ya da kapak eksikse sayfa
  içinde sorar (bugünkü `needsStoryInfo` uyarısının yerine), Planla sekmesi yok.
  - **Planla:** gün çipleri (Bugün · Yarın · sonraki 3 gün), saat çipleri (19-22, en sık seçilen akşamlar önde;
    sıralama cihazda yazarın son seçimlerinden), "Başka" → sistem tarih/saat seçicisi (§12-2; native modül
    yoksa — 28 Aralık öncesi binary — "Başka" çipi hiç çizilmez, karar 9), altta düz cümle
    "Cuma 4 Aralık, 21:00 · 2 gün 4 saat sonra", "Prömiyer yap" anahtarı **varsayılan açık**, birincil buton
    zamanı tekrar eder ("Cuma 21:00'de yayınla"). Planlanan bölüm yalnız taslağın son ve yeni bölümüyse
    Planla etkin; değilse sekmede tek satır açıklama.
  - Yayından sonra bugünkü "Lansman yap" akışı korunur (ilk yayın), "Yayınlandı" `Alert`'i PublishSheet'in
    kapanış hâli olur.
- **ScheduledChapterRow (#48):** Stüdyo bölüm listesinde yayında · planlandı · taslak; planlıda "Planlandı ·
  Cuma 21:00" rozeti ve "Prömiyer · 42 kişi bekliyor" (Faz 3 `next-chapter` ucu; 3 altında "Prömiyer"
  yalnız). Hikâye kartında "1 planlı" işareti.
- **Planlı bölüm menüsü:** Zamanı değiştir (PublishSheet Planla hâliyle) · Prömiyer anahtarı (alt metin
  "42 kişi hatırlatma kurdu") · Şimdi yayınla ("Hatırlatma kuranlara hemen haber gider") · Planı iptal et (hata
  rengi, "Bölüm taslağa döner. Bekleyenlere “ertelendi” bildirimi gider."). Ayrıntı §3.
- Stüdyo üstünde **"Gelen sorular · 6 soru yanıt bekliyor"** girişi (`questions` bayrağı).

### 3 · Prömiyer

- **NextChapterBanner (#49):** hikâye sayfası künyesinin altında: "Prömiyer · Cuma 21:00 / 12. Bölüm: Üçüncü
  Durak / 2 gün 4 sa kaldı · 42 kişi bekliyor / Hatırlat". Bekleyen < 3 ise "İlk haberdar olanlardan ol".
  Normal plan (prömiyersiz) varyantı aynı, "Prömiyer" etiketi yok. Künyede "8 kişi şu an okuyor"
  (`LiveReadersBadge`, Faz 3). Faz 3'ün `CountdownCard` saat ve Hatırlat mantığı ortak hook'tan.
- **PremiereRoom (#50):** açık · kilitli · kapandı. Mesajlar yorum satırı (baloncuk değil), yazar satırı yumuşak
  mor zemin + Yazar rozeti, Sadık Okur rozeti, seçimden gelen alıntı serif blok. Sağ üstte kalan süre, sessiz
  yeşil nokta (nabız yok). Yeni mesajlar altta; kullanıcı yukarıdaysa "8 yeni mesaj" hapı (Akış `NewPostsPill`
  dili). Liste `FlatList` `inverted`, satırlar `React.memo`. Yoklama hook'u (`usePremiereMessages`) ekran
  odaktayken ve uygulama ön plandayken; arka planda durur. Klavye `useKeyboardLift`.
  - Kilitli: "Bölümü bitir, sohbete katıl", neden, "%62 okudun", Okumaya devam et, kapanış saati.
  - Kapandı: salt okunur, "Sohbet kapandı · 1 saatte 212 mesaj", "Bölüm yorumlarına git".
  - Giriş: Faz 3'ün `PremiereChatEntry`'si (bölüm sonu), okuyucu üst çubuğu "· prömiyer" işareti, Akış
    "Prömiyer başladı" olay kartı, bildirim.
- **İlk okurlardan (Ilk-Okurlar):** prömiyerde bölümü bitiren ilk 50'ye bölüm sonunda küçük alt sayfa, okuyucu
  paletinde: kart önizlemesi, "Instagram'da paylaş", "Sohbete katıl". Rozet profilde (`reader_badges`).
- **PremiereSummary (#51):** §4. Yükleniyor · dolu. "Paylaş" (sağ üst) özet kartı değil, Akış'ta teşekkür taslağı.

### 4 · Yazara Sor

QuestionBoxEntry (#52), AskSheet (#53) + Gönderildi onayı ("Sorun Mert'e ulaştı…", Tamam), QuestionInboxRow (#54),
Soru-Yanıtla ekranı, Soru kutusu ayarları sayfası, Soru-Cevap paylaş. Akış kartına `QuestionBlock` (Tur 1 #16;
anonim · adlı). Davranış §5.

### 5 · Hikâye sayfası ve Sadık Okur

- Bölüm listesinin üstünde üç bölüm başlığı + liste (kart değil):
  - **Soundtrack:** `GET /v1/stories/:id/soundtrack` (ayna). Satıra dokunuş o bölümü okuyucuda şarkı kartında
    açar; "Hepsini çal" Faz 4'te yok (karar §12-8).
  - **Sadık Okurlar (LoyalReadersRow #55):** 5 avatar, bal halkası, "En çok okuyan 5 kişi. Sen 9. sıradasın."
    (listede değilsen; listedeysen "Sen de listedesin"). "Tümü" → Sadık Okurlar ekranı.
  - **Teoriler:** en çok beğenilen teori + "Tüm teorileri gör (okuduğun yere kadar açık)" (mevcut Teoriler).
- **Taşma menüsü:** "Bu hikâyenin bildirimlerini kapat" anahtarı (alt metin "Yeni bölüm ve prömiyer haberleri
  gelmez"), Hikâyeyi paylaş, Kitaplığa ekle, Şikâyet et.
- **Sadık Okurlar ekranı:** ilk 5 (sıra, "12 bölüm · 2 kez"), açıklama metni (rozet nerede görünür), altta
  "Sen 9. sıradasın · 3 bölüm daha okursan listeye girebilirsin · Oku". Motive eder, utandırmaz: 20. sıranın
  altında sıra numarası yerine yalnız "Okudukça listeye yaklaşırsın".
- **Sadık Okur oldun (CelebrationScreen #57):** `loyal_reader` bildirimine dokununca; "Bin kişi olduk"
  düzeni, Sadık Okur kartı, Story'de paylaş · Kaydet.
- **Yazar istatistikleri:** Okunma · Farklı okur · Yorum, Sadık okurların + "Teşekkür et" (Akış taslağı,
  okurlar etiketli). Tasarımdaki "+86 Takipçi · bu hikâyeden" için kaynak yok (takip, hikâyeyle ilişkilendirilmiyor);
  Faz 4'te bu hücre gösterilmez.
- **LoyalReaderBadge (#13):** hikâyenin yorumlarında, paragraf yorumlarında (Faz 3 karar §10-11'in devamı),
  prömiyer sohbetinde, hikâyeye bağlı Akış gönderilerinde. İstemci `GET /v1/stories/:id/loyal-readers`'ı hikâye
  başına bir kez alır (store'da, gecelik değiştiği için 1 saat geçerli).

### 6 · Dönüm noktaları ve kart ailesi

- **ShareCard9x16 (#56):** tek iskelet: çiçek + "bluma" üstte, tür etiketi sağda, ince iç çerçeve, ortada
  içerik, altta "Bluma'da oku". Üç zemin. Varyantlar: lansman, dönüm noktası (okur · takipçi · bölüm), Sadık Okur,
  İlk okurlardan, Soru-Cevap. Tur 4 alıntı kartı aynı aileye katılacak (Faz 5).
- **ShareScreen (#58):** kapat, başlık, önizleme, "Instagram Story'de Paylaş" birincil, Kaydet · Mesaj ikincil,
  bağlantı panoya notu. Lansmanda Story · Gönderi (4:5) seçimi korunur.
- **Lansman kartı:** `BookLaunchArtwork` köşe süsleri kalkar, ailenin iskeletine geçer ("Şimdi Bluma'da ·
  Gizem", serif başlık, "Mert'in kaleminden", tek satır tanıtım, "Şimdi okumaya başla"). Ekran aynı.
- **Dönüm noktası kutlaması:** uygulama içi kutlama + 9:16 kart, "İlk bölümü yayınladığın günden bu yana 41
  gün geçti". Tetik: sync eşik geçişini görünce `milestone` bildirimi (deterministik, `milestones_reached`);
  dokununca CelebrationScreen. Eşikler (karar §12-7): hikâye okuru **10 · 50 · 100 · 500 · 1.000**, takipçi
  **10 · 50 · 100 · 500**, yayınlanan bölüm **10 · 25 · 50 · 100**. "Okur" = farklı okur (`views` doküman sayısı).
  Faz 4'ten önce geçilmiş eşikler kutlanmaz: ilk eşitlemede `milestones_reached` sessizce doldurulur.

## 7. Sunucu değişiklikleri (`server/feed`)

Sözleşme `docs/AKIS-API.md`'ye "Yazar (Faz 4)" bölümü. Kimlik, hata gövdesi, hız sınırı genel kuralları aynı.

| Uç | Kimlik | Açıklama |
|---|---|---|
| `POST /v1/chapters/:chapterId/finish` `{ storyId }` | giriş | bitiş kaydı; prömiyerde `{ firstReaderRank }` |
| `GET /v1/stories/:storyId/soundtrack` | misafir | `{ songs:[{ chapterId, number, song }] }`, yayındaki bölümler, sırayla |
| `GET /v1/stories/:storyId/loyal-readers` | misafir | `{ readers:[{ user, rank, chapters, rereads }], me?: { rank, toGo } }`; `me` yalnız girişte, sıra ≤ 20 ise |
| `PUT /v1/chapters/:chapterId/poll` | yazar | Faz 3 ucu + `revealNext`; yayındaki bölümde `409 poll_locked` |
| `GET /v1/premieres/:chapterId` | giriş | `{ state: open/locked/closed, startsAt, endsAt, inRoom, messageCount }` |
| `GET` / `POST /v1/premieres/:chapterId/messages` | giriş (bitirmiş) | §4 |
| `DELETE /v1/premieres/:chapterId/messages/:id` | sahibi / yazar | |
| `POST /v1/premieres/:chapterId/messages/:id/report` | giriş | `premiere_reports` |
| `GET /v1/premieres/:chapterId/summary` | yazar | §4 |
| `POST /v1/users/:userId/questions` `{ body, anonymous }` | giriş | `403 questions_closed` · `403 followers_only` · `403 anonymous_disabled` |
| `GET /v1/users/:userId/question-box` | misafir | `{ open, allowAnonymous, answered }` (kapalıysa `open:false`, başka alan yok) |
| `GET /v1/questions/inbox?status=pending\|answered&cursor=` | giriş | yalnız alıcı |
| `POST /v1/questions/:id/answer` `{ body }` | alıcı | gönderi + `question_answered` |
| `DELETE /v1/questions/:id` | alıcı | `deleted` |
| `POST /v1/questions/:id/report` `{ reason }` | alıcı | `question_reports` |
| `GET` / `PUT /v1/me/question-settings` | giriş | |
| `GET /v1/users/:userId/badges` | misafir | `{ badges:[{ kind, story, chapterId?, rank }] }` (profil) |
| Admin: `GET /v1/admin/reports` genişler | admin | gönderi + soru + sohbet şikâyetleri tek liste |

Sync ve işler:
- `sync/mirrorSource.js`: yeni kaynaklar `chapterExtras` (collection group → `chapter_extras_mirror`) ve
  `storyMutes` (collection group → `story_mutes`). İlk tam eşitlemede olay üretilmez (mevcut ilke).
- `sync/events.js` `diffStory`: (a) `next_chapter_id` boşaldı ve sayı artmadı → `chapter_postponed`;
  (b) sayı arttı ve önceki satırda `next_chapter_premiere` → `premieres` satırı + `premiere_reminded`
  (`releaseChapter`'dan önce); (c) eşik geçişleri → `milestone` (hikâye okuru, bölüm sayısı; takipçi
  `users` aynasında).
- Dakikalık iş (`jobs.js` `startMinuteJobs`): planlı yayın (§3), prömiyer kapanışı ve taşıma (§4). **Planlı yayın
  adımı `scheduledPublish` bayrağına bağlı** (sunucunun `FEATURE_FLAGS`'ı): bayrak kapalıyken iş hiçbir planlı
  bölümü yayınlamaz, yalnız `/health` gecikme sayacını günceller. Acil kapatma budur; bayrak yeniden açılınca
  zamanı geçmiş bölümler ilk turda yayınlanır.
- Gecelik iş (03:30, API süreci): Sadık Okurlar (`chapter_finishes` → hikâye başına ilk 5; en az 3 bölüm
  bitirmiş, yazar ve engelliler hariç; gizli hesaplar ve "Sadık Okur listelerinde görün" kapalı olanlar hariç;
  **yetişkin hikâyelerde (`is_adult`) liste hiç hesaplanmaz**, uç boş döner, hikâye sayfasında bölüm yok — karar §12-6), yeni girenlere `loyal_reader` bildirimi ve
  `reader_badges`; listeden düşenin rozeti `loyal_readers`'tan kalkar (rozet tablosunda iz kalır, profilde
  "eski Sadık Okur" gösterilmez). Silinmiş/pending sorular 30 gün sonra temizlenir (`deleted`/`removed`
  gövdeleri boşaltılır).
- Bildirim türleri (Firestore `notifications`, `lib/firestoreNotifier.js` + `readerNotices.js` deseni,
  deterministik kimlik, Türkçe yazılı metin + `data.i18n`): `new_chapter` (sunucu duyurusu), `premiere_started`,
  `chapter_postponed`, `premiere_summary`, `schedule_failed`, `question_received`, `question_answered`,
  `loyal_reader`, `milestone`. İstemci bildirim listesi ve derin bağlantılar PR'larında.
- Bayraklar (`FLAG_DEFAULTS`, hepsi kapalı): `chapterAttachments`, `publishSheet`, `scheduledPublish`,
  `premiere` (var; oda bunun arkasında), `questions`, `loyalReaders`, `milestones`, `shareCards`.
- Ortak kod: istemcinin `chapterMetadata`/`chapterIdentityFields`/`wordCount`/`readingMinutes` JS kopyası
  `lib/chapterMeta.js` + eşitlik testi.

### push-worker (21 Aralık'tan önce dokunulmaz)

Faz 4'ün **çalışması** push-worker'a bağlı değil: bildirimler Firestore'a Akış servisinden yazılır, yayındaki
push-worker her bildirim dokümanını bugünkü gibi push'a çevirir. 21 Aralık sonrası rsync'e girecek **ayrı**
iş (PR 4.14):
- `pushRepository.js` tür eşlemesi: `premiere_started`, `chapter_postponed`, `new_chapter` (sunucu) →
  `storyNotifications`; `question_received`, `question_answered` → yeni `questionNotifications` (yoksa
  `socialNotifications`); `loyal_reader`, `milestone`, `premiere_summary`, `schedule_failed` → süzgeçsiz.
- Hikâye bildirimini kapatma süzgeci: `new_chapter`, `story_published`, `chapter_reminder`, `premiere_started`,
  `chapter_postponed` push'u `users/{uid}/storyMutes/{storyId}` varsa gönderilmez (istemcinin yazdığı
  duyurular için de geçerli olan tek yer).
- **Kategori boşluğu (4.12b denetimi, 17 Aralık 2026):** bugün `CATEGORY_FIELD` yalnız `new_chapter`,
  `chapter_reminder`, `poll_result`'ı kapsıyor. `loyal_reader`, `milestone`, `premiere_summary`,
  `schedule_failed`, `report_resolved` ve diğer v4 türleri için ayar yok: yalnız genel `pushNotifications`
  ile susturulur, hikâye bildirimini kapatan da alır. Yukarıdaki "süzgeçsiz" eşleme bu boşluğu bırakıyor;
  4.14'te bu türlere de bir kategori (yeni ya da var olan) verilip verilmeyeceği kararlaştırılacak.
- **`announce.js --locale` filtresi v4'te YOK (17 Aralık 2026):** canlıdaki `announce.js`'te var (Wrapped push
  dil filtresi, `release/3.0.2` 11c3189 + dil sayımı 0aa2024: dil `userPushTokens.language`, yoksa
  `users/{uid}/private/account.signupLanguage`; dili bilinmeyen dahil edilir ve ayrıca sayılır).
  `v4/native`'deki `server/push-worker/announce.js` bu filtreyi taşımıyor. 4.14'te push-worker v4'ten
  rsync edilmeden **önce** filtre v4'e taşınmalı; yoksa rsync canlıdaki filtreyi siler ve `--locale` ile
  çalıştırılan bir duyuru sessizce herkese gider. (v4 istemcisi token'a `language` yazıyor; filtre taşınınca
  v4 kullanıcılarında da çalışır.)
- O zamana kadar: yeni türler kullanıcının bildirim ayarına bakılmadan push olur (Faz 3 risk 2 ile aynı durum);
  susturulan hikâyenin **istemci** duyurusu push olarak gelir (uygulama içi listede istemci süzer).

### Deploy zamanlaması

**Her gün tek akşam penceresi** (karar 11 Ara): o gün birleşen sunucu göçü/deploy'u, Firestore kuralları ve OTA
birlikte, tek seferde. Gün içinde deploy yok. Sıra hep: sunucu (göç + restart + `/health`) → kurallar → OTA.
Göçler sırayla canlıya çıkar, atlama yok: 004 (Cuma, 4.2) → 005 (Cmt, 4.8) → 006 (`006_song_candidates`, şarkı yedeği, 12 Ara) → 007 (4.10 sunucu, `007_questions`) → 008 (4.11 sunucu, `008_loyal`).
- 004 + planlı yayın işi (bayrak kapalı) + sync kaynakları: Cuma 11 Ara akşamı.
- Firestore kuralları (4.1): Cuma 11 Ara akşamı, 4.1 birleşmişse; değilse ilk akşam.
- `scheduledPublish` bayrağı ilk kez Pazar 13 Ara akşamı, 4.7 cihaz testinden sonra (test hesabıyla).
- push-worker: 21 Aralık sonrası, `V4-YAYIN-ONCESI.md` §2'nin rsync'iyle birlikte ya da ayrı (PR 4.14).
- push-worker: 21 Aralık sonrası, `V4-YAYIN-ONCESI.md` §2'nin rsync'iyle birlikte ya da ayrı (PR 4.14).

### Samet'in deploy adımları (Claude hiçbirini çalıştırmaz)

1. `server/feed/scripts/deploy.sh origin/v4/native` (rsync, `npm ci`, `node migrate.js` ile 004/005/006/007/008,
   `systemctl restart bluma-feed-sync bluma-feed`) → `/health`.
2. `firebase deploy --only firestore:rules`.
3. (4.11 için, isteğe bağlı) Sadık Okur geçmişi: `server/feed/scripts/backfill-finishes.js --dry-run` →
   onay → yazan koşu (§12-5).
4. 21 Aralık sonrası: push-worker rsync + `systemctl restart bluma-push-worker` (PR 4.14).
5. Bayrakların açılması (`FEATURE_FLAGS`), §8 sırasıyla.

## 8. PR listesi

Dal adları `v4/faz4-N-…`, hepsi `v4/native`'e. Her PR'da `npx tsc --noEmit`, `yarn lint`, `yarn test`,
`yarn deadcode`; sunucu PR'larında `server/feed` testleri (`dev-db.sh`). Her özellik bayrakla kapalı gelir.
**Teslim** sütunu: *OTA* = JS, 28 Aralık binary'sine OTA ile gider · *Native* = yeni binary ister ·
*Sunucu* = VPS deploy ister · *push-worker* = 21 Aralık sonrası.

| # | Kapsam | Bağımlılık | Teslim | Cihazda test |
|---|---|---|---|---|
| **4.0n** | **Native hazırlık (28 Aralık build'ine):** `@react-native-community/datetimepicker` ve `expo-media-library` paketleri + config plugin + izin metinleri 11 dil; JS'teki kullanım PR 4.4 ve 4.7'de, 4.1'in `nativeCapabilities.ts`'i üzerinden. Native testler ekranında iki deneme satırı. (Karar §12-2a, §12-3a) | — (27 Ara'ya kadar; JS'i kullanan PR'lar beklemez) | **Native** → 28 Ara listesine (`V4-KODLAMA-PLANI.md` §5) | Preview build'de tarih seçici iki platformda açılıyor; görsel galeriye kaydediliyor (iOS ekleme izni, Android 13+) |
| **4.1** | Veri + kurallar: `ScheduledChapter` tipi ve servisi, editörde `draftChapters`+`scheduledChapters` birleştirme, `nextChapter` yazımı, `chapterExtras` yazımı, `storyMutes`, kural değişiklikleri ve testleri, bayraklar, `nativeCapabilities.ts` (`hasDateTimePicker()`, `hasMediaLibrary()`: native modül çalışma anında var mı; bugünkü binary'de ikisi de false), **yazar demo verisi** (Native testler › "Yazar demo verisi": sahte bekleyen sayısı, oda, soru kutusu); legacy kural testine "3.0.1 editörü planlı bölümlü hikâyede yayın + otomatik kayıt" | — | OTA + kurallar | Demo açıkken Stüdyo'da sahte planlı bölüm görünüyor; simülatörde geçince birleşir |
| **4.2** | Sunucu A (`004_author.sql`): `chapterMeta.js` + eşitlik testi, planlı yayın dakikalık işi, `chapterAnnounce.js`, `chapter_postponed`, finish ucu, soundtrack, `chapter_extras` ve `storyMutes` aynası, anket `reveal_next`/`poll_locked`, `/health` gecikme sayacı, `accountPurge` eklemeleri, `seed-author-demo.js`; dakikalık iş `scheduledPublish` bayrağına bağlı (acil kapatma); eski sürümle araya bölüm girerse `n` ve `nextChapter.number` güncellenir | — (4.1 ile paralel) | **Sunucu** | Yerel dev-db + Firestore emülatörü: planla → 1 dk içinde `chapters/`'a yazıldı, `nextChapter` null, iptal → `chapter_postponed`; eski 3.0.1 editör yolu planlı bölüme dokunmuyor (kural testi) |
| **4.3** | Editör ekleri: ChapterAttachments, AttachmentsSheet, SongPicker (Akış `SongSheet` ortaklaştırma), PollEditor (Akış ortak), MoodPicker, PollPreviewBlock | 4.1 | OTA | Ek ekle → okuyucuda görünüyor (Faz 3 bileşenleri); yayından sonra anket seçenekleri kilitli |
| **4.4** | Kart ailesi: `ShareCard9x16`, `ShareScreen`, `CelebrationScreen`, lansman kartının geçişi, Kaydet (4.0n'e göre) | — | OTA (Kaydet: modül varsa galeriye, yoksa paylaşım sayfasına düşer — karar 9) | Bugünkü binary'de Kaydet → paylaşım sayfası; lansman Story/Gönderi, Instagram Story yapıştırma. Galeriye kayıt 28 Ara build'inde ayrıca |
| **4.5** | PublishSheet · Şimdi: Alert yerine, ilk yayın varyantı, kitle sayısı, içerik uyarısı, yayın sonrası akış | 4.1 | OTA | İlk yayın (tür/kapak eksik), sonraki bölüm, iptal; eski "Lansman yap" akışı |
| **4.6** | Hikâye sayfası: NextChapterBanner, şu an okuyor künyesi, taşma menüsü + bildirimleri kapat, Soundtrack, Teoriler bölümü | 4.1, 4.2 | OTA | Demo plan + gerçek plan; susturulan hikâyenin bildirimi listede yok |
| **4.7** | **Planla + Stüdyo:** PublishSheet Planla (çipler, "Başka", prömiyer anahtarı), ScheduledChapterRow, planlı bölüm menüsü (değiştir/prömiyer/şimdi/iptal). **Faz 3 devri: 3.13 Hatırlat uçtan uca cihaz testi** (`V4-YAYIN-ONCESI.md` 4.1, 4.2) bu PR'ın kabulü | 4.2 (deploy), 4.5, kural deploy'u | OTA — **bugünkü binary'de "Başka" gizli, yalnız hazır çipler**; seçici 28 Ara binary'siyle kendiliğinden görünür | İki cihaz (bugünkü binary): yazar planlar (5 dk sonrası) → okur geri sayım + Hatırlat → sunucu yayınlar → okura TEK `chapter_reminder`, takipçiye `new_chapter`; prömiyerli ve prömiyersiz iki tur; iptal → "ertelendi"; 3.0.x cihazda planlı bölüm yayın anına kadar görünmüyor, yazar 3.0.x'te başka bölüm yayınlayınca da görünmüyor |
| **4.8** | Sunucu B (`005_premiere.sql`): oda uçları, kapı, mesajlar, sayılar, kapanış + Firestore'a taşıma, özet, İlk okurlar, `premiere_started`/`premiere_summary`, şikâyet | 4.2 | **Sunucu** | Yerel: sahte prömiyer, 50+ sahte bitiş (sıra çakışmıyor), kapanış taşıması yarıda kesilip sürdürülüyor |
| **4.9** | Prömiyer istemcisi: PremiereRoom (açık/kilitli/kapandı), bitiş sinyali, PremiereChatEntry gerçek, İlk okurlar sayfası, üst çubuk işareti, PremiereSummary, "Akış'ta teşekkür et" | 4.7, 4.8, 4.4 | OTA | Üç hesap: biri bitirmeden kilitli, iki hesap konuşuyor, 4 sn gecikme; 1 saat sonra (sunucuda kısaltılmış süreyle) kapandı + yorumlarda; yazarda özet |
| **4.10** | Yazara Sor: **sunucu kısmı** (`007_questions.sql`, uçlar, bildirimler, admin listesi; Sunucu şeridi) + **istemci** (Yazar şeridi) (QuestionBoxEntry, AskSheet, Gönderildi, Gelen sorular, Yanıtla, ayarlar, Akış `QuestionBlock`, Stüdyo girişi, Soru-Cevap paylaş) | 4.2, 4.4 | **Sunucu** + OTA | İki hesap: anonim ve adlı soru, yazarda "?" ve ad; yanıt Akış'ta ve profilde; soran bildirim alıyor; kapalı kutu görünmüyor; şikâyet admin listesinde; engellenen kişi soru gönderemiyor; anonim anahtarı varsayılan kapalı (yalnız yazar açınca görünüyor); yazar bildiriminde gönderen kimliği yok (Firestore konsolu) |
| **4.11** | Sadık Okur: **sunucu kısmı** gecelik iş, uç, `loyal_reader` bildirimi, rozetler ucu, `backfill-finishes.js` (Sunucu şeridi); **istemci** (Okur şeridi) LoyalReadersRow, Sadık Okurlar ekranı, Sadık Okur oldun, rozetin yorum/paragraf/sohbet/Akış'ta görünmesi, Yazar istatistikleri, profil rozetleri, Ayarlar › Gizlilik › "Sadık Okur listelerinde görün" (`users/{uid}.showInLoyalReaders`, sync aynası); yetişkin hikâyede liste yok; `backfill-finishes.js` (§12-5) | 4.2, 4.4, 4.9 (sohbette rozet) | **Sunucu** + OTA | Yerel: gece işini elle koştur → sıra; gizli hesap ve yetişkin hikâye listede yok; demo hesabıyla rozet yorumda görünüyor |
| **4.12** | Dönüm noktaları: **sunucu kısmı** sync eşik tespiti, `milestone` bildirimi, admin şikâyet listesi birleştirmesi (Sunucu şeridi); **istemci** kutlama ekranı + 3 kart (Okur şeridi) (gönderi + soru + sohbet) | 4.4, 4.2 | **Sunucu** + OTA | Yerel: eşiği geçir (seed) → tek bildirim, ikinci kez yok |
| **4.13** | Metinler + kapanış: gizlilik metni (§10), `AKIS-API.md`, analitik son kontrol (§9), `V4-YAYIN-ONCESI.md` doğrulama sorgusuna yeni tablolar, kapanış raporu `V4-FAZ4-KAPANIS.md` | hepsi | OTA | — |
| **4.14** | **push-worker** (ayrı, 21 Aralık sonrası): tür eşlemesi, hikâye susturma süzgeci, `questionNotifications` ayarı | 4.6, 4.10 | **push-worker** | "Hikâye bildirimleri" kapalı ve hikâyesi susturulmuş iki hesapta push GELMEMELİ |

**Takvim (karar 11 Ara 2026, Samet, güncellendi): hedef 16 Aralık, üç paralel şerit.** Native isteyen yalnız
4.0n (28 Aralık build'i); geri kalan hiçbir PR o binary'yi beklemez, bugünkü binary'ye OTA ile gider.

| Gün | Sunucu şeridi | Yazar şeridi | Okur şeridi |
|---|---|---|---|
| **Cuma 11 Ara** | 4.2 (göç 004) | 4.1 | 4.4 |
| **Cmt 12 Ara** | 4.8 (göç 005) | 4.3 + 4.5 | 4.6 |
| **Paz 13 Ara** | 4.10 sunucu (göç 007) | 4.7 | 4.9 |
| **Pzt 14 Ara** | 4.11 sunucu | 4.10 istemci | 4.11 istemci |
| **Sal 15 Ara** | 4.12 sunucu | 4.13 | 4.12 istemci |
| **Çar 16 Ara** | tampon + tam regresyon | | |

- Paralel: **4.0n** (SDK 57 oturumu, `v4/sdk57`), 27 Aralık'a kadar. **4.14** (push-worker) 21 Aralık sonrası.
- Şerit içi bağımlılıklar günlere göre kuruldu. Şeritler arası: 4.6 4.2'nin soundtrack ucunu, 4.7 4.2'nin
  canlı deploy'unu (Cuma akşamı), 4.9 4.8'i (Cmt akşamı), istemci 4.10/4.11/4.12 aynı günün ya da bir önceki
  akşamın sunucu kısmını ister. Sunucu kısmı gecikirse istemci demo verisiyle ve yerel sunucuyla ilerler, canlı
  deneme bir sonraki akşama kayar.
- **Birleştirme kuralı:** PR simülatörde geçince birleşir (`v4/native`); cihaz testi birleşmiş hâlden, o akşamın
  OTA'sından sonra. Cihazda bulunan hata ertesi sabah ayrı küçük PR.
- **Akşam penceresi:** günde bir kez sunucu deploy'u + kurallar + OTA (§7 "Deploy zamanlaması").
- **Kayarsa kesme sırası:** önce **4.12** (dönüm noktaları), sonra **4.10** (Yazara Sor) v4.1'e. Planlı yayın (4.7)
  ve prömiyer (4.8/4.9) kesilmez.
- 16 Aralık regresyonu: Faz 3 bayrakları açık hâlde okuyucu, Akış, yazar akışı baştan sona; eski binary (3.0.x)
  ile planlı bölümün görünmezliği; yeni bayraklar test hesabında açık.

**Editörsüz/yazarsız test yolu:** istemcide "Yazar demo verisi" (4.1); sunucuda
`server/feed/scripts/seed-author-demo.js --story <id>` (sahte prömiyer odası, 60 mesaj, 50 bitiş, sorular,
sadık okurlar); gerçek veri yalnız `@bluma_test` ile, Samet çalıştırır.

## 9. Analitik

`features/story/services/authorEvents.ts` (fire-and-forget, kişisel veri yok; soru/mesaj metni asla):

| Olay | Parametreler |
|---|---|
| `chapter_attachment_set` | `kind` (song · mood · poll), `action` (add · change · remove) |
| `publish_sheet_open` | `mode` (now · schedule), `first_publish` (0/1) |
| `chapter_publish` | `mode` (now · scheduled · now_from_schedule), `premiere` (0/1), `attachments` (0-3) |
| `chapter_schedule` | `lead_hours` (yuvarlanmış), `premiere` (0/1), `picker` (chip · other) |
| `chapter_schedule_change` | `action` (time · premiere_on · premiere_off · cancel) |
| `premiere_join` | `src` (chapter_end · banner · feed · notification) (Faz 3 olayı, kaynak genişler) |
| `premiere_message` | `has_quote` (0/1), `role` (author · reader) |
| `premiere_locked_view` | — |
| `first_reader_share` | `action` (shown · share · join_chat) |
| `premiere_summary_open` / `premiere_thank` | — |
| `question_ask` | `anonymous` (0/1) |
| `question_answer` / `question_delete` / `question_report` | — |
| `question_box_settings` | `enabled`, `anonymous`, `followers_only` (0/1) |
| `loyal_readers_open` | `src` (story_page · stats); kutlama ekranında listeye bağlantı yok (PR 4.13) |
| `share_card` | `kind` (launch · milestone · loyal · first_reader · qa), `target` (story · save · message · post) |
| `celebration_view` | `kind` |
| `story_notifications_mute` | `on` (0/1) |
| `soundtrack_play` | `src` (story_page) |
| `reminder_set` | `src` (story_page) (Faz 3 olayı, kaynak genişler: hikâye sayfası bandı) |

**Son kontrol (PR 4.13, 17 Aralık 2026).** Tablodaki 22 olayın hepsi kodda tetikleniyor; parametrelerde kişisel
veri, soru/mesaj metni yok. Sapmalar:

- `chapter_publish` `mode: scheduled` istemciden hiç gelmez: planlı bölümü sunucunun dakikalık işi yayınlar.
  Planlı yayın oranı analitikten değil sunucudan (`scheduled_releases`) okunur. İstemcide `now` ve
  `now_from_schedule` var.
- `chapter_schedule` `picker`: `chip` · `other` dışında `test` ("+2 dk", yalnız iç derlemelerde görünen çip, `isInternalBuild`).
  Raporlarda süzülmeli.
- `premiere_join` `src: banner` tanımlı ama hiçbir giriş kullanmıyor (hikâye sayfası bandı odaya bağlanmıyor);
  gelen kaynaklar `chapter_end` · `feed` · `notification`.
- `loyal_readers_open` `src: celebration` kaldırıldı (kutlama ekranı tasarımda listeye bağlanmıyor).

Başarı göstergeleri: planlı yayın oranı (planlanan / yayınlanan bölüm), prömiyerde Hatırlatan geldi oranı,
prömiyer saatinde bölümü bitiren okur (normal yayına göre), sohbete katılım / bitiren, soru kutusu açık yazar
yüzdesi ve yanıt oranı, kart paylaşımı / kutlama görüntülenmesi.

## 10. Gizlilik etkisi

Yeni işlenen veri ve gizlilik politikası (`GIZLILIK-POLITIKASI-V4.md`) ekleri, metin PR 4.13'te:

- **Bölüm bitirme kaydı:** hangi bölümü ne zaman bitirdiğin hesabınla sunucumuzda tutulur (prömiyer sohbeti
  kapısı, İlk okurlar, Sadık Okurlar için). Okuma ilerlemesi gibi kişisel; başkasına yalnız sonuç (sıra, rozet)
  görünür, tek tek bölümler görünmez. Hesapla silinir. Saklama: hikâye silinince ya da hesapla.
- **Sadık Okurlar listesi herkese açık** (ad + "12 bölüm"): yeni bir kamusal veri. Gizli hesaplar listede yok,
  isteyen Ayarlar › Gizlilik'ten çıkabilir; yetişkin hikâyelerde liste hiç yok (karar §12-6). Politikaya bir paragraf.
- **İlk okurlardan rozeti** profilde herkese açık.
- **Prömiyer sohbeti:** mesajlar kamusal (bölümü bitirenlere), kapanınca bölüm yorumu olur; yorumlarla aynı
  kurallar (silme, şikâyet, hesapla silinme).
- **Yazara Sor anonimliği:** soran kişinin kimliği sunucuda saklanır (`questions.asker_id`), yazara ve hiçbir
  kullanıcı ucuna dönmez; yalnız admin şikâyet listesinde (kural ihlali incelemesi) ve yasal zorunlulukta
  kullanılır (tasarımdaki metin politikaya da aynen). Anonim soruda Akış kartı ve gelen kutusu soranı hiç seçmez.
  Yazara giden `question_received` dokümanında anonim olsun olmasın `senderId` ve soran kimliği yok (adlı soruda
  yalnız görünen ad metinde); soru metni bildirime girmez. Yanıtlanmamış soru 30 günde silinir, silinmiş ve
  kaldırılmış soruların gövdesi 30 günde boşaltılır (açık şikâyeti olan beklenir). Soran hesabını silerse
  yanıtsız soruları silinir, yanıtlanmışlarda kimliği düşer (anonim kalır, yazarın yanıtı yaşar). Engeli,
  sonradan engellenen anonim soranın sorusunu kutudan düşürmez (kim olduğu çıkarılmasın). (PR 4.10 sunucu)
  Anonim soruda kimliğin kayıt altında tutulduğu ve hangi durumlarda kullanıldığı 4.13'te gizlilik politikasına
  yazılacak (uygulamada bu bilgi yok). (PR 4.10b, 4.10c)
- **Hikâye bildirimlerini kapatma:** cihaz değil hesap tercihi (Firestore + sunucu aynası).
- **App Store App Privacy / Play Veri güvenliği:** yeni kategori yok (User Content › Other User Content ve
  Usage Data › Product Interaction zaten işaretli, `V4-YAYIN-ONCESI.md` 6.2). Kaydet için Photos ekleme izni
  metni değişir ("Paylaşım kartlarını fotoğraflarına kaydetmek için").
- Hesap silme: §2 sonundaki tablolar `accountPurge.js`'e; doğrulama sorgusu genişler.

## 11. Açık riskler

1. **Eski editörle aynı hikâye:** planlı bölüm varken yazar 3.0.x'te yeni bir bölüm yayınlarsa sunucu planlıyı
   onun arkasına ekler (`n` = yayın anındaki `chaptersCount`). Araya bölüm girdiği an sync bunu görür ve
   `stories.nextChapter.number`'ı Admin SDK ile günceller (PR 4.2), geri sayım doğru numarayı gösterir. 4.1'in
   legacy testi ("3.0.1 editörü planlı bölümlü hikâyede yayın + otomatik kayıt") planlı bölümün sızmadığını
   kurallar düzeyinde, 4.7 cihazda denetler.
2. **Ayna gecikmesi:** sync durursa planlı yayın da durur (iş aynadan okuyor). `/health` gecikme sayacı ve
   uyarı bunu yakalar; alternatif (Firestore'u da tarayan yedek tur) gerekirse 4.2'de eklenir.
3. **Kimlik/üstveri kopyası:** sunucunun yazdığı `chapterHashes`/`readingTime` istemciyle birebir olmalı;
   eşitlik testi + 4.7'de yayından sonra editörün "değişiklik yok" görmesi.
4. **Bildirim fırtınası:** büyük takipçili yazarın planlı yayınında sunucu duyurusu yüzlerce Firestore yazımı;
   `MAX_READER_RECIPIENTS` ve 500'lük batch. 852 kullanıcıda sorun değil.
5. **Prömiyer odası yükü:** 4 sn yoklama × aktif okur; 100 kişide 25 istek/sn, `messages?after=` indeksli ve
   15 sn sayı önbelleği. Postgres için ihmal edilir, rate limit ayrı kova (`limits.premiere`).
6. Faz 3'ten devreden riskler (`V4-FAZ3-KAPANIS.md`) aynen sürüyor; özellikle risk 2 (push-worker tür eşlemesi)
   Faz 4'ün yeni türleri için de geçerli.

## 12. Kararlar (Samet, 11 Aralık 2026)

Açık soruların cevapları. Yukarıdaki bölümler bunlara göre güncellendi.

1. **Planlı yayını Akış servisi yapar** (`server/feed` dakikalık iş). push-worker'a bağlı değil.
2. **"Başka" = sistem tarih/saat seçicisi** (`@react-native-community/datetimepicker`, PR 4.0n, 28 Aralık build'i).
   Eski binary'de "Başka" gizli, yalnız hazır çipler (karar 9).
3. **"Kaydet" = `expo-media-library`** (PR 4.0n). Eski binary'de paylaşım sayfasına düşer.
4. **Prömiyer mesajları** kapanışta yazar adına tek "Prömiyer sohbeti" kök yorumunun yanıtları olarak, bildirimsiz
   taşınır. Odada açık uyarı: "Sohbet bitince mesajlar bölümün yorumlarına taşınır." Herkes kendi mesajını
   silebilir.
5. **Sadık Okur geçmişi** okuma ilerlemesinden bir kerelik tahmini dolumla (Samet koşturur, kuru çalıştırma
   önce; ilk gece bildirimsiz). `chapter_finishes` `accountPurge`'a eklenir (PR 4.2).
6. **Sadık Okur görünürlüğü:** gizli hesaplar listede yok, Ayarlar › Gizlilik'te "Sadık Okur listelerinde görün"
   (varsayılan açık). **Yetişkin hikâyelerde Sadık Okurlar listesi hiç yok.**
7. **Dönüm noktası eşikleri:** okur 10 · 50 · 100 · 500 · 1.000; takipçi 10 · 50 · 100 · 500; bölüm 10 · 25 · 50 · 100.
8. **"Hepsini çal" Faz 4'te yok;** Soundtrack satırı o bölümü okuyucuda şarkı kartında açar.
9. **İlk bölüm planlanamaz** (Planla yalnız yayındaki hikâyeye yeni bölüm).
10. **Soru kutusu:** en az bir yayınlanmış hikâyesi olanlarda açık, **anonim soru varsayılan kapalı**, yalnız
    takipçiler kapalı. Şikâyet ve engelleme ilk günden.
11. **Hikâye susturma:** yeni bölüm, prömiyer ve "ertelendi" susar; kişinin kendi Hatırlat / Haber ver'i bildirir.
12. **Planlama penceresi** onaylandı: en erken 15 dk, en geç 30 gün, hikâye başına tek planlı bölüm.
13. **Bildirim izin listesi (PR 4.12b, 17 Aralık 2026):** `loyal_reader` ve `milestone` bildirimleri kullanıcı
    etkinliğinden üretilir; mağazadaki 3.0.1'de bu ekranlar ve metin anahtarları yok, push-worker yine de push
    atar. Bu yüzden API biriminde `NOTICE_ALLOWLIST` (virgülle ayrılmış uid; `flags.conf`, /config'e girmez)
    **v4 yayınına kadar açık kalır**: bu iki tür yalnız listedeki test hesaplarına gider. Listede olmayanların
    satırları işaretlenmez, bekler (`loyal_readers.announced = false`, `milestones_reached.notice = 'pending'`).
    Açılışta log: `[notices] izin listesi: N uid` / `[notices] izin listesi yok, herkese`.
    - **Lansmanda liste kaldırılırsa birikmiş bildirimler gider** (dönüm noktasında konu + tür başına yalnız en
      büyük eşik; Sadık Okur'da yalnız o gece hâlâ ilk 5'te olanlar). **Gönderip göndermeme kararı lansmanda
      verilecek.** Göndermeme kararında liste kaldırılmadan ÖNCE birikmiş satırlar kapatılır (aşağıda).
    - Bayrak (`loyalReaders` / `milestones`) liste açıkken kapatılırsa da birikmiş satırlar kapanır (eski
      davranış: duyuruldu / `skipped`); birikimi korumak için bayrağı açık tut.
    - Birikmiş bildirimleri saymak (VPS'te `psql`, Akış veritabanı):

      ```sql
      -- Sadık Okur: duyurulmamış girişler (liste kalkınca ilk gece gider)
      SELECT count(*) AS loyal_bildirim, count(DISTINCT user_id) AS loyal_kisi
        FROM loyal_readers WHERE NOT announced;
      -- Dönüm noktası: bekleyen satır, gidecek bildirim (konu + tür başına bir), yazar
      SELECT count(*) AS milestone_satir,
             count(DISTINCT (subject_id, kind)) AS milestone_bildirim,
             count(DISTINCT user_id) AS milestone_yazar
        FROM milestones_reached WHERE notice = 'pending';
      ```

    - Göndermeme kararı verilirse (liste kaldırılmadan önce, aynı veritabanında):

      ```sql
      UPDATE loyal_readers SET announced = true WHERE NOT announced;
      UPDATE milestones_reached SET notice = 'skipped' WHERE notice = 'pending';
      ```
14. **Zamana bağlı türler de izin listesinde (PR 4.12c, 17 Aralık 2026):** `NOTICE_ALLOWLIST` ayarlıyken
    `premiere_started` (planlı yayın duyurusu: dakikalık iş ve "Şimdi yayınla") ve `question_received`
    yalnız listedeki alıcılara yazılır. Bu iki tür **bekletilmez, atlanır**: listede olmayan alıcının
    dokümanı hiç yazılmaz, liste kaldırılınca da geriye dönük gitmez (sayılacak birikim yok). Soru kutudaki
    soru ve prömiyer odası etkilenmez, yalnız bildirim. Prömiyerli bölümde listede olmayan takipçi o bölüm için
    `new_chapter` da almaz (tek duyuru türü prömiyer). `new_chapter`, `chapter_reminder`, `poll_result`,
    `schedule_failed`, `premiere_summary`, `question_answered`, `report_resolved` listeye bağlı değil.
    Push kategori boşluğu: §7 "push-worker" listesine (4.14) not edildi.
