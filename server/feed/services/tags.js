// Gündem (son 24 saatin etiketleri) ve etiket sayfası.
// Etiketler geneldir: etkinlik etiketi bu fazda yok (Olustur-Etkinlik ve
// Etiket-Etkinlik ekranları kapsam dışı).
import { decodeCursor, encodeCursor } from '../lib/cursor.js';
import { postItems } from '../lib/hydrate.js';
import { engagementSql } from '../lib/ranking.js';
import { discoverable } from '../lib/visibility.js';

const TRENDING_LIMIT = 10;

/**
 * Son 24 saatte en çok gönderi alan etiketler. Gizli hesaplar sayılmaz
 * (4 Aralık kararı); izleyicinin engelledikleri ve sessize aldıkları da.
 * category: etiketli gönderilerin bağlı/ekli hikâyelerinde en sık tür.
 */
export async function trending(db, viewer) {
  const { rows } = await db.query(
    `WITH recent AS (
       SELECT pt.tag, p.id, COALESCE(s.category, ls.category) AS category
         FROM post_tags pt
         JOIN posts p ON p.id = pt.post_id
         LEFT JOIN users u ON u.id = p.author_id
         LEFT JOIN stories s ON s.id = p.story_id
         LEFT JOIN stories ls ON ls.id = p.link_story_id
        WHERE pt.created_at > now() - interval '24 hours'
          AND ${discoverable('p', 'u', '$1')})
     SELECT tag, count(*) AS posts24h, mode() WITHIN GROUP (ORDER BY category) AS category
       FROM recent GROUP BY tag
      ORDER BY posts24h DESC, tag LIMIT ${TRENDING_LIMIT}`, [viewer]);
  if (!rows.length) return { items: [] };
  const { rows: totals } = await db.query(
    `SELECT pt.tag, count(*) AS total FROM post_tags pt JOIN posts p ON p.id = pt.post_id
       LEFT JOIN users u ON u.id = p.author_id
      WHERE pt.tag = ANY ($2) AND ${discoverable('p', 'u', '$1')} GROUP BY pt.tag`,
    [viewer, rows.map(row => row.tag)]);
  const total = new Map(totals.map(row => [row.tag, row.total]));
  return { items: rows.map(row => ({ tag: row.tag, posts24h: row.posts24h,
    totalPosts: total.get(row.tag) ?? row.posts24h, category: row.category })) };
}

/** Etiket sayfası. sort: popular (etkileşim) | new (en yeni). */
export async function tagPage(db, viewer, tag, { sort = 'popular', cursor: raw, limit }) {
  const popular = sort !== 'new';
  const cursor = decodeCursor(raw, popular ? { e: 'number', id: 'number' } : { id: 'number' });
  const eng = engagementSql('p');
  // Her sıralamanın kendi imleç parametreleri ($3, $4); kullanılmayan parametre Postgres'te hata verir.
  const after = popular ? `($3::int IS NULL OR (${eng}, p.id) < ($3::int, $4::bigint))` : '($3::bigint IS NULL OR p.id < $3::bigint)';
  const params = popular ? [cursor?.e ?? null, cursor?.id ?? null] : [cursor?.id ?? null];
  const { rows } = await db.query(
    `SELECT p.id, ${eng} AS e FROM post_tags pt JOIN posts p ON p.id = pt.post_id
       LEFT JOIN users u ON u.id = p.author_id
      WHERE pt.tag = $2 AND ${discoverable('p', 'u', '$1')} AND ${after}
      ORDER BY ${popular ? `${eng} DESC, p.id DESC` : 'p.id DESC'} LIMIT ${limit}`,
    [viewer, tag, ...params]);
  const last = rows.at(-1);
  const page = {
    items: await postItems(db, rows.map(row => row.id), viewer),
    nextCursor: rows.length === limit ? encodeCursor(popular ? { e: last.e, id: last.id } : { id: last.id }) : null,
  };
  if (raw) return page;
  // İlk sayfada başlık: "214 gönderi · son 24 saatte 38" ve sessize alma durumu.
  const { rows: [header] } = await db.query(
    `SELECT count(*) AS total, count(*) FILTER (WHERE p.created_at > now() - interval '24 hours') AS last24h,
            EXISTS (SELECT 1 FROM tag_mutes WHERE user_id = $1 AND tag = $2) AS muted
       FROM post_tags pt JOIN posts p ON p.id = pt.post_id LEFT JOIN users u ON u.id = p.author_id
      WHERE pt.tag = $2 AND ${discoverable('p', 'u', '$1')}`, [viewer, tag]);
  return { tag: { name: tag, totalPosts: header.total, posts24h: header.last24h, muted: header.muted }, ...page };
}
