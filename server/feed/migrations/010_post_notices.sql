-- Gönderi etkileşim bildirimleri ve beğenenler / yeniden paylaşanlar listesi (FEED_NOTICES).
-- Yalnız ekleme.

-- Beğeni ve yeniden paylaşım özetinin gönderi başına durumu (services/postDigest.js).
-- through: bu ana kadarki etkileşimler bildirildi (ya da bilerek atlandı).
-- last_notice_at: son özetin yazıldığı an (soğuma penceresi buradan sayılır).
-- rounds: yazılan özet sayısı; bildirim kimliğinin son parçası (yeniden denemede kopya çıkmaz).
CREATE TABLE post_notice_state (
  post_id        bigint NOT NULL REFERENCES posts (id) ON DELETE CASCADE,
  kind           text NOT NULL CHECK (kind IN ('like', 'repost')),
  through        timestamptz NOT NULL,
  last_notice_at timestamptz NOT NULL,
  rounds         integer NOT NULL DEFAULT 0,
  PRIMARY KEY (post_id, kind)
);

-- Özet işi son dakikalardaki etkileşimleri tarar; liste uçları gönderi başına en yeni önce okur.
CREATE INDEX post_likes_recent_idx ON post_likes (created_at);
CREATE INDEX post_likes_post_recent_idx ON post_likes (post_id, created_at DESC, user_id);
CREATE INDEX reposts_recent_idx ON reposts (created_at);
CREATE INDEX reposts_post_recent_idx ON reposts (post_id, created_at DESC, user_id);
