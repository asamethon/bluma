// Planlı yayın testlerinin ortak tohumu (scheduledPublish + publishNow, Firestore emülatörü).
import { Timestamp } from 'firebase-admin/firestore';
import { storyRow } from '../sync/mappers.js';
import { upsertRow } from '../sync/tables.js';

export const past = () => Timestamp.fromMillis(Date.now() - 60_000);
export const chapter = (id, title, content) => ({ id, title, content });
export const C1 = chapter('c1', 'Gar', 'Şehrin ışıkları söndüğünde İpek pencereyi araladı.');
export const C2 = chapter('c2', 'Vagon', 'Rüzgâr sararmış bir mektup getirdi.\n\nÇağrı sustu.');

export async function waitFor(check, ms = 3000) {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error('beklenen olmadı');
    await new Promise(resolve => setTimeout(resolve, 20));
  }
}

/** db(): { pool, firestore } (testin before'unda kurulur). */
export function scheduledFixtures(db) {
  const story = id => db().firestore.collection('stories').doc(id);

  /** Yayında `published` bölüm; planlı c3; taslakta yazarın üzerinde çalıştığı d4 (isteğe bağlı). */
  async function plant(id, { published = [C1, C2], draftExtra = true, plan = {}, storyExtra = {}, scheduled = {} } = {}) {
    const ref = story(id);
    const publishAt = plan.publishAt ?? past();
    const data = {
      authorId: 'yazar', title: `Hikâye ${id}`, isPublished: true, chaptersInSubcollection: true,
      chaptersCount: published.length, chapterTitles: published.map(item => item.title),
      chapterIds: published.map(item => item.id), lastNotifiedChapterCount: published.length,
      nextChapter: { chapterId: 'c3', number: published.length + 1, title: 'Üçüncü Durak', publishAt, premiere: true, ...plan },
      ...storyExtra,
    };
    const batch = db().firestore.batch();
    batch.set(ref, data);
    published.forEach((item, index) => batch.set(ref.collection('chapters').doc(String(index)),
      { sourceId: item.id, title: item.title, content: item.content, order: index }));
    const draft = draftExtra ? [...published, chapter('d4', 'Taslak', 'Henüz bitmedi.')] : published;
    draft.forEach((item, index) => batch.set(ref.collection('draftChapters').doc(String(index)),
      { sourceId: item.id, title: item.title, content: item.content, order: index }));
    batch.set(ref.collection('draftChapters').doc('_meta'), { chaptersCount: draft.length });
    batch.set(ref.collection('scheduledChapters').doc('c3'), { sourceId: 'c3', title: 'Üçüncü Durak',
      content: 'Tren durdu.\n\n[[img:https://x/y.webp]]\n\nKapı açıldı.', wordCount: 4, publishAt, premiere: true,
      updatedAt: Timestamp.now(), ...scheduled });
    await batch.commit();
    // Ayna (sync'in yazacağı satır): planlı bölüm zamanı geçmiş.
    await upsertRow(db().pool, 'stories', storyRow(await ref.get()));
    await db().pool.query(`UPDATE stories SET next_chapter_at = now() - interval '1 minute' WHERE id = $1`, [id]);
  }

  const docs = async (id, group) => (await story(id).collection(group).get()).docs
    .filter(doc => doc.id !== '_meta').sort((a, b) => Number(a.id) - Number(b.id)).map(doc => doc.data());
  const release = async chapterId => (await db().pool.query(
    'SELECT status, detail, attempts FROM scheduled_releases WHERE chapter_id = $1', [chapterId])).rows[0];

  return { story, plant, docs, release };
}
