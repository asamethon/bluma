// Prömiyer kapanışı (dakikalık iş, docs/V4-FAZ4-PLANI.md §4 "Kapanış", karar §12-4).
//   1. ends_at geçti → closed_at + özet dondurulur (premieres.summary); yazara tek
//      `premiere_summary` bildirimi (deterministik kimlik, `premiere` bayrağı açıkken).
//   2. Silinmemiş mesajlar Firestore'a taşınır (Admin SDK, kurallardan bağımsız): yazar adına
//      tek kök yorum "Prömiyer sohbeti · N mesaj" (premiereRoot_<bölüm>) ve her mesaj onun yanıtı
//      (premiere_<mesajId>, `premiereMessageId` alanıyla). Bildirim YOK. Sayaçlar
//      (stories.commentsCount, chapterStats.commentsCount) yalnız o transaction'da gerçekten
//      oluşan doküman kadar increment(): iş yarıda kesilip yeniden koşsa da sayaç şişmez.
//   3. Her parçadan sonra `moved_through` = son mesaj kimliği; iş kaldığı yerden sürer.
//      Hepsi bitince moved_at.
// Mesajsız odada Firestore'a hiçbir şey yazılmaz. Hikâye Firestore'da yoksa taşıma atlanır.
// Günlüğe kullanıcı kimliği yazılmaz.
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { chapterPosition } from '../lib/serialize.js';
import { computeSummary } from './premiereSummary.js';
import { readerNotice } from './readerNotices.js';

const ROOMS_PER_TURN = 5;
const CHUNK = 100;

const rootCommentId = chapterId => `premiereRoot_${chapterId}`;
const replyCommentId = messageId => `premiere_${messageId}`;

async function dueRooms(pool) {
  const { rows } = await pool.query(
    `SELECT chapter_id, story_id, author_id, starts_at, ends_at, reminded, closed_at, moved_through
       FROM premieres WHERE moved_at IS NULL AND ends_at <= now() ORDER BY ends_at LIMIT $1`, [ROOMS_PER_TURN]);
  return rows;
}

/** Odayı kapatır ve özeti dondurur. Bu çağrı kapattıysa true. */
async function closeRoom(pool, premiere) {
  if (premiere.closed_at) return false;
  const summary = await computeSummary(pool, premiere);
  const { rowCount } = await pool.query(
    `UPDATE premieres SET closed_at = now(), summary = $2 WHERE chapter_id = $1 AND closed_at IS NULL`,
    [premiere.chapter_id, JSON.stringify(summary)]);
  return rowCount === 1;
}

async function storyInfo(pool, storyId) {
  const { rows: [story] } = await pool.query(
    'SELECT title, chapter_ids, chapters_count FROM stories WHERE id = $1', [storyId]);
  return story ?? null;
}

function notifySummary(notifier, premiere, story) {
  const number = story ? chapterPosition(story.chapter_ids, story.chapters_count, premiere.chapter_id) : null;
  const notice = readerNotice({ userId: premiere.author_id, authorId: premiere.author_id, type: 'premiere_summary',
    storyId: premiere.story_id, chapterId: premiere.chapter_id, story: story?.title ?? '', chapter: number,
    chapterNumber: number });
  notifier.readerNotices([notice]).catch(error => console.error('[premiere] özet bildirimi yazılamadı:', error.message));
}

const markMoved = (pool, chapterId) => pool.query('UPDATE premieres SET moved_at = now() WHERE chapter_id = $1', [chapterId]);

/**
 * Taşıma. `firestore`: Admin Firestore. `chunk`: parça boyu (testte küçük).
 * Dönen: { moved (yeni oluşan yanıt), skipped (zaten vardı), status }.
 */
export async function moveMessages(pool, firestore, premiere, { chunk = CHUNK } = {}) {
  const chapterId = premiere.chapter_id;
  const { rows: [{ n: total }] } = await pool.query(
    'SELECT count(*) AS n FROM premiere_messages WHERE chapter_id = $1 AND deleted_at IS NULL', [chapterId]);
  if (!total) {
    await markMoved(pool, chapterId);
    return { moved: 0, skipped: 0, status: 'empty' };
  }
  const story = await storyInfo(pool, premiere.story_id);
  const position = story ? chapterPosition(story.chapter_ids, story.chapters_count, chapterId) : null;
  const storyRef = firestore.collection('stories').doc(premiere.story_id);
  const comments = storyRef.collection('comments');
  const stats = storyRef.collection('chapterStats').doc(chapterId);
  const rootRef = comments.doc(rootCommentId(chapterId));
  const base = { storyId: premiere.story_id, chapterId, likesCount: 0, isEdited: false,
    ...(position ? { chapterIndex: position - 1 } : {}) };
  const bump = (tx, count) => {
    tx.update(storyRef, { commentsCount: FieldValue.increment(count) });
    tx.set(stats, { commentsCount: FieldValue.increment(count) }, { merge: true });
  };

  const root = await firestore.runTransaction(async tx => {
    const [storySnap, rootSnap] = await tx.getAll(storyRef, rootRef);
    if (!storySnap.exists) return 'story_missing';
    if (rootSnap.exists) {
      const data = rootSnap.data();
      return data.premiereRoot === chapterId && data.userId === premiere.author_id ? 'ok' : 'conflict';
    }
    const at = Timestamp.fromDate(premiere.starts_at);
    tx.create(rootRef, { ...base, userId: premiere.author_id, parentId: null, content: `Prömiyer sohbeti · ${total} mesaj`,
      premiereRoot: chapterId, premiereMessages: total, createdAt: at, updatedAt: at });
    bump(tx, 1);
    return 'ok';
  });
  if (root === 'story_missing') {
    await markMoved(pool, chapterId);
    return { moved: 0, skipped: 0, status: 'story_missing' };
  }
  if (root === 'conflict') throw new Error(`kök yorum kimliği başka bir yorumda (${chapterId})`);

  let through = Number(premiere.moved_through ?? 0);
  const result = { moved: 0, skipped: 0, status: 'moved' };
  for (;;) {
    const { rows } = await pool.query(
      `SELECT id, user_id, body, quote_text, created_at FROM premiere_messages
        WHERE chapter_id = $1 AND id > $2 AND deleted_at IS NULL ORDER BY id LIMIT $3`, [chapterId, through, chunk]);
    if (!rows.length) break;
    const refs = rows.map(row => comments.doc(replyCommentId(row.id)));
    const created = await firestore.runTransaction(async tx => {
      const snaps = await tx.getAll(...refs);
      let count = 0;
      snaps.forEach((snap, index) => {
        if (snap.exists) return;
        const row = rows[index];
        const at = Timestamp.fromDate(row.created_at);
        tx.create(refs[index], { ...base, userId: row.user_id, parentId: rootRef.id, content: row.body,
          premiereMessageId: String(row.id), ...(row.quote_text ? { quoteText: row.quote_text } : {}),
          createdAt: at, updatedAt: at });
        count += 1;
      });
      if (count) bump(tx, count);
      return count;
    });
    result.moved += created;
    result.skipped += rows.length - created;
    through = rows.at(-1).id;
    await pool.query('UPDATE premieres SET moved_through = $2 WHERE chapter_id = $1', [chapterId, through]);
  }
  await markMoved(pool, chapterId);
  return result;
}

/**
 * Dakikalık tur. context: { pool, firestore (Admin Firestore'u döndüren fonksiyon), notifier, flags }.
 * Firestore yalnız taşınacak mesaj varsa kurulur. Dönen: { closed, moved, failed }.
 */
export async function closeDuePremieres({ pool, firestore, notifier, flags = {} }) {
  const counts = { closed: 0, moved: 0, failed: 0 };
  for (const premiere of await dueRooms(pool)) {
    try {
      if (await closeRoom(pool, premiere)) {
        counts.closed += 1;
        if (flags.premiere === true) notifySummary(notifier, premiere, await storyInfo(pool, premiere.story_id));
      }
      const { rows: [{ n }] } = await pool.query(
        'SELECT count(*) AS n FROM premiere_messages WHERE chapter_id = $1 AND deleted_at IS NULL', [premiere.chapter_id]);
      if (n && !firestore) continue;
      const result = await moveMessages(pool, n ? firestore() : null, premiere);
      counts.moved += result.moved;
    } catch (error) {
      counts.failed += 1;
      console.error(`[premiere] ${premiere.story_id}/${premiere.chapter_id} kapanış/taşıma başarısız:`, error.message);
    }
  }
  return counts;
}

/** /health: süresi 15 dk'dan önce dolmuş ama taşınmamış oda (taşıma takıldı). */
export async function premiereHealth(pool) {
  const { rows: [row] } = await pool.query(
    `SELECT count(*) FILTER (WHERE ends_at > now() AND closed_at IS NULL) AS open,
            count(*) FILTER (WHERE moved_at IS NULL AND ends_at < now() - interval '15 minutes') AS stuck
       FROM premieres WHERE moved_at IS NULL`);
  return { open: row.open, stuck: row.stuck };
}
