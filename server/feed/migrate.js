// Sıralı SQL göçleri: migrations/NNN_ad.sql dosyaları ad sırasıyla, her biri
// kendi transaction'ında bir kez uygulanır. ORM yok.
//
// Kullanım:  node migrate.js            bekleyenleri uygula
//            node migrate.js --status   uygulananları ve bekleyenleri göster
//
// Danışma kilidi (advisory lock) iki sürecin aynı anda göç çalıştırmasını önler.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPool, withTransaction } from './db.js';

const DIR = join(dirname(fileURLToPath(import.meta.url)), 'migrations');
const LOCK_ID = 7_235_001; // bluma-feed göç kilidi

async function migrate(pool, { statusOnly }) {
  const client = await pool.connect();
  try {
    await client.query('SELECT pg_advisory_lock($1)', [LOCK_ID]);
    await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);
    const { rows } = await client.query('SELECT name FROM schema_migrations');
    const applied = new Set(rows.map(row => row.name));
    const files = readdirSync(DIR).filter(name => /^\d{3}_[a-z0-9_]+\.sql$/.test(name)).sort();
    const pending = files.filter(name => !applied.has(name));
    if (statusOnly) {
      files.forEach(name => console.log(`${applied.has(name) ? 'uygulandı ' : 'BEKLİYOR  '} ${name}`));
      return;
    }
    for (const name of pending) {
      await withTransaction(pool, async tx => {
        await tx.query(readFileSync(join(DIR, name), 'utf8'));
        await tx.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
      });
      console.log(`uygulandı: ${name}`);
    }
    if (!pending.length) console.log('Bekleyen göç yok.');
  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [LOCK_ID]).catch(() => {});
    client.release();
  }
}

const pool = createPool();
try {
  await migrate(pool, { statusOnly: process.argv.includes('--status') });
} catch (error) {
  console.error('Göç başarısız:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
