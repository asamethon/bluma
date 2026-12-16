// Yansıyan tabloların SQL tarifleri ve yazıcıları. Sütun adları
// mappers.js'in döndürdüğü satır anahtarlarıyla birebir aynıdır.
import { withTransaction } from '../db.js';

const TABLES = {
  users: { keys: ['id'], columns: ['id', 'username', 'display_name', 'profile_image', 'private_account',
    'discoverable', 'board_posts', 'show_in_loyal_readers', 'created_at'] },
  follows: { keys: ['follower_id', 'followee_id'], columns: ['follower_id', 'followee_id', 'created_at'] },
  blocks: { keys: ['blocker_id', 'blocked_id'], columns: ['blocker_id', 'blocked_id', 'created_at'] },
  conversations: { keys: ['id'], columns: ['id', 'author_id', 'board_owner_id', 'title', 'content', 'image',
    'likes_count', 'comments_count', 'is_active', 'created_at', 'updated_at'] },
  stories: { keys: ['id'], columns: ['id', 'author_id', 'title', 'cover_image', 'category', 'chapters_count',
    'views_count', 'reading_time', 'is_completed', 'is_adult', 'is_hidden', 'chapter_ids', 'chapter_titles',
    'next_chapter_id', 'next_chapter_at', 'next_chapter_premiere', 'created_at', 'updated_at'] },
  // v4 Faz 4
  chapter_extras_mirror: { keys: ['chapter_id'], columns: ['chapter_id', 'story_id', 'song', 'mood', 'has_poll',
    'updated_at'] },
  story_mutes: { keys: ['story_id', 'user_id'], columns: ['story_id', 'user_id', 'created_at'] },
};

function upsertSql(table) {
  const { keys, columns } = TABLES[table];
  const params = columns.map((_, i) => `$${i + 1}`).join(', ');
  const updates = columns.filter(c => !keys.includes(c)).map(c => `${c} = EXCLUDED.${c}`);
  if (table === 'users' || table === 'stories') updates.push('synced_at = now()');
  const onConflict = updates.length ? `DO UPDATE SET ${updates.join(', ')}` : 'DO NOTHING';
  return `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${params})
          ON CONFLICT (${keys.join(', ')}) ${onConflict}`;
}

const SQL = Object.fromEntries(Object.keys(TABLES).map(table => [table, {
  upsert: upsertSql(table),
  remove: `DELETE FROM ${table} WHERE ${TABLES[table].keys.map((k, i) => `${k} = $${i + 1}`).join(' AND ')}`,
}]));

export async function upsertRow(db, table, row) {
  await db.query(SQL[table].upsert, TABLES[table].columns.map(c => row[c] ?? null));
}

export async function removeRow(db, table, key) {
  await db.query(SQL[table].remove, key);
}

/**
 * Tam eşitleme: anlık görüntüdeki her satırı yazar, görüntüde OLMAYAN
 * satırları siler (sync kapalıyken silinenler). Tek transaction: okuyucular
 * yarım tablo görmez.
 */
export async function replaceAll(pool, table, rows) {
  const { keys } = TABLES[table];
  return withTransaction(pool, async tx => {
    for (const row of rows) await upsertRow(tx, table, row);
    const keyArrays = keys.map(k => rows.map(row => row[k]));
    const unnest = keys.map((_, i) => `$${i + 1}::text[]`).join(', ');
    const match = keys.map((k, i) => `t.${k} = k.c${i}`).join(' AND ');
    const alias = keys.map((_, i) => `c${i}`).join(', ');
    const { rowCount } = await tx.query(
      `DELETE FROM ${table} t WHERE NOT EXISTS (
         SELECT 1 FROM unnest(${unnest}) AS k(${alias}) WHERE ${match})`,
      keyArrays,
    );
    return rowCount;
  });
}

export async function recordSync(pool, source, { full = false, event = false, rows } = {}) {
  await pool.query(
    `INSERT INTO sync_state (source, heartbeat_at, last_event_at, last_full_sync_at, row_count)
     VALUES ($1, now(), CASE WHEN $2 THEN now() END, CASE WHEN $3 THEN now() END, $4)
     ON CONFLICT (source) DO UPDATE SET
       heartbeat_at = now(),
       last_event_at = CASE WHEN $2 THEN now() ELSE sync_state.last_event_at END,
       last_full_sync_at = CASE WHEN $3 THEN now() ELSE sync_state.last_full_sync_at END,
       row_count = COALESCE($4, sync_state.row_count)`,
    [source, event, full, rows ?? null],
  );
}
