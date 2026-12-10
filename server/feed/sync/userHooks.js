// users aynası kancaları: Firestore'da users/{uid} silinince (hesap silme)
// kullanıcının Akış'taki bütün izleri temizlenir (services/accountPurge.js).
//
//   remove(key)  canlı silme olayı → purge
//   full(rows)   yeniden bağlanmada tam eşitleme: aynada olup görüntüde
//                olmayanlar (sync kopukken silinenler) → purge. Bir seferde
//                FULL_SYNC_PURGE_MAX'tan fazlası çıkarsa HİÇBİRİ silinmez:
//                yarım/bozuk bir anlık görüntü toplu veri kaybına dönmesin.
//                O durumda elle: node purge-user.js --orphans
//
// Hata yansıtmayı durdurmaz; loglanır, purge-user.js ile tekrarlanabilir.
import { purgeUser } from '../services/accountPurge.js';

export const FULL_SYNC_PURGE_MAX = 20;

export function userPurgeHooks(pool, { purge = purgeUser, log = console } = {}) {
  const run = async uid => {
    try {
      const counts = await purge(pool, uid);
      const touched = Object.entries(counts).filter(([, n]) => n).map(([k, n]) => `${k}:${n}`).join(' ');
      log.log(`[users] hesap silindi, Akış izleri temizlendi: ${uid} ${touched || '(iz yok)'}`);
    } catch (error) {
      log.error(`[users] Akış izleri temizlenemedi (${uid}):`, error.message);
    }
  };
  return {
    remove: async ([uid]) => run(uid),
    full: async rows => {
      const present = rows.map(row => row.id);
      const { rows: gone } = await pool.query(
        'SELECT id FROM users WHERE NOT (id = ANY ($1::text[])) ORDER BY id', [present]);
      if (!gone.length) return;
      if (gone.length > FULL_SYNC_PURGE_MAX) {
        log.error(`[users] tam eşitlemede ${gone.length} kullanıcı kayıp: sınır ${FULL_SYNC_PURGE_MAX}, `
          + 'izler SİLİNMEDİ. Kontrol et: node purge-user.js --orphans');
        return;
      }
      for (const { id } of gone) await run(id);
    },
  };
}
