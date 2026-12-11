// Prömiyer odası çekirdeği (v4 Faz 4, PR 4.8, docs/V4-FAZ4-PLANI.md §4).
//   openPremiere      sync: prömiyerli bölüm yayına girdi → oda (1 saat) + Hatırlat kopyası
//   enterRoom         uçların ortak kapısı: oda var, hikâye okunur (yazarla engel yok),
//                     okur bölümü bitirmiş mi (chapter_finishes), yazar her zaman girer
//   assignFirstReader bitiş ucu: prömiyer penceresinde ilk 50'ye sıra (oda başına kilit)
//   createRoomCounter "N kişi burada": son 2 dk'da odayı yoklayanlar, bellekte, 15 sn önbellek
// Bayrak (`premiere`) uçlarda denetlenir (routes/premiere.js, routes/author.js); sync odayı
// bayraktan bağımsız açar (mesaj olmadan kapanışta Firestore'a hiçbir şey yazılmaz).
import { withTransaction } from '../db.js';
import { HttpError } from './createPost.js';
import { WAITING_THRESHOLD } from './nextChapter.js';
import { readableStory } from './readerAccess.js';

const FIRST_READERS = 50;
/** Oda süresi (dk). Yerel denemede kısaltılır: PREMIERE_MINUTES=5 (sync süreci). */
const premiereMinutes = () => {
  const value = Number(process.env.PREMIERE_MINUTES);
  return Number.isInteger(value) && value > 0 && value <= 24 * 60 ? value : 60;
};

/**
 * `event`: { storyId, chapterId }; `story`: YENİ ayna satırı. İdempotent: oda zaten
 * varsa dokunulmaz. Hatırlat satırları releaseChapter silmeden önce kopyalanır.
 */
export async function openPremiere(pool, event, story) {
  return withTransaction(pool, async tx => {
    const { rowCount } = await tx.query(
      `INSERT INTO premieres (chapter_id, story_id, author_id, starts_at, ends_at)
       VALUES ($1, $2, $3, now(), now() + make_interval(mins => $4)) ON CONFLICT (chapter_id) DO NOTHING`,
      [event.chapterId, event.storyId, story.author_id, premiereMinutes()]);
    if (!rowCount) return false;
    await tx.query(
      `INSERT INTO premiere_reminded (chapter_id, user_id)
       SELECT chapter_id, user_id FROM chapter_watchers WHERE chapter_id = $1 AND reason = 'reminder'
       ON CONFLICT DO NOTHING`, [event.chapterId]);
    await tx.query(
      `UPDATE premieres SET reminded = (SELECT count(*) FROM premiere_reminded WHERE chapter_id = $1)
        WHERE chapter_id = $1`, [event.chapterId]);
    return true;
  });
}

/** open: pencerede ve kapanmamış · closed: süre doldu ya da kapanış işi geçti. */
export function roomState(premiere, now = new Date()) {
  if (premiere.closed_at || premiere.ends_at <= now) return 'closed';
  return premiere.starts_at <= now ? 'open' : 'closed';
}

const PREMIERE_COLUMNS = `chapter_id, story_id, author_id, starts_at, ends_at, reminded, closed_at, moved_at, summary`;

/**
 * Dönen: { premiere, story, isAuthor, finished, state }. Oda yoksa, hikâye gizliyse ya da
 * yazarla izleyici arasında engel varsa 404 (odanın varlığı da ele verilmez).
 */
export async function enterRoom(db, viewer, chapterId) {
  const { rows: [premiere] } = await db.query(
    `SELECT ${PREMIERE_COLUMNS} FROM premieres WHERE chapter_id = $1`, [chapterId]);
  const story = premiere ? await readableStory(db, premiere.story_id, viewer) : null;
  if (!premiere || !story) throw new HttpError(404, 'premiere_not_found');
  const isAuthor = premiere.author_id === viewer;
  let finished = isAuthor;
  if (!isAuthor) {
    const { rows } = await db.query(
      'SELECT 1 FROM chapter_finishes WHERE chapter_id = $1 AND user_id = $2', [chapterId, viewer]);
    finished = rows.length > 0;
  }
  return { premiere, story, isAuthor, finished, state: roomState(premiere) };
}

/** Okur bölümü bitirmemişse 403 locked (yazar her zaman geçer). */
export async function enterUnlocked(db, viewer, chapterId) {
  const room = await enterRoom(db, viewer, chapterId);
  if (!room.finished) throw new HttpError(403, 'locked');
  return room;
}

/**
 * Bitiş ucunun prömiyer kısmı: pencere açıksa ilk 50'ye sıra. Sıra oda başına
 * `pg_advisory_xact_lock` altında `count(*) + 1`: eşzamanlı bitişler çakışmaz.
 * Zaten sırası olan aynı sırayı alır. Rozet (`first_reader`) aynı transaction'da.
 * Dönen: sıra (1-50) ya da null.
 */
export async function assignFirstReader(pool, viewer, chapterId) {
  const { rows: [premiere] } = await pool.query(
    `SELECT story_id FROM premieres
      WHERE chapter_id = $1 AND closed_at IS NULL AND starts_at <= now() AND ends_at > now()`, [chapterId]);
  if (!premiere) return null;
  return withTransaction(pool, async tx => {
    await tx.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`premiere:${chapterId}`]);
    const { rows: [mine] } = await tx.query(
      'SELECT rank FROM premiere_first_readers WHERE chapter_id = $1 AND user_id = $2', [chapterId, viewer]);
    if (mine) return mine.rank;
    const { rows: [{ taken }] } = await tx.query(
      'SELECT count(*) AS taken FROM premiere_first_readers WHERE chapter_id = $1', [chapterId]);
    if (taken >= FIRST_READERS) return null;
    const rank = taken + 1;
    await tx.query('INSERT INTO premiere_first_readers (chapter_id, user_id, rank) VALUES ($1, $2, $3)',
      [chapterId, viewer, rank]);
    await tx.query(
      `INSERT INTO reader_badges (user_id, kind, story_id, chapter_id, rank) VALUES ($1, 'first_reader', $2, $3, $4)
       ON CONFLICT DO NOTHING`, [viewer, premiere.story_id, chapterId, rank]);
    return rank;
  });
}

const PRESENT_MS = 2 * 60_000;
const COUNT_CACHE_MS = 15_000;

/**
 * Oda başına "burada" sayacı (presence deseni): yoklayan kişi kaydedilir, sayı 15 sn
 * önbellekli, eşiğin (3) altı null. Tek süreç çalıştığı için bellekte yeterli.
 */
export function createRoomCounter(now = () => Date.now()) {
  const rooms = new Map();
  const counts = new Map();
  return {
    seen(chapterId, uid) {
      if (!rooms.has(chapterId)) rooms.set(chapterId, new Map());
      rooms.get(chapterId).set(uid, now());
      if (rooms.size > 500) rooms.delete(rooms.keys().next().value);
    },
    count(chapterId) {
      const hit = counts.get(chapterId);
      if (hit && now() - hit.at < COUNT_CACHE_MS) return hit.value;
      const room = rooms.get(chapterId) ?? new Map();
      for (const [uid, at] of room) if (now() - at > PRESENT_MS) room.delete(uid);
      const value = room.size >= WAITING_THRESHOLD ? room.size : null;
      counts.set(chapterId, { value, at: now() });
      if (counts.size > 500) counts.clear();
      return value;
    },
  };
}
