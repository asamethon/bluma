// Postgres bağlantı havuzu. Bağlantı bilgisi DATABASE_URL'den ya da pg'nin
// standart PG* ortam değişkenlerinden (PGHOST, PGUSER, ...) gelir.
import pg from 'pg';

// timestamptz'i Date olarak, bigint'i (count(*) gibi) sayı olarak döndür.
pg.types.setTypeParser(pg.types.builtins.INT8, value => Number(value));

export function createPool() {
  return new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    max: Number(process.env.PG_POOL_MAX || 10),
    idleTimeoutMillis: 30_000,
    // Postgres düşerse istek asılı kalmasın; /health 503 döner.
    connectionTimeoutMillis: 5_000,
  });
}

/** Tek transaction içinde çalıştırır; hata olursa geri alır. */
export async function withTransaction(pool, work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
