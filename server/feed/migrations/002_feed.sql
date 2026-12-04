-- Faz 2: Akış'ın kendi tabloları (gerçek kaynak Postgres) ve hikâye aynası.
--
-- `stories` bir AYNADIR (001'deki gibi yalnızca sync yazar, FK yok): yayındaki
-- hikâyelerin kart için gereken alanları ve olay kartı üretimi için önceki
-- hâli. İçerik (`content`) bilerek yansıtılmaz.
--
-- Akış tabloları aynaya FK ile BAĞLANMAZ (yansıtma sırası garanti değil);
-- yalnızca kendi aralarında (posts ↔ likes/reposts/poll/tag) FK vardır.

CREATE TABLE stories (
  id             text PRIMARY KEY,
  author_id      text NOT NULL,
  title          text NOT NULL DEFAULT '',
  cover_image    text,
  category       text,
  chapters_count integer NOT NULL DEFAULT 0,
  views_count    integer NOT NULL DEFAULT 0,
  reading_time   integer NOT NULL DEFAULT 0,
  is_completed   boolean NOT NULL DEFAULT false,
  is_adult       boolean NOT NULL DEFAULT false,
  -- isHidden (moderasyon) ya da deletingAt (yarım silme): kartlarda görünmez.
  is_hidden      boolean NOT NULL DEFAULT false,
  -- Bölümlerin kalıcı kimlikleri ve başlıkları, sırayla. Eski istemcinin
  -- yazdığı hikâyelerde boş olabilir (features/story/utils/chapterIdentity.ts).
  chapter_ids    text[] NOT NULL DEFAULT '{}',
  chapter_titles text[] NOT NULL DEFAULT '{}',
  created_at     timestamptz,
  updated_at     timestamptz,
  synced_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX stories_author_idx ON stories (author_id);

CREATE TABLE posts (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  author_id       text NOT NULL,
  -- event: sync'in hikâye/bölüm olaylarından ürettiği kart (yazar adına).
  kind            text NOT NULL DEFAULT 'post' CHECK (kind IN ('post', 'event')),
  event_type      text CHECK (event_type IN ('new_story', 'new_chapter', 'story_completed')),
  -- Olay tekilleştirme anahtarı, ör. "new_chapter:<storyId>:<chapterId>".
  event_key       text UNIQUE,
  body            text NOT NULL DEFAULT '' CHECK (char_length(body) <= 500),
  -- Görsel (1-4) ya da tek GIF: [{url, width, height, alt}]
  media_kind      text CHECK (media_kind IN ('image', 'gif')),
  media           jsonb,
  -- Hikâye eki (olayda: olayın hikâyesi). chapter_id: olayın bölümü.
  story_id        text,
  chapter_id      text,
  -- Hikâyeden alıntı (QuoteBlock); kaynağı story_id.
  quote_text      text CHECK (char_length(quote_text) <= 500),
  -- iTunes'tan seçilen şarkı: {trackId, title, artist, artworkUrl, durationMs, ...}
  song            jsonb,
  poll_ends_at    timestamptz,
  -- Bölüm bağı (spoiler kalkanı istemcide): bölümün KALICI kimliği.
  link_story_id   text,
  link_chapter_id text,
  is_spoiler      boolean NOT NULL DEFAULT false,
  is_theory       boolean NOT NULL DEFAULT false,
  quoted_post_id  bigint REFERENCES posts (id),
  -- Yanıt ağacı: en fazla 2 seviye (3. seviye 2.'ye düşer).
  parent_id       bigint REFERENCES posts (id),
  root_id         bigint REFERENCES posts (id),
  depth           smallint NOT NULL DEFAULT 0 CHECK (depth BETWEEN 0 AND 2),
  reply_policy    text NOT NULL DEFAULT 'everyone'
                  CHECK (reply_policy IN ('everyone', 'following', 'mentioned')),
  mentions        text[] NOT NULL DEFAULT '{}',
  tags            text[] NOT NULL DEFAULT '{}',
  likes_count     integer NOT NULL DEFAULT 0,
  replies_count   integer NOT NULL DEFAULT 0,
  reposts_count   integer NOT NULL DEFAULT 0,
  quotes_count    integer NOT NULL DEFAULT 0,
  created_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz,
  -- Moderasyonla kaldırıldı (şikâyet kuyruğu).
  hidden_at       timestamptz,
  CHECK (kind = 'event' OR event_type IS NULL),
  CHECK (is_theory = false OR link_chapter_id IS NOT NULL),
  CHECK ((parent_id IS NULL) = (depth = 0))
);
CREATE INDEX posts_root_recent_idx ON posts (created_at DESC, id DESC) WHERE depth = 0;
CREATE INDEX posts_author_idx ON posts (author_id, created_at DESC, id DESC);
CREATE INDEX posts_parent_idx ON posts (parent_id, created_at) WHERE parent_id IS NOT NULL;
CREATE INDEX posts_root_idx ON posts (root_id) WHERE root_id IS NOT NULL;
CREATE INDEX posts_theory_idx ON posts (link_story_id, created_at DESC) WHERE is_theory;
CREATE INDEX posts_quoted_idx ON posts (quoted_post_id) WHERE quoted_post_id IS NOT NULL;

CREATE TABLE post_likes (
  post_id    bigint NOT NULL REFERENCES posts (id) ON DELETE CASCADE,
  user_id    text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);
CREATE INDEX post_likes_user_idx ON post_likes (user_id);

-- Düz yeniden paylaşım (alıntısız). Alıntılı paylaşım = quoted_post_id'li gönderi.
CREATE TABLE reposts (
  post_id    bigint NOT NULL REFERENCES posts (id) ON DELETE CASCADE,
  user_id    text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);
CREATE INDEX reposts_user_idx ON reposts (user_id, created_at DESC);

CREATE TABLE poll_options (
  post_id     bigint NOT NULL REFERENCES posts (id) ON DELETE CASCADE,
  idx         smallint NOT NULL CHECK (idx BETWEEN 0 AND 3),
  label       text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 80),
  votes_count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (post_id, idx)
);

-- Kişi başına tek oy, değiştirilemez.
CREATE TABLE poll_votes (
  post_id    bigint NOT NULL REFERENCES posts (id) ON DELETE CASCADE,
  user_id    text NOT NULL,
  idx        smallint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);

CREATE TABLE post_tags (
  tag        text NOT NULL,
  post_id    bigint NOT NULL REFERENCES posts (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL,
  PRIMARY KEY (tag, post_id)
);
CREATE INDEX post_tags_recent_idx ON post_tags (created_at DESC);
CREATE INDEX post_tags_tag_recent_idx ON post_tags (tag, created_at DESC);

-- Sessize alma: karşı tarafa bildirilmez.
CREATE TABLE user_mutes (
  user_id    text NOT NULL,
  muted_id   text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, muted_id),
  CHECK (user_id <> muted_id)
);

CREATE TABLE tag_mutes (
  user_id    text NOT NULL,
  tag        text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, tag)
);

-- Akış şikâyetleri: moderasyon kuyruğu (yalnızca admin okur).
CREATE TABLE reports (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  reporter_id text NOT NULL,
  post_id     bigint NOT NULL REFERENCES posts (id),
  target_id   text NOT NULL,
  reason      text NOT NULL CHECK (reason IN ('spam', 'harassment', 'hate', 'sexual', 'minors',
                'violence_self_harm', 'untagged_spoiler', 'other')),
  note        text CHECK (char_length(note) <= 300),
  status      text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'removed', 'dismissed')),
  resolved_by text,
  resolved_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (reporter_id, post_id)
);
CREATE INDEX reports_open_idx ON reports (post_id) WHERE status = 'open';
