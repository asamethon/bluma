// Planlı bölümü yayına alan Firestore transaction'ı (Admin SDK). Kurallar
// docs/V4-FAZ4-PLANI.md §3 adım 3; ortak sözleşme PR 4.1 ile aynı:
//   - stories/{id}.nextChapter.chapterId planlı dokümanla eşleşmiyorsa ya da
//     stories/{id}/scheduledChapters/{chapterId} yoksa (iptal / "şimdi yayınla") → skipped
//   - publishAt Firestore'da henüz gelmediyse (ayna gecikmesi) → waiting, dokunulmaz
//   - n = o anki chaptersCount (yazar arada eski sürümle bölüm yayınladıysa n de kayar)
//   - chapters/{n}, draftChapters + _meta, hikâye üstverisi, nextChapter: null,
//     planlı doküman silinir; prömiyerse chapterExtras/{id}.premiere = { startsAt }
// Yarış: "Şimdi yayınla"/"İptal" de planlı dokümana bakar; transaction biri kazanınca
// ötekini yeniden dener ve o turda doküman yok → skipped.
import { FieldValue } from 'firebase-admin/firestore';
import { chapterIdentityFields, chapterMetadata, chapterPublication, wordCount } from '../lib/chapterMeta.js';

/** Kalıcı hata: yeniden denemek işe yaramaz (eski içerik düzeni gibi). */
export class PermanentFailure extends Error {}

/** "Şimdi yayınla": hikâye başkasının (transaction içinde, Firestore'daki yazara bakılır). */
export class NotAuthor extends Error {}

const millis = value => (typeof value?.toMillis === 'function' ? value.toMillis()
  : value instanceof Date ? value.getTime() : null);

const isIndex = id => /^\d+$/.test(id);

/** Alt koleksiyon dokümanları → { id, title, content } (sıralı, _meta hariç). */
function chaptersOf(snapshot, byOrder) {
  return snapshot.docs.filter(doc => isIndex(doc.id))
    .map(doc => ({ doc, data: doc.data() }))
    .sort((a, b) => (byOrder ? (a.data.order ?? Number(a.doc.id)) - (b.data.order ?? Number(b.doc.id))
      : Number(a.doc.id) - Number(b.doc.id)))
    .map(({ doc, data }) => ({ id: data.sourceId || doc.id, title: data.title ?? '', content: data.content ?? '' }));
}

/** Taslağa yeni bölüm: son yayındaki bölümün hemen arkasına; taslak yoksa yayındakilerin sonuna. */
function draftWith(draftSnapshot, published, chapter) {
  const hasDraft = draftSnapshot.docs.some(doc => doc.id === '_meta');
  const base = (hasDraft ? chaptersOf(draftSnapshot, true) : published).filter(item => item.id !== chapter.id);
  const publishedIds = new Set(published.map(item => item.id));
  let at = -1;
  base.forEach((item, index) => { if (publishedIds.has(item.id)) at = index; });
  const position = at >= 0 ? at + 1 : Math.min(published.length, base.length);
  return [...base.slice(0, position), chapter, ...base.slice(position)];
}

function chapterDoc(chapter, order) {
  return { sourceId: chapter.id, title: chapter.title, content: chapter.content, order,
    wordCount: wordCount(chapter.content), updatedAt: FieldValue.serverTimestamp() };
}

/**
 * Dönen: { status: 'published', number, title, premiere, publishAt, authorId, storyTitle }
 *      | { status: 'skipped', detail } | { status: 'waiting' }.
 * Geçici hatada fırlatır (yeniden denenir); kalıcı hatada PermanentFailure.
 * options.immediate: "Şimdi yayınla", plan zamanı beklenmez. options.authorId: yalnız bu
 * kullanıcının hikâyesi (değilse NotAuthor).
 */
export async function publishScheduledChapter(firestore, storyId, chapterId, { now = Date.now(), immediate = false,
  authorId } = {}) {
  const storyRef = firestore.collection('stories').doc(storyId);
  const scheduledRef = storyRef.collection('scheduledChapters').doc(chapterId);
  return firestore.runTransaction(async tx => {
    const [storySnap, scheduledSnap] = await tx.getAll(storyRef, scheduledRef);
    if (!storySnap.exists) return { status: 'skipped', detail: 'story_missing' };
    const story = storySnap.data();
    if (authorId !== undefined && story.authorId !== authorId) throw new NotAuthor('not_author');
    if (story.nextChapter?.chapterId !== chapterId) {
      const live = Array.isArray(story.chapterIds) && story.chapterIds.includes(chapterId);
      return { status: 'skipped', detail: live ? 'already_published' : 'plan_changed' };
    }
    if (!scheduledSnap.exists) return { status: 'skipped', detail: 'scheduled_missing' };
    const scheduled = scheduledSnap.data();
    const due = Math.max(millis(story.nextChapter.publishAt) ?? Infinity, millis(scheduled.publishAt) ?? 0);
    if (!immediate && !(due <= now)) return { status: 'waiting' };
    if (story.isPublished !== true || story.deletingAt) return { status: 'skipped', detail: 'not_published' };
    if (story.chaptersInSubcollection !== true) throw new PermanentFailure('legacy_content');
    if (typeof scheduled.content !== 'string' || !scheduled.content.trim()) throw new PermanentFailure('empty_content');

    const [chaptersSnap, draftSnap] = await Promise.all([
      tx.get(storyRef.collection('chapters')), tx.get(storyRef.collection('draftChapters'))]);
    const count = Number.isInteger(story.chaptersCount) && story.chaptersCount > 0 ? story.chaptersCount : 0;
    const indexed = chaptersSnap.docs.filter(doc => isIndex(doc.id) && Number(doc.id) < count);
    // Eski sürüm o an yazıyor olabilir: 0..n-1 tam değilse sonraki turda yeniden denenir.
    if (indexed.length !== count) throw new Error('chapters_mismatch');
    const published = chaptersOf({ docs: indexed }, false);
    if (published.some(item => item.id === chapterId)) return { status: 'skipped', detail: 'already_published' };

    const chapter = { id: chapterId, title: scheduled.title || `Bölüm ${count + 1}`, content: scheduled.content };
    const all = [...published, chapter];
    const draft = draftWith(draftSnap, published, chapter);
    const publication = chapterPublication(story, all.length);

    tx.set(storyRef.collection('chapters').doc(String(count)), chapterDoc(chapter, count), { merge: true });
    const draftRef = storyRef.collection('draftChapters');
    draft.forEach((item, index) => tx.set(draftRef.doc(String(index)), chapterDoc(item, index), { merge: true }));
    draftSnap.docs.filter(doc => isIndex(doc.id) && Number(doc.id) >= draft.length).forEach(doc => tx.delete(doc.ref));
    tx.set(draftRef.doc('_meta'), { ...chapterMetadata(draft), updatedAt: FieldValue.serverTimestamp() });
    tx.update(storyRef, {
      ...chapterMetadata(all), ...chapterIdentityFields(all),
      lastNotifiedChapterCount: publication.lastNotifiedChapterCount,
      nextChapter: null, updatedAt: FieldValue.serverTimestamp(),
    });
    tx.delete(scheduledRef);
    const premiere = scheduled.premiere === true || story.nextChapter.premiere === true;
    if (premiere) {
      tx.set(storyRef.collection('chapterExtras').doc(chapterId),
        { premiere: { startsAt: FieldValue.serverTimestamp() } }, { merge: true });
    }
    return { status: 'published', number: count + 1, title: chapter.title, premiere,
      publishAt: new Date(millis(scheduled.publishAt) ?? millis(story.nextChapter.publishAt) ?? Date.now()),
      authorId: story.authorId, storyTitle: story.title ?? '' };
  });
}

/**
 * Yazar planlıyken eski sürümle başka bir bölüm yayınladıysa nextChapter.number görüntüde
 * kayar: sync sayı değişimini görünce düzeltir (yayında gerçek sıra zaten yeniden hesaplanır).
 */
export async function renumberNextChapter(firestore, storyId, chapterId) {
  const ref = firestore.collection('stories').doc(storyId);
  return firestore.runTransaction(async tx => {
    const snap = await tx.get(ref);
    const story = snap.exists ? snap.data() : null;
    if (!story?.nextChapter || story.nextChapter.chapterId !== chapterId) return false;
    const number = (Number.isInteger(story.chaptersCount) ? story.chaptersCount : 0) + 1;
    if (story.nextChapter.number === number) return false;
    tx.update(ref, { 'nextChapter.number': number });
    return true;
  });
}
