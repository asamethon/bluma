// Sağlık durumu: Postgres ayakta mı, sync süreci nabız veriyor mu?
// Sync ayrı bir systemd birimi; durursa API çalışmaya devam eder ama veri
// bayatlar. Bu yüzden nabız yaşı da sağlığın parçası.

/** Bu süreden eski nabız "sync durmuş" sayılır (sync dakikada bir atar). */
const MAX_HEARTBEAT_AGE_SECONDS = 5 * 60;

/** Sync'in izlediği kaynaklar; biri hiç nabız vermediyse de sağlıksızdır. */
const SYNC_SOURCES = ['users', 'follows', 'blocks', 'conversations', 'stories'];

export async function readHealth(pool) {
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
    return { ok: stale.length === 0, db: true, stale, sync };
  } catch (error) {
    return { ok: false, db: false, error: error.message };
  }
}
