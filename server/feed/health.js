// Sağlık durumu: Postgres ayakta mı, sync süreci nabız veriyor mu, planlı bölümler
// zamanında yayınlanıyor mu? Sync ayrı bir systemd birimi; durursa API çalışmaya devam
// eder ama veri bayatlar. Bu yüzden nabız yaşı da sağlığın parçası.
import { scheduledHealth } from './services/scheduledPublish.js';

/** Bu süreden eski nabız "sync durmuş" sayılır (sync dakikada bir atar). */
const MAX_HEARTBEAT_AGE_SECONDS = 5 * 60;

/** Sync'in izlediği kaynaklar; biri hiç nabız vermediyse de sağlıksızdır. */
const SYNC_SOURCES = ['users', 'follows', 'blocks', 'conversations', 'stories', 'chapterExtras', 'storyMutes'];

/**
 * `scheduled.overdue`: zamanı 10 dakikadan fazla geçmiş, hâlâ yayınlanmamış planlı bölüm.
 * Yalnız `scheduledPublish` bayrağı açıkken sağlığı bozar (503 → check-feed-health.js
 * e-postası); kapalıyken planların beklemesi bilerek yapılmıştır. `failed`: 3 denemede
 * yayınlanamamış (yazara bildirildi, Stüdyo'dan şimdi yayınlamasını bekliyor).
 */
export async function readHealth(pool, flags = {}) {
  try {
    const { rows } = await pool.query(
      `SELECT source, extract(epoch FROM now() - heartbeat_at)::int AS age, row_count
         FROM sync_state`,
    );
    const bySource = new Map(rows.map(row => [row.source, row]));
    const sync = Object.fromEntries(SYNC_SOURCES.map(source => {
      const row = bySource.get(source);
      return [source, row ? { ageSeconds: row.age, rows: row.row_count } : null];
    }));
    const stale = SYNC_SOURCES.filter(source => {
      const age = sync[source]?.ageSeconds;
      return age == null || age > MAX_HEARTBEAT_AGE_SECONDS;
    });
    const enabled = flags.scheduledPublish === true;
    const scheduled = { enabled, ...(await scheduledHealth(pool)) };
    const ok = stale.length === 0 && !(enabled && scheduled.overdue > 0);
    return { ok, db: true, stale, sync, scheduled };
  } catch (error) {
    return { ok: false, db: false, error: error.message };
  }
}
