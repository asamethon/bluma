-- v4 Faz 4 / PR 4.8: prömiyer odası (docs/V4-FAZ4-PLANI.md §2 "Postgres 005", §4).
-- Yalnız ekleme (karar 8): yalnız yeni tablolar ve indeksler.
-- Kullanıcıya bağlı her tablo hesap silmede temizlenir (services/accountPurge.js).

-- Oda: prömiyerli bölüm yayına girince sync açar (sync/events.js), dakikalık iş kapatır
-- (services/premiereClose.js). Kapanış iki adım: closed_at (salt okunur + özet dondurulur),
-- moved_at (mesajlar Firestore'a yorum olarak taşındı). moved_through: taşımanın kaldığı
-- son mesaj kimliği (yarıda kesilirse oradan sürer).
CREATE TABLE premieres (
  chapter_id     text PRIMARY KEY,
  story_id       text NOT NULL,
  author_id      text NOT NULL,
  starts_at      timestamptz NOT NULL,
  ends_at        timestamptz NOT NULL,          -- starts_at + 1 saat
  reminded       integer NOT NULL DEFAULT 0,    -- yayında Hatırlat diyen sayısı (özet "38/42")
  closed_at      timestamptz,                   -- oda kapandı, özet donduruldu
  moved_at       timestamptz,                   -- mesajlar yorumlara taşındı
  moved_through  bigint NOT NULL DEFAULT 0,     -- taşınan son mesaj kimliği
  summary        jsonb                          -- kapanışta dondurulan özet
);
CREATE INDEX premieres_pending_idx ON premieres (ends_at) WHERE moved_at IS NULL;
CREATE INDEX premieres_author_idx ON premieres (author_id);

-- releaseChapter hatırlatma satırlarını silmeden önce kopya (özet: "Hatırlatan geldi").
CREATE TABLE premiere_reminded (
  chapter_id text NOT NULL REFERENCES premieres ON DELETE CASCADE,
  user_id    text NOT NULL,
  PRIMARY KEY (chapter_id, user_id)
);
CREATE INDEX premiere_reminded_user_idx ON premiere_reminded (user_id);

CREATE TABLE premiere_messages (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  chapter_id    text NOT NULL REFERENCES premieres ON DELETE CASCADE,
  user_id       text NOT NULL,
  body          text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
  quote_text    text CHECK (char_length(quote_text) <= 300),   -- seçimden "sohbete alıntı"
  paragraph_key text CHECK (char_length(paragraph_key) <= 24),
  created_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz
);
CREATE INDEX premiere_messages_room_idx ON premiere_messages (chapter_id, id);
CREATE INDEX premiere_messages_user_idx ON premiere_messages (user_id);

-- İlk okurlar: prömiyer penceresinde bölümü bitiren ilk 50 (çakışmasız sıra).
CREATE TABLE premiere_first_readers (
  chapter_id  text NOT NULL REFERENCES premieres ON DELETE CASCADE,
  user_id     text NOT NULL,
  rank        smallint NOT NULL CHECK (rank BETWEEN 1 AND 50),
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (chapter_id, user_id),
  UNIQUE (chapter_id, rank)
);
CREATE INDEX premiere_first_readers_user_idx ON premiere_first_readers (user_id);

CREATE TABLE premiere_reports (
  message_id  bigint NOT NULL REFERENCES premiere_messages ON DELETE CASCADE,
  reporter_id text NOT NULL,
  reason      text NOT NULL,
  status      text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'removed', 'dismissed')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id, reporter_id)
);
CREATE INDEX premiere_reports_reporter_idx ON premiere_reports (reporter_id);
