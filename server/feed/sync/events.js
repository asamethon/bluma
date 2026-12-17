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
//
// v4 Faz 4 (kart değil, yalnız bildirim):
//   chapter_postponed  plan kalktı (next_chapter_id boşaldı) ve bölüm sayısı artmadı → yazar
//                      planı iptal etti; Hatırlat diyenlere tek bildirim, satırlar silinir.
//                      story_mutes SÜZMEZ (karar 11: kişinin kendi Hatırlat'ı bildirir).
//   premiere_opened    prömiyerli plan yayına girdi (sayı arttı, plan kalktı, planlı bölüm artık
//                      chapter_ids'te) → `premieres` odası + Hatırlat kopyası; new_chapter'dan
//                      ÖNCE işlenir (releaseChapter hatırlatma satırlarını siler). PR 4.8.
//   Plan dururken bölüm sayısı değişirse (yazar eski sürümle başka bölüm yayınladı)
//   Firestore'daki nextChapter.number düzeltilir (services/scheduledChapterWrite.js).
//   Dönüm noktaları (PR 4.12): bölüm sayısı ve farklı okur eşikleri `milestones_reached`'e
//   (services/milestones.js); ilk tam eşitleme sessiz doldurur, bildirimi API yazar.
import { postponeChapter, releaseChapter } from '../services/chapterRelease.js';
import { detectStoryMilestones } from '../services/milestones.js';
import { openPremiere } from '../services/premieres.js';
import { noopNotifier } from '../services/reportNotices.js';
import { renumberNextChapter } from '../services/scheduledChapterWrite.js';

const PREV_COLUMNS = `id, author_id, chapters_count, chapter_ids, is_completed, is_hidden,
  next_chapter_id, next_chapter_at, next_chapter_premiere, views_count`;
const CARD_TYPES = new Set(['new_story', 'new_chapter', 'story_completed']);
const shown = row => Boolean(row) && !row.is_hidden;
const epoch = date => (date instanceof Date ? Math.floor(date.getTime() / 1000) : 0);

/** Saf fark: önceki ayna satırı (yoksa null) → yeni satır → olaylar. */
export function diffStory(prev, next) {
  if (!shown(next)) return [];
  const base = { storyId: next.id, authorId: next.author_id };
  if (!shown(prev)) return [{ ...base, type: 'new_story', key: `new_story:${next.id}`, chapterId: null }];
  const events = [];
  const planned = prev.next_chapter_id;
  if (next.chapters_count > prev.chapters_count && planned && prev.next_chapter_premiere
      && next.next_chapter_id !== planned && (next.chapter_ids ?? []).includes(planned)) {
    events.push({ ...base, type: 'premiere_opened', chapterId: planned, key: `premiere_opened:${planned}` });
  }
  if (next.chapters_count > prev.chapters_count) {
    // Kalıcı kimlik listesi bölüm sayısıyla uyuşmuyorsa (eski istemci) sıra numarasıyla tekilleşir.
    const chapterId = next.chapter_ids.length === next.chapters_count ? next.chapter_ids.at(-1) : null;
    events.push({ ...base, type: 'new_chapter', chapterId,
      key: `new_chapter:${next.id}:${chapterId ?? `#${next.chapters_count}`}` });
  }
  if (next.is_completed && !prev.is_completed) {
    events.push({ ...base, type: 'story_completed', key: `story_completed:${next.id}`, chapterId: null });
  }
  if (prev.next_chapter_id && !next.next_chapter_id && next.chapters_count <= prev.chapters_count) {
    const chapterId = prev.next_chapter_id;
    events.push({ ...base, type: 'chapter_postponed', chapterId, publishAt: prev.next_chapter_at,
      key: `chapter_postponed:${chapterId}-${epoch(prev.next_chapter_at)}` });
  }
  return events;
}

/** Plan dururken bölüm sayısı değişti mi (nextChapter.number kaydı)? */
export const needsRenumber = (prev, next) => Boolean(prev?.next_chapter_id) && shown(next)
  && next.next_chapter_id === prev.next_chapter_id && next.chapters_count !== prev.chapters_count;

export async function insertEvents(db, events) {
  for (const event of events.filter(item => CARD_TYPES.has(item.type))) {
    await db.query(
      `INSERT INTO posts (author_id, kind, event_type, event_key, story_id, chapter_id)
       VALUES ($1, 'event', $2, $3, $4, $5) ON CONFLICT (event_key) DO NOTHING`,
      [event.authorId, event.type, event.key, event.storyId, event.chapterId]);
  }
}

async function afterEvents(pool, notifier, events, rows) {
  const byId = new Map(rows.map(row => [row.id, row]));
  for (const event of events) {
    if (event.type === 'premiere_opened') await openPremiere(pool, event, byId.get(event.storyId));
    if (event.type === 'new_chapter') await releaseChapter(pool, notifier, event, byId.get(event.storyId));
    if (event.type === 'chapter_postponed') await postponeChapter(pool, notifier, event, byId.get(event.storyId));
  }
}

function renumber(firestore, prev, next) {
  if (!firestore || !needsRenumber(prev, next)) return;
  void renumberNextChapter(firestore, next.id, next.next_chapter_id)
    .catch(error => console.error('[stories] nextChapter.number düzeltilemedi:', error.message));
}

async function milestones(pool, rows, options) {
  try {
    const counts = await detectStoryMilestones(pool, rows, options);
    const busy = Object.entries(counts).map(([k, n]) => `${k}:${n}`).join(' ');
    if (busy) console.log(`[milestones] ${busy}`);
  } catch (error) {
    console.error('[milestones] hikâye eşikleri işlenemedi:', error.message);
  }
}

/**
 * mirrorSource kancaları (sync/mirrorSource.js). `firestore`: Admin (nextChapter.number düzeltmesi).
 * `countReaders(storyId)`: farklı okur sayısı (dönüm noktası); yoksa okur eşiği atlanır.
 */
export function storyEventHooks(pool, { notifier = noopNotifier, firestore = null, countReaders = null } = {}) {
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
      await milestones(pool, rows, { prevById: new Map(previous.map(row => [row.id, row])), countReaders, full: true });
      if (!previous.length) {
        console.log('[stories] ilk eşitleme: olay kartı üretilmedi');
        return;
      }
      const byId = new Map(previous.map(row => [row.id, row]));
      const events = rows.flatMap(row => diffStory(byId.get(row.id) ?? null, row));
      for (const row of rows) renumber(firestore, byId.get(row.id), row);
      await insertEvents(pool, events);
      await afterEvents(pool, notifier, events, rows);
    }),
    upsert: guard(async row => {
      const { rows: [prev] } = await pool.query(`SELECT ${PREV_COLUMNS} FROM stories WHERE id = $1`, [row.id]);
      const events = diffStory(prev ?? null, row);
      renumber(firestore, prev, row);
      await milestones(pool, [row], { prevById: new Map(prev ? [[prev.id, prev]] : []), countReaders });
      await insertEvents(pool, events);
      await afterEvents(pool, notifier, events, [row]);
    }),
  };
}
