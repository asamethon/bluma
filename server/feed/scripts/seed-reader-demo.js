// YALNIZ YEREL: okuyucu (v4 Faz 3) demo verisi. Editör Faz 4'te geldiği için
// anket, "Hatırlat" ve "şu an okuyor" uçları bununla denenir. Güvenlik kapısı
// seed-demo.js ile aynı (scripts/localDb.js). Yalnız verilen hikâyenin anketini,
// planını ve `demo_` kullanıcılarının satırlarını siler/yazar.
//
//   DATABASE_URL=postgres://bluma@localhost:5433/bluma_feed_dev \
//     node scripts/seed-reader-demo.js --story <id> [--chapter <id>] [--hold 60]
//
//   --story    aynadaki hikâye (yerelde seed-demo'nun demo_sontren'i ya da sync'in yansıttığı biri)
//   --chapter  anketin bölümü; yoksa hikâyenin son bölümü (chapter_ids), o da yoksa "demo-poll"
//   --hold     "şu an okuyor" satırları kaç dakika taze kalsın (varsayılan 60; gerçekte 2 dk)
import pg from 'pg';
import { DEMO_USERS } from './demoContent.js';
import { assertLocalDevDb } from './localDb.js';

function args(argv) {
  const out = { story: null, chapter: null, hold: 60 };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--story') out.story = argv[++i];
    else if (argv[i] === '--chapter') out.chapter = argv[++i];
    else if (argv[i] === '--hold') out.hold = Number(argv[++i]);
  }
  if (!out.story) throw new Error('--story <id> gerekli.');
  if (!Number.isFinite(out.hold) || out.hold < 1) throw new Error('--hold: dakika (≥ 1).');
  return out;
}

const VOTERS = DEMO_USERS.slice(0, 7);
const WAITING = DEMO_USERS.slice(2, 8);
const READERS = DEMO_USERS.slice(4, 9);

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
    const chapterId = opts.chapter ?? story.chapter_ids.at(-1) ?? 'demo-poll';
    const demoIds = DEMO_USERS.map(user => user.id).filter(id => id !== story.author_id);
    // Yazar kendi anketine oy vermez, kendi hikâyesini beklemez, okur sayılmaz.
    const notAuthor = list => list.filter(user => user.id !== story.author_id);
    const [voters, waiting, readers] = [notAuthor(VOTERS), notAuthor(WAITING), notAuthor(READERS)];

    await client.query('BEGIN');
    await client.query('DELETE FROM chapter_polls WHERE story_id = $1', [story.id]);
    await client.query('DELETE FROM chapter_watchers WHERE story_id = $1 AND user_id = ANY ($2)', [story.id, demoIds]);
    await client.query('DELETE FROM presence WHERE story_id = $1 AND user_id = ANY ($2)', [story.id, demoIds]);

    await client.query(
      `INSERT INTO chapter_polls (chapter_id, story_id, author_id, question, options)
       VALUES ($1, $2, $3, 'Mira kapıyı açmalı mı?', '{"Açsın, merak ediyorum","Beklesin","Kaçsın"}')`,
      [chapterId, story.id, story.author_id]);
    let option = 0;
    for (const user of voters) {
      await client.query('INSERT INTO chapter_poll_votes (chapter_id, user_id, option) VALUES ($1, $2, $3)',
        [chapterId, user.id, option++ % 3 === 2 ? 1 : 0]);
    }

    await client.query(
      `UPDATE stories SET next_chapter_id = 'demo-next', next_chapter_at = now() + interval '2 days',
              next_chapter_premiere = true WHERE id = $1`, [story.id]);
    for (const user of waiting) {
      await client.query(
        `INSERT INTO chapter_watchers (story_id, chapter_id, user_id, reason) VALUES ($1, 'demo-next', $2, 'reminder')`,
        [story.id, user.id]);
    }

    for (const user of readers) {
      await client.query(
        `INSERT INTO presence (story_id, user_id, seen_at) VALUES ($1, $2, now() + make_interval(mins => $3))`,
        [story.id, user.id, opts.hold - 2]);
    }
    await client.query('COMMIT');
    console.log(`Okuyucu demo verisi: ${story.id} · anket ${chapterId} · plan demo-next (2 gün sonra, prömiyer)`);
    console.log(`  ${voters.length} oy, ${waiting.length} hatırlatma, ${readers.length} okur (${opts.hold} dk taze).`);
    console.log('  Not: sync çalışıyorsa Firestore\'daki nextChapter plan sütunlarını ezer.');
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
