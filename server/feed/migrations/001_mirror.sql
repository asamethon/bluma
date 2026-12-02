-- Firestore'dan TEK YÖNLÜ yansıyan tablolar (gerçek kaynak Firestore).
-- Yalnızca sync süreci (sync/) yazar; Akış API'si bunları yalnızca okur.
--
-- Yabancı anahtar YOK: yansıtma sırası garanti değil (bir takip kaydı,
-- kullanıcısından önce gelebilir) ve tam eşitleme satır silip yeniden
-- yazabilir. Akış tabloları bu tablolara FK ile bağlanmamalı.
--
-- E-posta ve kimlik bilgileri bilerek YOK.

CREATE TABLE users (
  id              text PRIMARY KEY,
  username        text,
  display_name    text NOT NULL DEFAULT '',
  profile_image   text,
  private_account boolean NOT NULL DEFAULT false,
  discoverable    boolean NOT NULL DEFAULT true,
  board_posts     text NOT NULL DEFAULT 'everyone'
                  CHECK (board_posts IN ('everyone', 'following', 'nobody')),
  created_at      timestamptz,
  synced_at       timestamptz NOT NULL DEFAULT now()
);
-- Benzersiz değil: Firestore tarafında benzersizlik kuralla değil uygulamayla
-- sağlanıyor; eski bir çakışma tüm eşitlemeyi düşürmesin.
CREATE INDEX users_username_idx ON users (lower(username));

-- Kaynak: users/{follower}/following/{followee}
CREATE TABLE follows (
  follower_id text NOT NULL,
  followee_id text NOT NULL,
  created_at  timestamptz,
  PRIMARY KEY (follower_id, followee_id)
);
CREATE INDEX follows_followee_idx ON follows (followee_id);

-- Kaynak: users/{blocker}/blocked/{blocked}. Akış sorguları iki yönde süzer.
CREATE TABLE blocks (
  blocker_id text NOT NULL,
  blocked_id text NOT NULL,
  created_at timestamptz,
  PRIMARY KEY (blocker_id, blocked_id)
);
CREATE INDEX blocks_blocked_idx ON blocks (blocked_id);

-- Kaynak: conversations/{id} (profil panosu). Eski sürümler panoya
-- Firestore'dan yazmaya devam ettiği için pano Firestore'da kalır.
-- board_owner_id: alan yoksa yazarın kendi panosu (eski istemci).
CREATE TABLE conversations (
  id             text PRIMARY KEY,
  author_id      text NOT NULL,
  board_owner_id text NOT NULL,
  title          text NOT NULL DEFAULT '',
  content        text NOT NULL DEFAULT '',
  image          text,
  likes_count    integer NOT NULL DEFAULT 0,
  comments_count integer NOT NULL DEFAULT 0,
  is_active      boolean NOT NULL DEFAULT true,
  created_at     timestamptz,
  updated_at     timestamptz
);
CREATE INDEX conversations_board_idx ON conversations (board_owner_id, created_at DESC);
CREATE INDEX conversations_author_idx ON conversations (author_id, created_at DESC);

-- Sync sürecinin nabzı: /health ve uyarı buradan okur.
CREATE TABLE sync_state (
  source            text PRIMARY KEY,
  heartbeat_at      timestamptz,
  last_event_at     timestamptz,
  last_full_sync_at timestamptz,
  row_count         integer
);
