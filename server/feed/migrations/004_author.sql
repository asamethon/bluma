-- v4 Faz 4 / PR 4.2: yazar tarafı (docs/V4-FAZ4-PLANI.md §2 "Postgres 004").
-- Yalnız ekleme (karar 8): mevcut tablo, sütun ve CHECK'lere dokunulmaz.
-- Kullanıcıya bağlı her tablo hesap silmede temizlenir (services/accountPurge.js).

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
