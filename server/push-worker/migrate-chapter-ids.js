// Bölüm kimliği göçü: KURU ÇALIŞTIRMA (rapor). Bkz. docs/V4-KODLAMA-PLANI.md
// → Faz 1 "Bölüm kimliği düzeltmesi" ve docs/V4-SPIKE-NOTLARI.md → Spike 2.
//
// Sorun: bölüm dokümanları sıra numarasıyla (`stories/{id}/chapters/{index}`)
// tutuluyor. Ortadan bölüm silinince sonrakilerin içeriği bir alttaki
// dokümana kayıyor; `likes` alt koleksiyonu, `likesCount` ve `chapterIndex`
// taşıyan yorumlar yerinde kalıp yanlış bölüme yapışıyor.
//
// Geçmiş kaymalar kayıtlı değil, bu yüzden rapor iki sınır verir:
//   kesin   : beğeni/yorum, o sırada duran bölüm daha YARATILMADAN yazılmış
//             (sourceId = bölümün oluşturulma anı, Date.now()). Alt sınır.
//   şüpheli : hikâyede yayından sonra bölüm silinmiş
//             (lastNotifiedChapterCount > chaptersCount); o hikâyenin bütün
//             bölüm beğeni/yorumları. Üst sınır.
//   sahipsiz: silinmiş bölüm dokümanının altında kalan beğeniler ve var
//             olmayan bölüme işaret eden yorumlar.
//
// Hiçbir şey YAZMAZ. Uygulama adımı Samet onayından sonra eklenecek.
// Kullanım: GOOGLE_APPLICATION_CREDENTIALS=/path/key.json node migrate-chapter-ids.js [--out rapor.json]

import { writeFileSync } from 'node:fs';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

if (process.argv.includes('--apply')) {
  console.error('Uygulama adımı henüz yok: önce kuru çalıştırma raporu onaylanmalı.');
  process.exit(1);
}
const outIndex = process.argv.indexOf('--out');
const OUT = outIndex > 0 ? process.argv[outIndex + 1] : 'chapter-ids-report.json';

const db = getFirestore(initializeApp({ credential: applicationDefault() }));

/** Bölüm oluşturulma anı: yalnızca Date.now() biçimli sourceId için (eski "1","2" kimlikleri değil). */
const createdAtOf = sourceId => (/^\d{12,}$/.test(sourceId ?? '') ? Number(sourceId) : null);
const millis = time => (time ? time.toMillis() : null);

async function auditStory(story) {
  const data = story.data();
  const count = data.chaptersCount || 0;
  const deletedAfterPublish = (data.lastNotifiedChapterCount || 0) > count;
  const chapterRefs = await story.ref.collection('chapters').listDocuments();
  const chapterSnaps = chapterRefs.length ? await db.getAll(...chapterRefs) : [];
  const comments = await story.ref.collection('comments').where('chapterIndex', '>=', 0).select('chapterIndex').get();

  const report = { id: story.id, title: data.title, chaptersCount: count, deletedAfterPublish,
    likes: 0, comments: comments.size, certainLikes: 0, certainComments: 0, orphanLikes: 0, orphanComments: 0,
    missingSourceId: 0 };
  const chapterBorn = new Map();

  for (const snap of chapterSnaps) {
    if (snap.id === '_meta') continue;
    const index = Number(snap.id);
    const likes = await snap.ref.collection('likes').select().get();
    if (!snap.exists) { report.orphanLikes += likes.size; continue; }
    report.likes += likes.size;
    const born = createdAtOf(snap.get('sourceId'));
    if (!snap.get('sourceId')) report.missingSourceId += 1;
    chapterBorn.set(index, born);
    if (born) report.certainLikes += likes.docs.filter(like => millis(like.createTime) < born).length;
  }
  for (const comment of comments.docs) {
    const index = comment.get('chapterIndex');
    if (!chapterBorn.has(index)) { report.orphanComments += 1; continue; }
    const born = chapterBorn.get(index);
    if (born && millis(comment.createTime) < born) report.certainComments += 1;
  }
  return report;
}

const totals = { stories: 0, withChapters: 0, likes: 0, comments: 0, certainStories: 0, certainLikes: 0,
  certainComments: 0, suspectStories: 0, suspectLikes: 0, suspectComments: 0,
  orphanLikes: 0, orphanComments: 0, missingSourceIdChapters: 0 };
const stories = [];

const snapshot = await db.collection('stories').get();
totals.stories = snapshot.size;
for (const story of snapshot.docs) {
  const r = await auditStory(story);
  if (r.likes + r.comments + r.orphanLikes + r.orphanComments === 0 && !r.deletedAfterPublish) continue;
  totals.withChapters += 1;
  totals.likes += r.likes;
  totals.comments += r.comments;
  totals.orphanLikes += r.orphanLikes;
  totals.orphanComments += r.orphanComments;
  totals.missingSourceIdChapters += r.missingSourceId;
  if (r.certainLikes + r.certainComments > 0) {
    totals.certainStories += 1;
    totals.certainLikes += r.certainLikes;
    totals.certainComments += r.certainComments;
  }
  if (r.deletedAfterPublish) {
    totals.suspectStories += 1;
    totals.suspectLikes += r.likes;
    totals.suspectComments += r.comments;
  }
  stories.push(r);
}

writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), totals, stories }, null, 2));
console.log('Bölüm kimliği kuru çalıştırma (hiçbir şey yazılmadı)');
console.table(totals);
console.log(`Hikâye bazında ayrıntı: ${OUT}`);
