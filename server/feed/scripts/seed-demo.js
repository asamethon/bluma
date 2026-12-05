// YALNIZ YEREL: tasarımdaki örnek içerikle (Son Tren, Adanın Defteri, Kırık
// Camlar; Işık, Defne, Mert, Elif...) Akış demo verisi. Ekran karşılaştırması
// ve geliştirme için. Üretim veritabanına ASLA yazmaz:
//   - DATABASE_URL'in sunucusu localhost/127.0.0.1/::1 olmalı,
//   - veritabanı adında "dev" geçmeli, NODE_ENV production olmamalı.
// Yalnız `demo_` önekli kullanıcı/hikâyeleri, onların gönderilerini ve bu gönderilerin
// altındaki yanıtları siler/yazar.
//
//   DATABASE_URL=postgres://bluma@localhost:5433/bluma_feed_dev \
//     node scripts/seed-demo.js --viewer <uid> [--scenario full|few|no-follows] [--add-new 3]
import pg from 'pg';
import { createPost } from '../services/createPost.js';
import { DEMO_STORIES, DEMO_USERS, THEORY_REPLIES, demoPosts, newPosts } from './demoContent.js';

function guard(url) {
  if (process.env.NODE_ENV === 'production') throw new Error('NODE_ENV=production: demo verisi yazılmaz.');
  let parsed;
  try { parsed = new URL(url); } catch { throw new Error('DATABASE_URL geçersiz ya da yok.'); }
  const host = parsed.hostname.replace(/^\[|\]$/g, '');
  const db = parsed.pathname.slice(1);
  if (!['localhost', '127.0.0.1', '::1'].includes(host)) throw new Error(`Yerel olmayan sunucu (${host}): durdu.`);
  if (!/dev/.test(db)) throw new Error(`Veritabanı adında "dev" yok (${db}): durdu.`);
}

function args(argv) {
  const out = { scenario: 'full', addNew: 0, viewer: null };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--viewer') out.viewer = argv[++i];
    else if (argv[i] === '--scenario') out.scenario = argv[++i];
    else if (argv[i] === '--add-new') out.addNew = Number(argv[++i]);
  }
  if (!['full', 'few', 'no-follows'].includes(out.scenario)) throw new Error('--scenario: full | few | no-follows');
  return out;
}

const ago = minutes => new Date(Date.now() - minutes * 60_000);

async function insertPost(client, post) {
  const { rows: [row] } = await client.query(
    `INSERT INTO posts (author_id, kind, event_type, event_key, body, media_kind, media, story_id, chapter_id,
       quote_text, song, poll_ends_at, link_story_id, link_chapter_id, is_spoiler, is_theory, quoted_post_id,
       tags, likes_count, replies_count, reposts_count, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22) RETURNING id`,
    [post.author, post.kind ?? 'post', post.event ?? null, post.event ? `demo:${post.event}:${post.story}:${post.ago}` : null,
      post.body ?? '', post.media ? post.media.kind : null, post.media ? JSON.stringify(post.media.items) : null,
      post.story ?? null, post.chapter ?? null, post.quote ?? null, post.song ? JSON.stringify(post.song) : null,
      post.pollEndsInHours ? new Date(Date.now() + post.pollEndsInHours * 3_600_000) : null,
      post.link?.story ?? null, post.link?.chapter ?? null, !!post.link && post.spoiler !== false, !!post.theory, post.quoted ?? null,
      post.tags ?? [], post.counts?.[0] ?? 0, post.counts?.[1] ?? 0, post.counts?.[2] ?? 0, ago(post.ago)],
  );
  for (const [idx, [label, votes]] of (post.poll ?? []).entries()) {
    await client.query('INSERT INTO poll_options (post_id, idx, label, votes_count) VALUES ($1,$2,$3,$4)', [row.id, idx, label, votes]);
  }
  for (const tag of post.tags ?? []) {
    await client.query('INSERT INTO post_tags (tag, post_id, created_at) VALUES ($1,$2,$3)', [tag, row.id, ago(post.ago)]);
  }
  if (post.authorLiked) {
    await client.query('INSERT INTO post_likes (post_id, user_id) VALUES ($1,$2)', [row.id, post.authorLiked]);
  }
  return row.id;
}

async function main() {
  const url = process.env.DATABASE_URL;
  guard(url);
  const opts = args(process.argv.slice(2));
  const pool = new pg.Pool({ connectionString: url, max: 2 });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (opts.addNew) {
      for (const post of newPosts(opts.addNew)) await insertPost(client, post);
      await client.query('COMMIT');
      console.log(`seed-demo: ${opts.addNew} yeni gönderi eklendi.`);
      return;
    }
    // Temizlik: yalnız demo_ kimlikleri.
    await client.query("DELETE FROM reposts WHERE user_id LIKE 'demo\\_%' OR post_id IN (SELECT id FROM posts WHERE author_id LIKE 'demo\\_%')");
    await client.query("UPDATE posts SET quoted_post_id = NULL WHERE author_id LIKE 'demo\\_%'");
    // Demo gönderilerin altındaki yanıtlar (izleyicinin denemeleri dahil) önce gider; FK zinciri.
    await client.query("DELETE FROM posts WHERE parent_id IS NOT NULL AND root_id IN (SELECT id FROM posts WHERE author_id LIKE 'demo\\_%' AND parent_id IS NULL)");
    await client.query("DELETE FROM posts WHERE author_id LIKE 'demo\\_%'");
    await client.query("DELETE FROM stories WHERE id LIKE 'demo\\_%'");
    await client.query("DELETE FROM follows WHERE followee_id LIKE 'demo\\_%' OR follower_id LIKE 'demo\\_%'");
    await client.query("DELETE FROM users WHERE id LIKE 'demo\\_%'");
    await client.query("DELETE FROM conversations WHERE id LIKE 'demo\\_%'");

    for (const user of DEMO_USERS) {
      await client.query('INSERT INTO users (id, username, display_name, created_at) VALUES ($1,$2,$3,now())',
        [user.id, user.username, user.name]);
    }
    for (const story of DEMO_STORIES) {
      const ids = Array.from({ length: story.chapters }, (_, i) => `${story.id}_c${i + 1}`);
      const titles = ids.map((_, i) => story.chapterTitles?.[i + 1] ?? `Bölüm ${i + 1}`);
      await client.query(
        `INSERT INTO stories (id, author_id, title, category, chapters_count, views_count, reading_time, is_completed,
           is_adult, chapter_ids, chapter_titles, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,now())`,
        [story.id, story.author, story.title, story.category, story.chapters, story.views, story.minutes,
          !!story.completed, !!story.adult, ids, titles]);
    }

    const posts = demoPosts(opts.scenario);
    const ids = {};
    for (const post of posts) {
      const quoted = post.quotes ? ids[post.quotes] : null;
      ids[post.key] = await insertPost(client, { ...post, quoted });
    }
    // Işık, Mert'in gönderisini yeniden paylaştı (07).
    if (ids.premiere) await client.query("INSERT INTO reposts (post_id, user_id, created_at) VALUES ($1,'demo_isik',$2)", [ids.premiere, ago(30)]);

    // 08 Pano: Işık izleyicinin (yoksa Defne'nin) panosuna yazdı. Pano yalnız Takip'te;
    // boş Takip (no-follows) çekiminde pano da olmamalı.
    if (opts.scenario !== 'no-follows') await client.query(
      `INSERT INTO conversations (id, author_id, board_owner_id, content, likes_count, comments_count, created_at, updated_at)
       VALUES ('demo_board', 'demo_isik', $1, $2, 17, 3, $3, $3)`,
      [opts.viewer ?? 'demo_defne', 'Adanın Defteri’ni bitirdim, önerin için çok sağ ol! Sıradaki önerin ne, korkuya hazırım.', ago(300)]);

    if (opts.viewer) {
      await client.query("INSERT INTO users (id, username, display_name) VALUES ($1,'bluma_test','Bluma Test') ON CONFLICT (id) DO NOTHING", [opts.viewer]);
      await client.query('DELETE FROM follows WHERE follower_id = $1', [opts.viewer]);
      if (opts.scenario !== 'no-follows') {
        for (const user of DEMO_USERS) {
          await client.query('INSERT INTO follows (follower_id, followee_id, created_at) VALUES ($1,$2,now())', [opts.viewer, user.id]);
        }
      }
    }
    await client.query('COMMIT');
    // Yanıt ağacı uygulamanın kendi yolundan (sayaçlar, bölüm bağı mirası) yazılır.
    let replies = 0;
    if (ids.theory) {
      const reply = (who, replyTo, body) => createPost(pool, who, { body, replyTo: String(replyTo), replyPolicy: 'everyone' }).then(r => r.id);
      for (const [who, body, children] of THEORY_REPLIES) {
        const parent = await reply(who, ids.theory, body);
        for (const [childWho, childBody] of children) await reply(childWho, parent, childBody);
        replies += 1 + children.length;
      }
    }
    console.log(`seed-demo: ${opts.scenario}: ${DEMO_USERS.length} kişi, ${DEMO_STORIES.length} hikâye, ${posts.length} gönderi, ${replies} yanıt.`);
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch(error => {
  console.error(`seed-demo: ${error.message}`);
  process.exit(1);
});
