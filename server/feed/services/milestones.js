// Dönüm noktası tespiti (v4 Faz 4, PR 4.12; plan §6.6, §7). Sync süreci çağırır:
//   detectStoryMilestones     stories aynası (tam eşitleme + canlı): bölüm sayısı ve farklı okur
//   detectFollowerMilestones  follows aynası (yazıldıktan sonra): takipçi sayısı
// Geçilen eşik `milestones_reached`'e bir kez girer (anahtar: konu + tür + eşik). Bildirimi
// API'nin dakikalık işi yazar (services/milestoneDelivery.js, `milestones` bayrağı orada).
//
// Faz 4'ten önce geçilmiş eşikler kutlanmaz: bir türün İLK tam eşitlemesi (deploy sonrası ilk
// koşu) bulduğu her eşiği `silent` yazar ve türü `milestone_seeded`'a ekler. Tür tohumlanmadan
// gelen canlı geçiş de sessizdir (tam eşitleme her zaman canlı olaylardan önce koşar).
//
// "Okur" = farklı okur: stories/{id}/views doküman sayısı (viewsCount kişi başı 3'e kadar artar,
// o yüzden yalnız üst sınır). Sayım (Firestore count) yalnız viewsCount bir sonraki eşiğe
// yetişmiş VE değişmişse yapılır; tohumlamada eşiğe yetişen her hikâye için.

import { THRESHOLDS, nextThreshold, reachedThresholds } from '../lib/milestones.js';

const READER_COUNT_CONCURRENCY = 8;
const shown = row => Boolean(row) && !row.is_hidden;

async function seededKinds(db) {
  const { rows } = await db.query('SELECT kind FROM milestone_seeded');
  return new Set(rows.map(row => row.kind));
}

/** Konu başına geçilmiş eşikler: Map<`${kind}:${subject}`, number[]>. */
async function reachedBySubject(db, subjectIds) {
  if (!subjectIds.length) return new Map();
  const { rows } = await db.query(
    `SELECT subject_id, kind, array_agg(threshold) AS thresholds FROM milestones_reached
      WHERE subject_id = ANY ($1) GROUP BY subject_id, kind`, [subjectIds]);
  return new Map(rows.map(row => [`${row.kind}:${row.subject_id}`, row.thresholds]));
}

/**
 * `entries`: { kind, subjectId, userId, storyId, value }. Geçilmiş her eşik bir satır; var olan
 * atlanır. Tür tohumlanmamışsa satırlar `silent`. `seed`: bu tam eşitleme türleri tohumlar.
 * Dönen: yeni yazılan satır sayısı türe göre.
 */
export async function recordMilestones(db, entries, { seed = [] } = {}) {
  const seeded = await seededKinds(db);
  const rows = entries.flatMap(entry => reachedThresholds(entry.kind, entry.value).map(threshold => ({
    ...entry, threshold, notice: seeded.has(entry.kind) ? 'pending' : 'silent' })));
  const counts = {};
  if (rows.length) {
    const column = key => rows.map(row => row[key] ?? null);
    const { rows: inserted } = await db.query(
      `INSERT INTO milestones_reached (subject_id, kind, threshold, user_id, story_id, value, notice)
       SELECT * FROM unnest($1::text[], $2::text[], $3::int[], $4::text[], $5::text[], $6::int[], $7::text[])
       ON CONFLICT (subject_id, kind, threshold) DO NOTHING RETURNING kind, notice`,
      [column('subjectId'), column('kind'), column('threshold'), column('userId'), column('storyId'),
        column('value'), column('notice')]);
    for (const row of inserted) counts[`${row.kind}:${row.notice}`] = (counts[`${row.kind}:${row.notice}`] ?? 0) + 1;
  }
  const fresh = seed.filter(kind => !seeded.has(kind));
  if (fresh.length) {
    await db.query('INSERT INTO milestone_seeded (kind) SELECT unnest($1::text[]) ON CONFLICT DO NOTHING', [fresh]);
  }
  return counts;
}

async function mapLimited(items, limit, work) {
  const out = [];
  for (let start = 0; start < items.length; start += limit) {
    out.push(...await Promise.all(items.slice(start, start + limit).map(work)));
  }
  return out;
}

/**
 * Hikâye satırları (yeni hâl) → bölüm ve okur eşikleri. `prevById`: aynadaki önceki satırlar
 * (canlıda tek satır). `countReaders(storyId)`: farklı okur sayısı (Firestore count); yoksa okur
 * eşiği atlanır. `full`: tam eşitleme (tohumlar).
 */
export async function detectStoryMilestones(pool, rows, { prevById = new Map(), countReaders = null, full = false } = {}) {
  const stories = rows.filter(shown);
  const reached = await reachedBySubject(pool, stories.map(row => row.id));
  const done = (kind, id) => reached.get(`${kind}:${id}`) ?? [];
  const entries = [];
  const toCount = [];
  for (const row of stories) {
    const base = { subjectId: row.id, userId: row.author_id, storyId: row.id };
    const chapters = nextThreshold('chapters', done('chapters', row.id));
    if (chapters !== null && row.chapters_count >= chapters) entries.push({ ...base, kind: 'chapters', value: row.chapters_count });
    const readers = nextThreshold('story_readers', done('story_readers', row.id));
    const prev = prevById.get(row.id);
    const changed = !prev || prev.views_count !== row.views_count;
    if (countReaders && readers !== null && row.views_count >= readers && (full || changed)) toCount.push(base);
  }
  const counted = await mapLimited(toCount, READER_COUNT_CONCURRENCY, async base => {
    try {
      return { ...base, kind: 'story_readers', value: await countReaders(base.storyId) };
    } catch (error) {
      console.error(`[milestones] okur sayılamadı (${base.storyId}):`, error.message);
      return null;
    }
  });
  entries.push(...counted.filter(Boolean));
  return recordMilestones(pool, entries, { seed: full ? ['chapters', ...(countReaders ? ['story_readers'] : [])] : [] });
}

/** Takipçi eşikleri. `followeeIds` null: bütün yazarlar (tam eşitleme, tohumlar). */
export async function detectFollowerMilestones(pool, followeeIds = null) {
  const full = followeeIds === null;
  const { rows } = await pool.query(
    `SELECT f.followee_id, count(*)::int AS followers FROM follows f JOIN users u ON u.id = f.followee_id
      WHERE ($1::text[] IS NULL OR f.followee_id = ANY ($1)) GROUP BY f.followee_id HAVING count(*) >= $2`,
    [followeeIds, THRESHOLDS.followers[0]]);
  const entries = rows.map(row => ({ kind: 'followers', subjectId: row.followee_id, userId: row.followee_id,
    storyId: null, value: row.followers }));
  return recordMilestones(pool, entries, { seed: full ? ['followers'] : [] });
}

/** follows aynası kancaları (yazıldıktan sonra). Hata yansıtmayı durdurmaz. */
export function followerMilestoneHooks(pool) {
  const run = async ids => {
    try {
      const counts = await detectFollowerMilestones(pool, ids);
      const busy = Object.entries(counts).map(([k, n]) => `${k}:${n}`).join(' ');
      if (busy) console.log(`[milestones] ${busy}`);
    } catch (error) {
      console.error('[milestones] takipçi eşikleri işlenemedi:', error.message);
    }
  };
  return { afterFull: () => run(null), afterUpsert: row => run([row.followee_id]) };
}

/** Admin Firestore ile farklı okur sayısı: stories/{id}/views doküman sayısı (count sorgusu). */
export const firestoreReaderCounter = firestore => async storyId =>
  (await firestore.collection('stories').doc(storyId).collection('views').count().get()).data().count;
