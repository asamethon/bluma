// Sadık Okur uçları (v4 Faz 4, PR 4.11; plan §6.5, §7). Sözleşme: docs/AKIS-API.md.
//   loyalReaders  hikâyenin listesi (gecelik `loyal_readers`) + girişliyse izleyicinin durumu
//   userBadges    profil rozetleri: güncel Sadık Okur sıraları + İlk okurlardan (prömiyer)
// Liste herkese açık ama okuma anında da süzülür: gizli hesaba geçen, listelerde görünmeyi
// kapatan ya da izleyiciyle arasında engel olan gece beklenmeden düşer (sıra numarası gecelik
// kalır). Yetişkin hikâyede liste yok: uç boş döner (karar §12-6).
import { privateOk, notBlocked } from '../lib/visibility.js';
import { userRef } from '../lib/serialize.js';
import { HttpError } from './createPost.js';
import { LOYAL_LIST_SIZE, LOYAL_MIN_CHAPTERS, rankingSql } from './loyalRanking.js';
import { readableStory } from './readerAccess.js';

/** İzleyicinin sırası bu sınırın altındaysa `me` dönmez (istemci "Okudukça yaklaşırsın"). */
const ME_RANK_LIMIT = 20;
const BADGE_LIMIT = 50;

export async function loyalReaders(pool, viewer, storyId) {
  const story = await readableStory(pool, storyId, viewer);
  if (!story) throw new HttpError(404, 'story_not_found');
  const { rows: [meta] } = await pool.query('SELECT is_adult FROM stories WHERE id = $1', [storyId]);
  if (meta.is_adult) return { readers: [] };
  const { rows } = await pool.query(
    `SELECT l.user_id, l.rank, l.chapters, l.rereads, u.username, u.display_name, u.profile_image
       FROM loyal_readers l JOIN users u ON u.id = l.user_id
      WHERE l.story_id = $1 AND NOT u.private_account AND u.show_in_loyal_readers
        AND ${notBlocked('l.user_id', '$2')}
      ORDER BY l.rank`, [storyId, viewer]);
  const readers = rows.map(row => ({
    user: userRef(row.user_id, row.username, row.display_name, row.profile_image),
    rank: row.rank, chapters: row.chapters, rereads: row.rereads,
  }));
  if (!viewer) return { readers };
  const me = await viewerStanding(pool, viewer, story);
  return me ? { readers, me } : { readers };
}

/**
 * İzleyicinin durumu. Listedeyse gecelik sıra ve `toGo: 0`. Değilse canlı sıra (en az 1 bölüm
 * bitirenler arasında) ve listeye girmek için daha okunacak bölüm: en az 3 bölüm ve bugünkü
 * 5.'yi geçmek. Kalan yayındaki bölüm yetmiyorsa `toGo: null`. Sıra 20'nin altındaysa null.
 */
async function viewerStanding(pool, viewer, story) {
  const { rows: [listed] } = await pool.query(
    'SELECT rank FROM loyal_readers WHERE story_id = $1 AND user_id = $2', [story.id, viewer]);
  const { rows } = await pool.query(`SELECT * FROM (${rankingSql}) r ORDER BY rank`, [[story.id], 1]);
  const mine = rows.find(row => row.user_id === viewer);
  if (listed && mine) return { rank: listed.rank, toGo: 0, listed: true };
  if (!mine || mine.rank > ME_RANK_LIMIT) return null;
  const fifth = rows[LOYAL_LIST_SIZE - 1];
  let toGo = Math.max(LOYAL_MIN_CHAPTERS - mine.chapters, 0);
  const enteringTonight = mine.rank <= LOYAL_LIST_SIZE && toGo === 0;
  if (!enteringTonight && fifth && fifth.user_id !== viewer) toGo = Math.max(toGo, fifth.chapters - mine.chapters + 1, 1);
  if (mine.chapters + toGo > story.chapter_ids.length) toGo = null;
  return { rank: mine.rank, toGo, listed: false };
}

export async function userBadges(pool, viewer, userId) {
  const { rows: [target] } = await pool.query(
    `SELECT u.show_in_loyal_readers FROM users u
      WHERE u.id = $1 AND ${notBlocked('u.id', '$2')} AND ${privateOk('u', 'u.id', '$2')}`, [userId, viewer]);
  if (!target) return { badges: [] };
  const { rows } = await pool.query(
    `SELECT b.kind, b.chapter_id, COALESCE(l.rank, b.rank) AS rank, s.id, s.title, s.cover_image
       FROM reader_badges b
       JOIN stories s ON s.id = b.story_id
       LEFT JOIN loyal_readers l ON b.kind = 'loyal_reader' AND l.story_id = b.story_id AND l.user_id = b.user_id
      WHERE b.user_id = $1 AND NOT s.is_hidden AND NOT s.is_adult AND ${notBlocked('s.author_id', '$2')}
        AND (b.kind = 'first_reader' OR (l.user_id IS NOT NULL AND $3::boolean))
      ORDER BY (b.kind = 'loyal_reader') DESC, COALESCE(l.rank, b.rank), b.awarded_at DESC
      LIMIT ${BADGE_LIMIT}`, [userId, viewer, target.show_in_loyal_readers]);
  return {
    badges: rows.map(row => ({
      kind: row.kind,
      story: { id: row.id, title: row.title, coverImage: row.cover_image ?? null },
      ...(row.kind === 'first_reader' ? { chapterId: row.chapter_id } : {}),
      rank: row.rank,
    })),
  };
}
