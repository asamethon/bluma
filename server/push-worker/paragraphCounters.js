// Paragraf yorum sayaçlarının gerçek yorumlardan yeniden hesabı (reconcile-counters.js).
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

/** Yorum verilerinden hikâye toplamı ve bölüm kimliği → { anahtar: sayı }. @public birim testi */
export function paragraphTotals(comments) {
  const chapters = new Map();
  let total = 0;
  for (const data of comments) {
    if (!isParagraphComment(data)) continue;
    total++;
    const counts = chapters.get(data.chapterId) ?? {};
    counts[data.paragraphKey] = (counts[data.paragraphKey] ?? 0) + 1;
    chapters.set(data.chapterId, counts);
  }
  return { total, chapters };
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
 * Bir hikâyenin paragraf sayaçlarını düzeltir: stories.paragraphCommentsCount ve her
 * bölümün chapterStats.paragraphCounts haritası. Düzeltilen sayaç sayısını döner.
 * Yalnız paragraphCounts alanı yazılır; paragraphAnchors, beğeni ve diğer alanlar kalır.
 */
export async function reconcileStoryParagraphs({ storyRef, storyData, comments, statDocs = null, dryRun, log = console.log }) {
  const { total, chapters } = paragraphTotals(comments);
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
    const actual = chapters.get(statDoc.id) ?? {};
    const current = statDoc.data()?.paragraphCounts;
    if (!countsDiffer(current, actual)) continue;
    log(`[paragraf] ${statDoc.ref.path}.paragraphCounts: ${show(current)} → ${show(actual)}`);
    if (!dryRun) await statDoc.ref.update({ paragraphCounts: actual });
    fixed++;
  }
  // Yorumu olup istatistik dokümanı hiç oluşmamış bölüm (ilk sayaç yazımı düşmüş).
  for (const [chapterId, actual] of chapters) {
    if (seen.has(chapterId)) continue;
    const ref = storyRef.collection('chapterStats').doc(chapterId);
    log(`[paragraf] ${ref.path}.paragraphCounts: (yok) → ${show(actual)}`);
    if (!dryRun) await ref.set({ paragraphCounts: actual }, { merge: true });
    fixed++;
  }
  return fixed;
}

/**
 * Gecelik ucuz kip: yalnız paragraf yorumu olabilecek hikâyeler. Sayacı pozitif
 * hikâyeler + paragraphCounts'u dolu chapterStats'ı olan hikâyeler; yorumlardan da
 * yalnız paragraphKey taşıyanlar okunur. Silinmiş kullanıcı budaması aylık tam
 * koşuda kalır.
 */
export async function reconcileParagraphsOnly(db, { dryRun, log = console.log }) {
  const [counted, stats] = await Promise.all([
    db.collection('stories').where('paragraphCommentsCount', '>', 0).get(),
    db.collectionGroup('chapterStats').get(),
  ]);
  const storyIds = new Set(counted.docs.map(item => item.id));
  const statsByStory = new Map();
  for (const statDoc of stats.docs) {
    const storyId = statDoc.ref.parent.parent.id;
    statsByStory.set(storyId, [...(statsByStory.get(storyId) ?? []), statDoc]);
    const counts = statDoc.data()?.paragraphCounts;
    if (counts && Object.values(counts).some(n => Number(n) > 0)) storyIds.add(storyId);
  }
  let fixed = 0;
  for (const storyId of storyIds) {
    const storyRef = db.collection('stories').doc(storyId);
    const [story, comments] = await Promise.all([
      storyRef.get(),
      storyRef.collection('comments').where('paragraphKey', '>', '').get(),
    ]);
    if (!story.exists) continue;
    fixed += await reconcileStoryParagraphs({
      storyRef, storyData: story.data(), comments: comments.docs.map(item => item.data()),
      statDocs: statsByStory.get(storyId) ?? [], dryRun, log,
    });
  }
  log(`Paragraf sayaçları: ${storyIds.size} hikâye tarandı, ${fixed} sayaç düzeltildi.`);
  return fixed;
}
