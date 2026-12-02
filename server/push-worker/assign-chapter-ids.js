// Bölüm kimliği göçü (YALNIZCA EKLER, hiçbir alanı silmez ya da değiştirmez).
// Bkz. features/story/utils/chapterIdentity.ts ve docs/V4-SPIKE-NOTLARI.md.
//
// Ne yazar:
//   1. sourceId'si olmayan bölüm dokümanına  sourceId = doküman numarası
//      ("0", "1", ...). Editör bu bölümlere bugün de bu kimliği veriyor ve
//      yazarların özel taslaklarında da bu kimlik duruyor; farklı bir değer
//      atansaydı eski taslaktan yapılan ilk yayın onu ezerdi.
//   2. Hikâye dokümanına (alan yoksa)  chapterIds  ve  chapterHashes.
//   3. Bölüm beğenilerinin kopyası:  chapters/{index}/likes/*  →
//      chapterStats/{sourceId}/likes/*  ve  chapterStats/{sourceId}.likesCount.
//      Eski kayıtlar ve eski sayaç YERİNDE KALIR.
//   4. chapterIndex'i olup chapterId'si olmayan yoruma  chapterId.
//
// Kesin kaymış eski beğeniler (kuru çalıştırma raporundaki 2 kayıt) asıl
// bölümleri bilinmediği için düzeltilmez; bugün durdukları bölüme kopyalanır.
//
// Kullanım:
//   node assign-chapter-ids.js [--out plan.json]     kuru çalıştırma (varsayılan)
//   node assign-chapter-ids.js --apply               yazar
import { writeFileSync } from 'node:fs';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

const APPLY = process.argv.includes('--apply');
const outIndex = process.argv.indexOf('--out');
const OUT = outIndex > 0 ? process.argv[outIndex + 1] : 'chapter-ids-plan.json';

const db = getFirestore(initializeApp(process.env.FIRESTORE_EMULATOR_HOST
  ? { projectId: process.env.GCLOUD_PROJECT }
  : { credential: applicationDefault() }));

/** features/story/utils/chapterIdentity.ts → chapterHash ile BİREBİR aynı olmalı. */
function chapterHash(content) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < content.length; i++) {
    hash ^= content.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

async function planStory(story) {
  const data = story.data();
  const snaps = (await story.ref.collection('chapters').get()).docs
    .filter(snap => snap.id !== '_meta' && typeof snap.get('content') === 'string')
    .sort((a, b) => (a.get('order') ?? Number(a.id)) - (b.get('order') ?? Number(b.id)));
  if (!snaps.length) return null;

  const ids = snaps.map(snap => snap.get('sourceId') || snap.id);
  const plan = {
    id: story.id, title: data.title, chaptersCount: data.chaptersCount ?? null, chapterDocs: snaps.length,
    countMismatch: (data.chaptersCount ?? snaps.length) !== snaps.length,
    sourceIds: [], storyIdentity: null, likeCopies: [], commentIds: [],
  };
  snaps.forEach(snap => { if (!snap.get('sourceId')) plan.sourceIds.push({ doc: snap.id, sourceId: snap.id }); });
  if (!Array.isArray(data.chapterIds)) {
    plan.storyIdentity = { chapterIds: ids, chapterHashes: snaps.map(snap => chapterHash(snap.get('content'))) };
  }

  for (const [i, snap] of snaps.entries()) {
    const likes = await snap.ref.collection('likes').get();
    if (!likes.size) continue;
    const statsRef = story.ref.collection('chapterStats').doc(ids[i]);
    const existing = new Set((await statsRef.collection('likes').select().get()).docs.map(like => like.id));
    const toCopy = likes.docs.filter(like => !existing.has(like.id));
    if (toCopy.length) plan.likeCopies.push({ fromIndex: snap.id, chapterId: ids[i], likes: toCopy });
  }

  const byIndex = new Map(snaps.map((snap, i) => [Number(snap.id), ids[i]]));
  const comments = await story.ref.collection('comments').where('chapterIndex', '>=', 0).get();
  for (const comment of comments.docs) {
    const chapterId = byIndex.get(comment.get('chapterIndex'));
    if (!comment.get('chapterId') && chapterId) plan.commentIds.push({ comment: comment.id, chapterId });
  }
  return plan;
}

async function applyPlan(storyRef, plan) {
  const writer = db.bulkWriter();
  plan.sourceIds.forEach(({ doc, sourceId }) => {
    writer.set(storyRef.collection('chapters').doc(doc), { sourceId }, { merge: true });
  });
  if (plan.storyIdentity) writer.set(storyRef, plan.storyIdentity, { merge: true });
  for (const copy of plan.likeCopies) {
    const stats = storyRef.collection('chapterStats').doc(copy.chapterId);
    copy.likes.forEach(like => writer.create(stats.collection('likes').doc(like.id), like.data()));
    writer.set(stats, { likesCount: FieldValue.increment(copy.likes.length) }, { merge: true });
  }
  plan.commentIds.forEach(({ comment, chapterId }) => {
    writer.set(storyRef.collection('comments').doc(comment), { chapterId }, { merge: true });
  });
  await writer.close();
}

const totals = { stories: 0, storiesWithChapters: 0, sourceIdsAssigned: 0, storyIdentityWrites: 0,
  likeCopies: 0, chapterStatsDocs: 0, commentChapterIds: 0, countMismatchStories: 0 };
const plans = [];
const stories = await db.collection('stories').get();
totals.stories = stories.size;
for (const story of stories.docs) {
  const plan = await planStory(story);
  if (!plan) continue;
  totals.storiesWithChapters += 1;
  totals.sourceIdsAssigned += plan.sourceIds.length;
  totals.storyIdentityWrites += plan.storyIdentity ? 1 : 0;
  totals.likeCopies += plan.likeCopies.reduce((sum, copy) => sum + copy.likes.length, 0);
  totals.chapterStatsDocs += plan.likeCopies.length;
  totals.commentChapterIds += plan.commentIds.length;
  totals.countMismatchStories += plan.countMismatch ? 1 : 0;
  if (APPLY) await applyPlan(story.ref, plan);
  plans.push({ ...plan, likeCopies: plan.likeCopies.map(c => ({ ...c, likes: c.likes.map(l => l.id) })) });
}

writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), applied: APPLY, totals, stories: plans }, null, 2));
console.log(APPLY ? 'Bölüm kimliği göçü UYGULANDI' : 'Bölüm kimliği göçü: KURU ÇALIŞTIRMA (hiçbir şey yazılmadı)');
console.table(totals);
console.log(`Hikâye bazında plan: ${OUT}`);
