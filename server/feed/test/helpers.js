// Test yardımcıları: ayrı bir test veritabanı (TEST_DATABASE_URL), her
// dosyada şema sıfırdan kurulur. Canlı ya da geliştirme veritabanına
// ASLA bağlanma: şema düşürülür.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { createApp } from '../app.js';

pg.types.setTypeParser(pg.types.builtins.INT8, value => Number(value));

export const TEST_DB = process.env.TEST_DATABASE_URL;
export const MEDIA = 'https://media.test/';
const MIGRATIONS = join(dirname(fileURLToPath(import.meta.url)), '..', 'migrations');

export async function setupDb() {
  if (!TEST_DB || !/test/.test(TEST_DB)) throw new Error('TEST_DATABASE_URL, adında "test" geçen bir veritabanı olmalı.');
  const pool = new pg.Pool({ connectionString: TEST_DB, max: 5 });
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  for (const name of readdirSync(MIGRATIONS).filter(file => file.endsWith('.sql')).sort()) {
    await pool.query(readFileSync(join(MIGRATIONS, name), 'utf8'));
  }
  return pool;
}

/** Sahte token: "Bearer ali" → uid ali; "Bearer admin:ali" → admin claim'li. */
const fakeVerify = async req => {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  if (!token || token === 'bad') return null;
  return token.startsWith('admin:') ? { sub: token.slice(6), admin: true } : { sub: token };
};

/** Uygulamayı rastgele portta açar; `call(method, path, { as, body })`. */
export async function startApp(pool, {
  notifier, songs, firestore, limitScale = 1000, flags = { feed: true }, noticeAllowlist = null, feedNotices = false,
} = {}) {
  const app = createApp({ pool, verifyClaims: fakeVerify, mediaOrigin: MEDIA, flags,
    limitScale, notifier, songs, firestore, noticeAllowlist, feedNotices });
  const server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, { as, body } = {}) => {
    const headers = { 'content-type': 'application/json' };
    if (as) headers.authorization = `Bearer ${as}`;
    const res = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  };
  return { call, close: () => new Promise(resolve => server.close(resolve)) };
}

export const seed = {
  user: (db, id, extra = {}) => db.query(
    `INSERT INTO users (id, username, display_name, private_account, show_in_loyal_readers, created_at)
     VALUES ($1, $2, $3, $4, $5, now())`,
    [id, extra.username ?? id, extra.displayName ?? id.toUpperCase(), extra.private ?? false, extra.loyalVisible ?? true]),
  follow: (db, follower, followee) => db.query('INSERT INTO follows (follower_id, followee_id) VALUES ($1, $2)', [follower, followee]),
  block: (db, blocker, blocked) => db.query('INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)', [blocker, blocked]),
  story: (db, id, author, extra = {}) => db.query(
    `INSERT INTO stories (id, author_id, title, category, chapters_count, chapter_ids, chapter_titles, is_hidden, is_adult)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [id, author, extra.title ?? `Hikâye ${id}`, extra.category ?? 'mystery', (extra.chapters ?? ['c1', 'c2', 'c3']).length,
      extra.chapters ?? ['c1', 'c2', 'c3'], (extra.chapters ?? ['c1', 'c2', 'c3']).map((_, i) => `Bölüm ${i + 1}`),
      extra.hidden ?? false, extra.adult ?? false]),
  board: (db, id, author, owner, at = new Date()) => db.query(
    `INSERT INTO conversations (id, author_id, board_owner_id, title, content, created_at)
     VALUES ($1, $2, $3, '', $4, $5)`, [id, author, owner, `pano ${id}`, at]),
  /** Gönderiyi geçmişe taşır (sıralama testleri). */
  age: (db, postId, hours) => db.query(
    `UPDATE posts SET created_at = now() - make_interval(hours => $2) WHERE id = $1`, [Number(postId), hours]),
};

/** Kısa yol: gönderi oluştur, kartı döndür. */
export async function post(call, as, body) {
  const res = await call('POST', '/v1/posts', { as, body: typeof body === 'string' ? { body } : body });
  if (res.status !== 201) throw new Error(`gönderi oluşturulamadı: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.post;
}

export const ids = page => page.items.map(item => item.post?.id ?? item.board?.id);
