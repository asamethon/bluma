// Hikâye aynasındaki değişikliklerden olay kartları (FeedEventCard):
//   new_story        hikâye yayına girdi (ya da gizlilikten çıktı)
//   new_chapter      bölüm sayısı arttı (tek kart: en son bölüm)
//   story_completed  "tamamlandı" işaretlendi
//
// Olay kartı yazarın adına bir `posts` satırıdır (kind = 'event'); aynı
// olay `event_key` ile tekilleşir, sync yeniden başlasa da kopya çıkmaz.
// İlk kurulumdaki tam eşitlemede (ayna boşken) olay üretilmez: yoksa
// bütün eski hikâyeler bir anda "yeni" görünürdü.
//
// Olay üretimi aynayı bekletmez: hata loglanır, yansıtma sürer.
//
// v4 Faz 3: `new_chapter` olayında hikâyenin açık anketleri kapanır, "Hatırlat"
// ve "Haber ver" izleyicilerine kişi başına tek bildirim gider (services/chapterRelease.js).
import { releaseChapter } from '../services/chapterRelease.js';
import { noopNotifier } from '../services/reportNotices.js';

const PREV_COLUMNS = 'id, author_id, chapters_count, chapter_ids, is_completed, is_hidden';
const shown = row => Boolean(row) && !row.is_hidden;

/** Saf fark: önceki ayna satırı (yoksa null) → yeni satır → olaylar. */
export function diffStory(prev, next) {
  if (!shown(next)) return [];
  const base = { storyId: next.id, authorId: next.author_id };
  if (!shown(prev)) return [{ ...base, type: 'new_story', key: `new_story:${next.id}`, chapterId: null }];
  const events = [];
  if (next.chapters_count > prev.chapters_count) {
    // Kalıcı kimlik listesi bölüm sayısıyla uyuşmuyorsa (eski istemci) sıra numarasıyla tekilleşir.
    const chapterId = next.chapter_ids.length === next.chapters_count ? next.chapter_ids.at(-1) : null;
    events.push({ ...base, type: 'new_chapter', chapterId,
      key: `new_chapter:${next.id}:${chapterId ?? `#${next.chapters_count}`}` });
  }
  if (next.is_completed && !prev.is_completed) {
    events.push({ ...base, type: 'story_completed', key: `story_completed:${next.id}`, chapterId: null });
  }
  return events;
}

export async function insertEvents(db, events) {
  for (const event of events) {
    await db.query(
      `INSERT INTO posts (author_id, kind, event_type, event_key, story_id, chapter_id)
       VALUES ($1, 'event', $2, $3, $4, $5) ON CONFLICT (event_key) DO NOTHING`,
      [event.authorId, event.type, event.key, event.storyId, event.chapterId]);
  }
}

async function afterEvents(pool, notifier, events, rows) {
  const byId = new Map(rows.map(row => [row.id, row]));
  for (const event of events.filter(item => item.type === 'new_chapter')) {
    await releaseChapter(pool, notifier, event, byId.get(event.storyId));
  }
}

/** mirrorSource kancaları (sync/mirrorSource.js). */
export function storyEventHooks(pool, { notifier = noopNotifier } = {}) {
  const guard = work => async arg => {
    try {
      await work(arg);
    } catch (error) {
      console.error('[stories] olay kartı üretilemedi:', error.message);
    }
  };
  return {
    full: guard(async rows => {
      const { rows: previous } = await pool.query(`SELECT ${PREV_COLUMNS} FROM stories`);
      if (!previous.length) {
        console.log('[stories] ilk eşitleme: olay kartı üretilmedi');
        return;
      }
      const byId = new Map(previous.map(row => [row.id, row]));
      const events = rows.flatMap(row => diffStory(byId.get(row.id) ?? null, row));
      await insertEvents(pool, events);
      await afterEvents(pool, notifier, events, rows);
    }),
    upsert: guard(async row => {
      const { rows: [prev] } = await pool.query(`SELECT ${PREV_COLUMNS} FROM stories WHERE id = $1`, [row.id]);
      const events = diffStory(prev ?? null, row);
      await insertEvents(pool, events);
      await afterEvents(pool, notifier, events, [row]);
    }),
  };
}
