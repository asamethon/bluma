// Postgres satırı → istemci JSON'u (API sözleşmesi: docs/AKIS-API.md).
// Kimlikler metin olarak döner (bigint JS sayısına sığsa da istemci opak tutsun).

export const userRef = (id, username, displayName, profileImage) => ({
  id,
  username: username ?? null,
  displayName: displayName ?? '',
  profileImage: profileImage ?? null,
});

/** Kalıcı bölüm kimliğinin bugünkü sırası (1 tabanlı); liste güvenilmezse null. */
export function chapterPosition(chapterIds, chaptersCount, chapterId) {
  if (!chapterId || !Array.isArray(chapterIds) || chapterIds.length !== chaptersCount) return null;
  const index = chapterIds.indexOf(chapterId);
  return index >= 0 ? index + 1 : null;
}

function story(row) {
  if (!row.story_id || row.s_title == null || row.s_hidden) return null;
  return {
    id: row.story_id,
    title: row.s_title,
    coverImage: row.s_cover,
    category: row.s_category,
    chaptersCount: row.s_chapters,
    viewsCount: row.s_views,
    readingTime: row.s_reading,
    isCompleted: row.s_completed,
    // +18: istemci kapağı örter, işareti gösterir.
    isAdult: row.s_adult,
    author: userRef(row.s_author_id, row.su_username, row.su_display_name, row.su_profile_image),
  };
}

function eventChapter(row) {
  if (row.event_type !== 'new_chapter') return null;
  const number = chapterPosition(row.s_chapter_ids, row.s_chapters, row.chapter_id);
  return { id: row.chapter_id, number, title: number ? row.s_chapter_titles?.[number - 1] ?? null : null };
}

function chapterLink(row) {
  if (!row.link_story_id) return null;
  const number = chapterPosition(row.ls_chapter_ids, row.ls_chapters, row.link_chapter_id);
  return {
    storyId: row.link_story_id,
    chapterId: row.link_chapter_id,
    // Spoiler kararı istemcide: cihazdaki okuma ilerlemesi bu sırayla karşılaştırılır.
    chapterNumber: number,
    chapterTitle: number ? row.ls_chapter_titles?.[number - 1] ?? null : null,
    storyTitle: row.ls_title ?? null,
    storyAuthorId: row.ls_author_id ?? null,
    // "Yazar beğendi" işareti avatar ve adı buradan çizer.
    storyAuthor: row.ls_author_id
      ? userRef(row.ls_author_id, row.lsu_username, row.lsu_display_name, row.lsu_profile_image)
      : null,
  };
}

function poll(row) {
  if (!row.poll_options) return null;
  const total = row.poll_options.reduce((sum, option) => sum + option.votes, 0);
  return {
    options: row.poll_options,
    totalVotes: total,
    endsAt: row.poll_ends_at?.toISOString() ?? null,
    closed: row.poll_ends_at ? row.poll_ends_at.getTime() <= Date.now() : false,
    myVote: row.my_vote ?? null,
  };
}

/** Yazara Sor yanıtı: QuestionBlock. Anonimde `asker` null (sorgu kimliği seçmez). */
function question(row) {
  if (!row.question_id) return null;
  return {
    id: String(row.question_id),
    body: row.q_body ?? '',
    anonymous: row.q_anonymous !== false,
    asker: row.qu_id ? userRef(row.qu_id, row.qu_username, row.qu_display_name, row.qu_profile_image) : null,
  };
}

function quotedPost(row, quoted) {
  if (!row.quoted_post_id) return null;
  // Silinmiş/görünmeyen alıntı: kart "Bu gönderi artık yok" gösterir.
  return quoted.get(row.quoted_post_id) ?? { id: String(row.quoted_post_id), unavailable: true };
}

export function serializePost(row, quoted) {
  return {
    id: String(row.id),
    kind: row.kind,
    eventType: row.event_type,
    author: userRef(row.author_id, row.username, row.display_name, row.profile_image),
    body: row.body,
    tags: row.tags,
    mentions: row.mention_users ?? [],
    media: row.media_kind ? { kind: row.media_kind, items: row.media } : null,
    story: story(row),
    chapter: eventChapter(row),
    quote: row.quote_text ? { text: row.quote_text } : null,
    song: row.song,
    poll: poll(row),
    chapterLink: chapterLink(row),
    spoiler: row.is_spoiler,
    theory: row.is_theory,
    authorLiked: row.author_liked === true,
    quotedPost: quotedPost(row, quoted),
    question: question(row),
    parentId: row.parent_id ? String(row.parent_id) : null,
    rootId: row.root_id ? String(row.root_id) : null,
    depth: row.depth,
    replyPolicy: row.reply_policy,
    canReply: row.can_reply === true,
    counts: {
      likes: row.own_likes ?? row.likes_count, replies: row.replies_count,
      reposts: row.own_reposts ?? row.reposts_count, quotes: row.quotes_count,
    },
    viewer: { liked: row.liked === true, reposted: row.reposted === true },
    createdAt: row.created_at.toISOString(),
  };
}
