// YALNIZ YEREL: yazar tarafı (v4 Faz 4, PR 4.2) demo verisi. Güvenlik kapısı seed-demo.js ile
// aynı (scripts/localDb.js). Yalnız verilen hikâyenin ve `demo_` kullanıcılarının satırlarını
// siler/yazar.
//
//   DATABASE_URL=postgres://bluma@localhost:5433/bluma_feed_dev \
//     node scripts/seed-author-demo.js --story <id> [--plan <dakika>] [--no-premiere] [--room open|closed|none]
//
// Postgres: bölüm bitişleri (demo okurlar, yeniden okumalar), soundtrack (chapter_extras_mirror),
// bir susturma, Sadık Okur sırası ve rozetleri (PR 4.11'in gecelik sıralamasıyla, yalnız bu hikâye).
// --room (PR 4.8, varsayılan open): son bölüme sahte prömiyer odası, 60 mesaj, 50+ bitiş, İlk
// okurlar (scripts/premiereDemo.js). `closed`: süresi dolmuş oda (dakikalık kapanış işi denemesi).
// Yazara Sor (PR 4.10): yazara 4 bekleyen + 2 yanıtlanmış soru (scripts/questionsDemo.js).
// --plan N: FIRESTORE_EMULATOR_HOST ile çalışan EMÜLATÖRDE hikâyeye N dakika sonrasına planlı bölüm
// (scheduledChapters + nextChapter) yazar; sync çalışıyorsa ayna, `scheduledPublish` bayrağı açık
// API'de dakikalık iş yayınlar. Emülatör adresi yoksa Firestore'a hiç dokunulmaz (canlıya yazmaz).
// --readers N / --followers N (PR 4.12, yalnız bunlar; Postgres demo verisine dokunmaz): EMÜLATÖRDE
// hikâyenin farklı okurunu / yazarın takipçisini tam N yapar (scripts/milestoneDemo.js). 9 → 10
// dönüm noktası geçişidir; sync + `milestones` bayraklı API çalışıyorsa yazara tek bildirim.
import pg from 'pg';
import { refreshLoyalReaders } from '../services/loyalRanking.js';
import { DEMO_USERS } from './demoContent.js';
import { assertLocalDevDb } from './localDb.js';
import { seedMilestonesInEmulator } from './milestoneDemo.js';
import { seedPremiere } from './premiereDemo.js';
import { seedQuestions } from './questionsDemo.js';

function args(argv) {
  const out = { story: null, plan: null, premiere: true, room: 'open', readers: null, followers: null };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--story') out.story = argv[++i];
    else if (argv[i] === '--plan') out.plan = Number(argv[++i]);
    else if (argv[i] === '--no-premiere') out.premiere = false;
    else if (argv[i] === '--room') out.room = argv[++i];
    else if (argv[i] === '--readers') out.readers = Number(argv[++i]);
    else if (argv[i] === '--followers') out.followers = Number(argv[++i]);
  }
  if (!['open', 'closed', 'none'].includes(out.room)) throw new Error('--room: open, closed ya da none.');
  if (!out.story) throw new Error('--story <id> gerekli.');
  if (out.plan !== null && !(out.plan > 0)) throw new Error('--plan: dakika (> 0).');
  for (const key of ['readers', 'followers']) {
    if (out[key] !== null && !(Number.isInteger(out[key]) && out[key] >= 0)) throw new Error(`--${key}: sayı (>= 0).`);
  }
  return out;
}

const SONGS = [
  { trackId: 1440833098, title: 'Gece Treni', artist: 'Kuzey Sesi' },
  { trackId: 1440833099, title: 'Son Durak', artist: 'Ayaz Kıyı' },
  { trackId: 1440833100, title: 'Peron', artist: 'Kuzey Sesi' },
].map(song => ({ ...song, artworkUrl: 'https://is1-ssl.mzstatic.com/image/thumb/demo/100x100bb.jpg',
  durationMs: 201000, appleMusicUrl: null, storefront: 'tr' }));

async function seedPostgres(client, story, room) {
  const readers = DEMO_USERS.map(user => user.id).filter(id => id !== story.author_id);
  const chapters = story.chapter_ids;
  await client.query('BEGIN');
  await client.query('DELETE FROM chapter_finishes WHERE story_id = $1 AND user_id = ANY ($2)', [story.id, readers]);
  await client.query('DELETE FROM chapter_extras_mirror WHERE story_id = $1', [story.id]);
  await client.query('DELETE FROM story_mutes WHERE story_id = $1 AND user_id = ANY ($2)', [story.id, readers]);
  await client.query('DELETE FROM loyal_readers WHERE story_id = $1', [story.id]);
  await client.query('DELETE FROM reader_badges WHERE story_id = $1 AND user_id = ANY ($2)', [story.id, readers]);

  // Okur i, ilk (len - i % len) bölümü bitirmiş; her üçüncüsü yeniden okumuş.
  let finishes = 0;
  for (const [index, userId] of readers.entries()) {
    const upTo = Math.max(1, chapters.length - (index % chapters.length));
    for (const chapterId of chapters.slice(0, upTo)) {
      await client.query(
        `INSERT INTO chapter_finishes (story_id, chapter_id, user_id, first_finished_at, last_finished_at, finish_count)
         VALUES ($1, $2, $3, now() - make_interval(days => $4), now() - make_interval(hours => $4), $5)`,
        [story.id, chapterId, userId, index + 1, index % 3 === 0 ? 2 : 1]);
      finishes += 1;
    }
  }
  for (const [index, chapterId] of chapters.entries()) {
    if (index % 2) continue;
    await client.query(
      `INSERT INTO chapter_extras_mirror (chapter_id, story_id, song, mood, has_poll) VALUES ($1, $2, $3, $4, false)`,
      [chapterId, story.id, JSON.stringify(SONGS[(index / 2) % SONGS.length]), index ? 'night' : 'rain']);
  }
  if (readers.length) {
    await client.query('INSERT INTO story_mutes (story_id, user_id) VALUES ($1, $2)', [story.id, readers.at(-1)]);
  }
  // Sadık Okurlar: gecelik işin kendisiyle (PR 4.11), yalnız bu hikâye; demo girişleri duyurulmuş
  // sayılır (sonraki gece demo okurlara bildirim gitmesin).
  const loyal = await refreshLoyalReaders(client, [story.id]);
  await client.query('UPDATE loyal_readers SET announced = true WHERE story_id = $1', [story.id]);
  const premiere = room === 'none' ? null : await seedPremiere(client, story, { closed: room === 'closed' });
  const questions = await seedQuestions(client, story);
  await client.query('COMMIT');
  return { finishes, readers: readers.length, loyal: loyal.listed, premiere, questions };
}

/** Emülatörde planlı bölüm: scheduledChapters/{id} + stories.nextChapter (4.1 istemcisinin batch'i). */
async function planInEmulator(storyId, minutes, premiere) {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('--plan yalnız FIRESTORE_EMULATOR_HOST ile (emülatör).');
  const { initializeApp } = await import('firebase-admin/app');
  const { getFirestore, Timestamp } = await import('firebase-admin/firestore');
  const firestore = getFirestore(initializeApp({ projectId: process.env.GCLOUD_PROJECT || 'demo-bluma' }, 'seed-author'));
  const ref = firestore.collection('stories').doc(storyId);
  const snapshot = await ref.get();
  if (!snapshot.exists) throw new Error(`Emülatörde hikâye yok (${storyId}).`);
  const chapterId = `${Date.now()}`;
  const publishAt = Timestamp.fromMillis(Date.now() + minutes * 60_000);
  const number = (snapshot.data().chaptersCount ?? 0) + 1;
  const title = 'Üçüncü Durak';
  const batch = firestore.batch();
  batch.set(ref.collection('scheduledChapters').doc(chapterId), {
    sourceId: chapterId, title, content: 'Tren karanlıkta durdu.\n\nKapı kendiliğinden açıldı.',
    wordCount: 6, publishAt, premiere, updatedAt: Timestamp.now() });
  batch.update(ref, { nextChapter: { chapterId, number, title, publishAt, premiere } });
  await batch.commit();
  return { chapterId, publishAt: publishAt.toDate() };
}

async function main() {
  const url = process.env.DATABASE_URL;
  assertLocalDevDb(url);
  const opts = args(process.argv.slice(2));
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    const { rows: [story] } = await client.query('SELECT id, author_id, chapter_ids FROM stories WHERE id = $1',
      [opts.story]);
    if (!story) throw new Error(`Hikâye aynada yok (${opts.story}). Önce dev-db.sh setup ya da sync çalıştır.`);
    if (opts.readers !== null || opts.followers !== null) {
      const done = await seedMilestonesInEmulator(story.id, story.author_id, opts);
      console.log(`Dönüm noktası verisi (emülatör): ${JSON.stringify(done)}. Bildirim için API'de`
        + ` FEATURE_FLAGS='{"milestones":true}' ve sync açık olmalı.`);
      return;
    }
    if (!story.chapter_ids.length) throw new Error('Hikâyenin kalıcı bölüm kimliği (chapter_ids) yok.');
    const result = await seedPostgres(client, story, opts.room);
    console.log(`Yazar demo verisi: ${story.id} · ${result.finishes} bitiş (${result.readers} okur), soundtrack,`
      + ` 1 susturma, ${result.loyal} Sadık Okur (gecelik işle; en az 3 bölüm bitiren)`);
    if (result.premiere) {
      const room = result.premiere;
      console.log(`  Prömiyer odası ${room.chapterId} (${room.closed ? 'süresi dolmuş' : 'açık'}): ${room.finishes} bitiş,`
        + ` ${room.messages} mesaj, 50 İlk okur. Uçlar için API'de FEATURE_FLAGS='{"premiere":true}'.`);
    }
    console.log(`  Yazara Sor: ${result.questions.pending} bekleyen, ${result.questions.answered} yanıtlanmış soru`
      + ` (${story.author_id}). Uçlar için API'de FEATURE_FLAGS='{"questions":true}'.`);
    if (opts.plan) {
      const plan = await planInEmulator(story.id, opts.plan, opts.premiere);
      console.log(`  Emülatörde planlı bölüm ${plan.chapterId}: ${plan.publishAt.toISOString()}`
        + `${opts.premiere ? ' (prömiyer)' : ''}. Yayın için API'de FEATURE_FLAGS='{"scheduledPublish":true}'.`);
    }
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    await client.end();
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
