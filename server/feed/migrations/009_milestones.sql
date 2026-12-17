-- v4 Faz 4, PR 4.12: Dönüm noktaları (docs/V4-FAZ4-PLANI.md §6.6, §7; karar §12-7).
-- Yalnız ekleme. Tablo (milestones_reached) 004'te; burada tespit/bildirim ihtiyaçları ve
-- birleşik şikâyet listesinin sohbet şikâyeti kararı.

-- Kime kutlanır (yazar) ve hangi hikâye (takipçide NULL); tespit anındaki sayı.
ALTER TABLE milestones_reached ADD COLUMN user_id text;
ALTER TABLE milestones_reached ADD COLUMN story_id text;
ALTER TABLE milestones_reached ADD COLUMN value integer;

-- Bildirim durumu. silent: Faz 4'ten önce geçilmiş (ilk eşitleme dolumu), hiç bildirilmez.
-- pending: sync yeni geçişi gördü, API'nin dakikalık işi bekliyor. sent: yazıldı (kimlik
-- deterministik, yeniden denemede kopya çıkmaz). skipped: `milestones` bayrağı kapalıyken
-- tespit edildi; bayrak sonradan açılınca da bildirilmez (eski geçişler fırtına olmasın).
-- Var olan satırlar (yok; olsa demo) sessiz sayılır, yeni satır bekleyen başlar.
ALTER TABLE milestones_reached ADD COLUMN notice text NOT NULL DEFAULT 'silent'
  CHECK (notice IN ('silent', 'pending', 'sent', 'skipped'));
ALTER TABLE milestones_reached ALTER COLUMN notice SET DEFAULT 'pending';
CREATE INDEX milestones_reached_pending_idx ON milestones_reached (reached_at) WHERE notice = 'pending';
CREATE INDEX milestones_reached_user_idx ON milestones_reached (user_id);

-- Hangi tür ilk kez tam eşitlendi. Bir türün ilk tam eşitlemesi (deploy sonrası ilk koşu)
-- o ana kadar geçilmiş eşikleri `silent` doldurur; satır ondan sonra var olur.
CREATE TABLE milestone_seeded (
  kind      text PRIMARY KEY CHECK (kind IN ('story_readers', 'followers', 'chapters')),
  seeded_at timestamptz NOT NULL DEFAULT now()
);

-- Birleşik admin şikâyet listesi (gönderi + soru + sohbet): sohbet şikâyetinin kararı.
ALTER TABLE premiere_reports ADD COLUMN resolved_by text;
ALTER TABLE premiere_reports ADD COLUMN resolved_at timestamptz;
CREATE INDEX premiere_reports_status_idx ON premiere_reports (status, created_at);
