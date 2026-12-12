// Gönderi ve yanıt oluşturma: tek transaction (sayaçlar, anket, etiketler).
import { withTransaction } from '../db.js';
import { hydratePosts } from '../lib/hydrate.js';
import { extractMentions, extractTags } from '../lib/text.js';
import { visible, notBlocked } from '../lib/visibility.js';

export class HttpError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

/** Yazarın görebildiği gönderiyi kilitleyerek okur; yoksa 404. */
async function loadVisiblePost(tx, id, viewer) {
  const { rows } = await tx.query(
    `SELECT p.* FROM posts p LEFT JOIN users u ON u.id = p.author_id
      WHERE p.id = $1 AND ${visible('p', 'u', '$2')} FOR UPDATE OF p`, [id, viewer]);
  if (!rows[0]) throw new HttpError(404, 'post_not_found');
  return rows[0];
}

/** Yanıt izni: kök gönderinin politikası (hydrate.js can_reply ile aynı kural). */
async function assertCanReply(tx, root, viewer) {
  if (root.author_id === viewer) return;
  const { rows } = await tx.query(
    `SELECT ${notBlocked('$1::text', '$2::text')} AS unblocked,
            EXISTS (SELECT 1 FROM follows WHERE follower_id = $1 AND followee_id = $2) AS followed`,
    [root.author_id, viewer]);
  const { unblocked, followed } = rows[0];
  const allowed = unblocked && (root.reply_policy === 'everyone'
    || (root.reply_policy === 'following' && followed)
    || (root.reply_policy === 'mentioned' && root.mentions.includes(viewer)));
  if (!allowed) throw new HttpError(403, 'reply_not_allowed');
}

async function loadStory(tx, storyId) {
  const { rows } = await tx.query('SELECT * FROM stories WHERE id = $1 AND NOT is_hidden', [storyId]);
  if (!rows[0]) throw new HttpError(422, 'story_unavailable');
  return rows[0];
}

export async function resolveMentions(tx, body, author) {
  const names = extractMentions(body);
  if (!names.length) return [];
  const { rows } = await tx.query(
    'SELECT DISTINCT ON (lower(username)) id FROM users WHERE lower(username) = ANY ($1) ORDER BY lower(username), created_at',
    [names]);
  return rows.map(row => row.id).filter(id => id !== author);
}

/** Yanıt ağacı: 3. seviye yanıt 2. seviyeye düşer, üst yanıtın yazarı bahsedilir. */
async function replyPlacement(tx, input, viewer) {
  const parent = await loadVisiblePost(tx, input.replyTo, viewer);
  const rootId = parent.root_id ?? parent.id;
  const root = parent.depth === 0 ? parent : await loadVisiblePost(tx, rootId, viewer);
  await assertCanReply(tx, root, viewer);
  const reparent = parent.depth === 2;
  return {
    parentId: reparent ? parent.parent_id : parent.id,
    rootId,
    depth: reparent ? 2 : parent.depth + 1,
    extraMentions: reparent && parent.author_id !== viewer ? [parent.author_id] : [],
    // Yanıt, kökün bölüm bağını ve spoiler örtüsünü miras alır (tasarım D).
    link: { storyId: root.link_story_id, chapterId: root.link_chapter_id, spoiler: root.is_spoiler },
  };
}

const INSERT = `INSERT INTO posts (author_id, body, media_kind, media, story_id, quote_text, song, poll_ends_at,
    link_story_id, link_chapter_id, is_spoiler, is_theory, quoted_post_id, parent_id, root_id, depth,
    reply_policy, mentions, tags)
  VALUES ($1, $2, $3, $4, $5, $6, $7, now() + make_interval(hours => $8::int), $9, $10, $11, $12, $13, $14,
    $15, $16, $17, $18, $19)
  RETURNING id, created_at`;

export async function createPost(pool, viewer, input) {
  const id = await withTransaction(pool, async tx => {
    const reply = input.replyTo ? await replyPlacement(tx, input, viewer) : null;
    if (input.quotedPostId) await loadVisiblePost(tx, input.quotedPostId, viewer);
    const storyId = input.storyId ?? input.quote?.storyId ?? null;
    if (storyId) await loadStory(tx, storyId);
    let link = reply?.link ?? null;
    if (input.chapterLink) {
      const story = await loadStory(tx, input.chapterLink.storyId);
      if (!story.chapter_ids.includes(input.chapterLink.chapterId)) throw new HttpError(422, 'chapter_unavailable');
      link = input.chapterLink;
    }
    const mentions = [...new Set([...(reply?.extraMentions ?? []), ...await resolveMentions(tx, input.body, viewer)])];
    const tags = extractTags(input.body);
    const { rows: [row] } = await tx.query(INSERT, [
      viewer, input.body, input.media?.kind ?? null, input.media ? JSON.stringify(input.media.items) : null,
      storyId, input.quote?.text ?? null, input.song ? JSON.stringify(input.song) : null,
      input.poll?.durationHours ?? null, link?.storyId ?? null, link?.chapterId ?? null, link?.spoiler === true,
      !reply && input.chapterLink?.theory === true, input.quotedPostId, reply?.parentId ?? null,
      reply?.rootId ?? null, reply?.depth ?? 0, input.replyPolicy, mentions, tags,
    ]);
    if (input.poll) {
      await tx.query(
        `INSERT INTO poll_options (post_id, idx, label)
         SELECT $1, o.ord - 1, o.label FROM unnest($2::text[]) WITH ORDINALITY AS o(label, ord)`,
        [row.id, input.poll.options]);
    }
    if (tags.length) {
      await tx.query('INSERT INTO post_tags (tag, post_id, created_at) SELECT unnest($1::text[]), $2, $3',
        [tags, row.id, row.created_at]);
    }
    if (reply) {
      // Kök tüm ipliği, ara yanıt kendi altını sayar.
      await tx.query('UPDATE posts SET replies_count = replies_count + 1 WHERE id = ANY ($1)',
        [[...new Set([reply.parentId, reply.rootId])]]);
    }
    if (input.quotedPostId) {
      await tx.query('UPDATE posts SET quotes_count = quotes_count + 1 WHERE id = $1', [input.quotedPostId]);
    }
    return row.id;
  });
  return (await hydratePosts(pool, [id], viewer)).get(id);
}
