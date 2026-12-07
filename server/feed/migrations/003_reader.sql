-- v4 Faz 3: okuyucu (docs/V4-FAZ3-PLANI.md §2, §3, §7).
-- YouTube eşleşme önbelleği, bölüm anketi, "Haber ver" / "Hatırlat" izleyicileri,
-- "şu an okuyor" ve hikâye aynasına planlı bölüm. Hikâye ve kullanıcı tablolarına
-- FK yok (yansıtma tabloları, bkz. 001_mirror.sql).

-- YouTube eşleşmesi: şarkı başına tek satır. Ad ve sanatçı sunucunun iTunes
-- lookup'ından gelir (istemcinin gönderdiğine güvenilmez). YouTube API verisi
-- 30 günden uzun tutulmaz: refreshed_at 25 günü geçince yenilenir.
CREATE TABLE song_matches (
  track_id     bigint PRIMARY KEY,
  title        text NOT NULL,
  artist       text NOT NULL,
  video_id     text,
  status       text NOT NULL CHECK (status IN ('matched', 'no_match', 'queued', 'gone')),
  matched_at   timestamptz,
  refreshed_at timestamptz,
  requested_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX song_matches_refresh_idx ON song_matches (refreshed_at) WHERE status = 'matched';
CREATE INDEX song_matches_queue_idx ON song_matches (requested_at) WHERE status IN ('queued', 'gone');

-- Günlük arama kotası (search.list): atomik sayaç, sınır YOUTUBE_DAILY_SEARCH_LIMIT.
CREATE TABLE youtube_quota (
  day      date PRIMARY KEY,
  searches integer NOT NULL DEFAULT 0
);

-- Bölüm anketi: soru ve seçenekler Faz 4 editöründen (PUT). Sonraki bölüm
-- yayınlanınca ya da 30 gün dolunca kapanır (closed_at).
CREATE TABLE chapter_polls (
  chapter_id text PRIMARY KEY,
  story_id   text NOT NULL,
  author_id  text NOT NULL,
  question   text NOT NULL CHECK (char_length(question) BETWEEN 1 AND 200),
  options    text[] NOT NULL CHECK (cardinality(options) BETWEEN 2 AND 4),
  created_at timestamptz NOT NULL DEFAULT now(),
  closed_at  timestamptz
);
CREATE INDEX chapter_polls_open_idx ON chapter_polls (story_id) WHERE closed_at IS NULL;
CREATE INDEX chapter_polls_expiry_idx ON chapter_polls (created_at) WHERE closed_at IS NULL;

-- Oy: kişi başına bir, değiştirilemez (birincil anahtar).
CREATE TABLE chapter_poll_votes (
  chapter_id text NOT NULL REFERENCES chapter_polls ON DELETE CASCADE,
  user_id    text NOT NULL,
  option     smallint NOT NULL CHECK (option BETWEEN 0 AND 3),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (chapter_id, user_id)
);

-- "Haber ver" (anket sonucu) ve "Hatırlat" (planlı bölüm). Yayında kişi başına
-- tek bildirim gider, satırlar silinir.
CREATE TABLE chapter_watchers (
  story_id   text NOT NULL,
  chapter_id text NOT NULL,      -- poll_result: anketin bölümü; reminder: planlı bölümün kimliği
  user_id    text NOT NULL,
  reason     text NOT NULL CHECK (reason IN ('poll_result', 'reminder')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (chapter_id, user_id, reason)
);
CREATE INDEX chapter_watchers_story_idx ON chapter_watchers (story_id);

-- Şu an okuyor: dakikada bir UPSERT; 2 dakikadan eski satır sayılmaz, 1 günden
-- eskisi saatlik işte silinir. Kimin okuduğu hiçbir uçtan dönmez.
CREATE TABLE presence (
  story_id text NOT NULL,
  user_id  text NOT NULL,
  seen_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (story_id, user_id)
);
CREATE INDEX presence_recent_idx ON presence (story_id, seen_at);
CREATE INDEX presence_seen_idx ON presence (seen_at);

-- Hikâye aynasına planlı bölüm (Firestore stories.nextChapter).
ALTER TABLE stories
  ADD COLUMN next_chapter_id text,
  ADD COLUMN next_chapter_at timestamptz,
  ADD COLUMN next_chapter_premiere boolean NOT NULL DEFAULT false;
