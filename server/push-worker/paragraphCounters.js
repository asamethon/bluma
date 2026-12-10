// Bölüm yorum sayaçlarının gerçek yorumlardan yeniden hesabı (reconcile-counters.js):
// paragraf sayaçları (paragraphCounts) ve bölüm sonundaki yorum sayısı
// (chapterStats.commentsCount, PR 3.12).
//
// Tanım istemciyle aynı (features/story/services/commentMutations.ts): metin
// kimliği (chapterId) ve satır anahtarı (paragraphKey) taşıyan her yorum, yanıtlar
// dahil, bir paragraf yorumudur. Sayılar yorumun KENDİ anahtarıyla tutulur;
// yazar bölümü yeniden yayınlayınca yalnız paragraphAnchors taşınır, sayılar
// değil (paragraphReanchor.ts). Bu yüzden yeniden hesap çapalamayı bozmaz.

/** Yorum verisi paragraf yorumu mu. @public birim testi (__tests__/paragraphCounters.test.ts) */
export function isParagraphComment(data) {
  return typeof data?.chapterId === 'string' && data.chapterId !== ''
    && typeof data?.paragraphKey === 'string' && data.paragraphKey !== '';
}

/**
 * Bölüm yorumu: kalıcı bölüm kimliği taşıyan her yorum (paragraf yorumları ve
 * yanıtlar dahil; istemci commentMutations.ts aynı tanımla ±1 yazar). Eski
 * sürümün kimlikle yazdığı yorumlar da sayılır. @public birim testi
 */
export function isChapterComment(data) {
  return typeof data?.chapterId === 'string' && data.chapterId !== '';
}

/**
 * Yorum verilerinden hikâye paragraf toplamı, bölüm kimliği → { anahtar: sayı } ve
 * bölüm kimliği → yorum sayısı. @public birim testi
 */
export function paragraphTotals(comments) {
  const chapters = new Map();
  const chapterComments = new Map();
  let total = 0;
  for (const data of comments) {
    if (isChapterComment(data)) chapterComments.set(data.chapterId, (chapterComments.get(data.chapterId) ?? 0) + 1);
    if (!isParagraphComment(data)) continue;
    total++;
    const counts = chapters.get(data.chapterId) ?? {};
    counts[data.paragraphKey] = (counts[data.paragraphKey] ?? 0) + 1;
    chapters.set(data.chapterId, counts);
  }
  return { total, chapters, chapterComments };
}

/** Kayıtlı sayılar gerçekten farklı mı (0 değerli anahtar yok sayılır). @public birim testi */
export function countsDiffer(stored, actual) {
  const positive = map => Object.entries(map && typeof map === 'object' ? map : {})
    .filter(([, n]) => Number(n) > 0);
  const left = positive(stored);
  const right = positive(actual);
  return left.length !== right.length || left.some(([key, n]) => Number(actual[key] ?? 0) !== Number(n));
}

const show = map => JSON.stringify(Object.fromEntries(Object.entries(map ?? {}).filter(([, n]) => Number(n) > 0)));

/**
 * Bir hikâyenin bölüm yorum sayaçlarını düzeltir: stories.paragraphCommentsCount, her
 * bölümün chapterStats.paragraphCounts haritası ve chapterStats.commentsCount. Düzeltilen
 * sayaç sayısını döner. Yalnız bu alanlar yazılır; paragraphAnchors, beğeni ve diğerleri kalır.
 */
export async function reconcileStoryParagraphs({ storyRef, storyData, comments, statDocs = null, dryRun, log = console.log }) {
  const { total, chapters, chapterComments } = paragraphTotals(comments);
  let fixed = 0;

  const stored = Number(storyData?.paragraphCommentsCount ?? 0);
  if (stored !== total) {
    log(`[paragraf] ${storyRef.path}.paragraphCommentsCount: ${stored} → ${total}`);
    if (!dryRun) await storyRef.update({ paragraphCommentsCount: total });
    fixed++;
  }

  // Gecelik kip istatistikleri zaten okudu; tekrar okunmaz.
  const docs = statDocs ?? (await storyRef.collection('chapterStats').get()).docs;
  const seen = new Set();
  for (const statDoc of docs) {
    seen.add(statDoc.id);
    const data = statDoc.data() ?? {};
    const update = {};
    const actual = chapters.get(statDoc.id) ?? {};
    if (countsDiffer(data.paragraphCounts, actual)) {
      log(`[paragraf] ${statDoc.ref.path}.paragraphCounts: ${show(data.paragraphCounts)} → ${show(actual)}`);
      update.paragraphCounts = actual;
    }
    const count = chapterComments.get(statDoc.id) ?? 0;
    if (Number(data.commentsCount ?? 0) !== count) {
      log(`[bölüm] ${statDoc.ref.path}.commentsCount: ${Number(data.commentsCount ?? 0)} → ${count}`);
      update.commentsCount = count;
    }
    const changed = Object.keys(update).length;
    if (!changed) continue;
    if (!dryRun) await statDoc.ref.update(update);
    fixed += changed;
  }
  // Yorumu olup istatistik dokümanı hiç oluşmamış bölüm (ilk sayaç yazımı düşmüş ya da
  // yorum eski sürümden). Paragraf sayacı yalnız paragraf yorumu varsa yazılır.
  for (const [chapterId, count] of chapterComments) {
    if (seen.has(chapterId)) continue;
    const ref = storyRef.collection('chapterStats').doc(chapterId);
    const actual = chapters.get(chapterId);
    const data = { commentsCount: count, ...(actual ? { paragraphCounts: actual } : {}) };
    log(`[bölüm] ${ref.path}: (yok) → commentsCount ${count}${actual ? `, paragraphCounts ${show(actual)}` : ''}`);
    if (!dryRun) await ref.set(data, { merge: true });
    fixed += Object.keys(data).length;
  }
  return fixed;
}

/**
 * Gecelik kip (`--paragraph-only`): yalnız bölüm yorum sayaçları. Yorumu olan
 * hikâyeler (commentsCount > 0, paragraf sayacı pozitif olanlar ve sayaçlı
 * chapterStats'ı olanlar); yorumlardan yalnız bölüm kimliği taşıyanlar okunur.
 * Silinmiş kullanıcı budaması aylık tam koşuda kalır.
 */
export async function reconcileParagraphsOnly(db, { dryRun, log = console.log }) {
  const [commented, counted, stats] = await Promise.all([
    db.collection('stories').where('commentsCount', '>', 0).get(),
    db.collection('stories').where('paragraphCommentsCount', '>', 0).get(),
    db.collectionGroup('chapterStats').get(),
  ]);
  const storyIds = new Set([...commented.docs, ...counted.docs].map(item => item.id));
  const statsByStory = new Map();
  for (const statDoc of stats.docs) {
    const storyId = statDoc.ref.parent.parent.id;
    statsByStory.set(storyId, [...(statsByStory.get(storyId) ?? []), statDoc]);
    const data = statDoc.data() ?? {};
    const counts = data.paragraphCounts;
    if (Number(data.commentsCount ?? 0) > 0 || (counts && Object.values(counts).some(n => Number(n) > 0))) {
      storyIds.add(storyId);
    }
  }
  let fixed = 0;
  for (const storyId of storyIds) {
    const storyRef = db.collection('stories').doc(storyId);
    const [story, comments] = await Promise.all([
      storyRef.get(),
      storyRef.collection('comments').where('chapterId', '>', '').get(),
    ]);
    if (!story.exists) continue;
    fixed += await reconcileStoryParagraphs({
      storyRef, storyData: story.data(), comments: comments.docs.map(item => item.data()),
      statDocs: statsByStory.get(storyId) ?? [], dryRun, log,
    });
  }
  log(`Bölüm yorum sayaçları: ${storyIds.size} hikâye tarandı, ${fixed} sayaç düzeltildi.`);
  return fixed;
}
