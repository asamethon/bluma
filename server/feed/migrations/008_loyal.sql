-- v4 Faz 4, PR 4.11: Sadık Okur sunucu kısmı (docs/V4-FAZ4-PLANI.md §2, §6.5, §7; karar §12-5, §12-6).
-- Yalnız ekleme. Tablolar (loyal_readers, reader_badges) 004'te; burada gecelik işin ihtiyaçları.

-- users/{uid}.showInLoyalReaders aynası (Ayarlar › Gizlilik › "Sadık Okur listelerinde görün").
-- Alan yoksa açık sayılır (varsayılan true): eski satırlar listeye girebilir.
ALTER TABLE users ADD COLUMN show_in_loyal_readers boolean NOT NULL DEFAULT true;

-- Listeye girişin `loyal_reader` bildirimi yapıldı mı (ya da bilerek atlandı mı: dolum gecesi,
-- bayrak kapalı). Var olan satırlar (demo) duyurulmuş sayılır; yeni satır duyurulmamış başlar.
-- Bildirim yazımı düşerse satır false kalır, ertesi gece yeniden denenir (kimlik deterministik).
ALTER TABLE loyal_readers ADD COLUMN announced boolean NOT NULL DEFAULT true;
ALTER TABLE loyal_readers ALTER COLUMN announced SET DEFAULT false;

-- Gecelik işin durumu (tek satır). `silent_next`: sonraki koşu bildirimsiz (ilk dolum gecesi;
-- backfill-finishes.js --yes yeniden kurar ki tahmini geçmiş bildirim fırtınası yapmasın).
CREATE TABLE loyal_job_state (
  id           smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  silent_next  boolean NOT NULL DEFAULT true,
  last_run_at  timestamptz,
  last_result  jsonb
);
INSERT INTO loyal_job_state (id) VALUES (1);
