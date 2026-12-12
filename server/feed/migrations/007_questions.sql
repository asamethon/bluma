-- v4 Faz 4, PR 4.10: Yazara Sor (docs/V4-FAZ4-PLANI.md §2, §5, §10; karar §12-10).
-- Yalnız ekleme (karar 8): yeni tablolar, posts'a yeni sütun ve index.
--
-- Gizlilik: soranın kimliği (asker_id) anonim soruda da saklanır, yalnız moderasyon ve
-- şikâyet incelemesi için (admin listesi). Yazara, Akış'a ve bildirim dokümanlarına hiçbir
-- uçtan dönmez. Soran hesabını silerse yanıtlanmış soruda asker_id NULL olur (anonim kalır),
-- yanıtlanmamışlar silinir. Silinen / kaldırılan / 30 günü dolan yanıtsız soruların gövdesi
-- saatlik işte boşaltılır (bu yüzden gövde CHECK'i alt sınır koymaz; uç 1-300 ister).

-- Soru kutusu ayarı. Satır yoksa varsayılan: en az bir yayınlanmış hikâyesi olanda açık,
-- anonim soru KAPALI, yalnız takipçiler kapalı (satır yazılmadan).
CREATE TABLE question_settings (
  user_id         text PRIMARY KEY,
  enabled         boolean NOT NULL,
  allow_anonymous boolean NOT NULL DEFAULT false,
  followers_only  boolean NOT NULL DEFAULT false,
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE questions (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  recipient_id   text NOT NULL,
  asker_id       text,                        -- NULL: soran hesabını sildi (yanıtlanmış soru kalır)
  anonymous      boolean NOT NULL,
  body           text NOT NULL CHECK (char_length(body) <= 300),
  status         text NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending', 'answered', 'deleted', 'removed')),
  answer_post_id bigint REFERENCES posts (id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  resolved_at    timestamptz
);
CREATE INDEX questions_inbox_idx ON questions (recipient_id, status, created_at DESC);
CREATE INDEX questions_asker_idx ON questions (asker_id, created_at);
CREATE INDEX questions_answer_idx ON questions (answer_post_id) WHERE answer_post_id IS NOT NULL;

-- Yanıt gönderisi: Akış kartında QuestionBlock. kind CHECK'ine dokunulmaz.
ALTER TABLE posts ADD COLUMN question_id bigint REFERENCES questions (id);
CREATE UNIQUE INDEX posts_question_idx ON posts (question_id) WHERE question_id IS NOT NULL;

-- Şikâyet: yalnız alıcı şikâyet edebilir. Gönderi şikâyetinden ayrı (reports.post_id NOT NULL).
CREATE TABLE question_reports (
  question_id bigint NOT NULL REFERENCES questions ON DELETE CASCADE,
  reporter_id text NOT NULL,
  reason      text NOT NULL,
  note        text CHECK (char_length(note) <= 300),
  status      text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'removed', 'dismissed')),
  resolved_by text,
  resolved_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (question_id, reporter_id)
);
CREATE INDEX question_reports_status_idx ON question_reports (status, created_at);
