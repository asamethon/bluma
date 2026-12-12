-- YouTube eşleşmesinin yedek adayları (cihaz testi: gömülemeyen şarkı). Arama sonucundaki
-- seçilebilir adaylar sıralı saklanır; oynatıcı bir videoyu çalamazsa (101/150 gömme yasak,
-- bölge, kaldırılmış) o video `rejected`'a girer ve sıradaki aday seçilir — yeni arama
-- (100 birim) harcanmaz. Hiç aday kalmazsa durum `unplayable`; 30 gün sonra yeniden aranır.
ALTER TABLE song_matches
  ADD COLUMN candidates text[] NOT NULL DEFAULT '{}',
  ADD COLUMN rejected   text[] NOT NULL DEFAULT '{}';
ALTER TABLE song_matches DROP CONSTRAINT song_matches_status_check;
ALTER TABLE song_matches ADD CONSTRAINT song_matches_status_check
  CHECK (status IN ('matched', 'no_match', 'queued', 'gone', 'unplayable'));
