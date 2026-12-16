// Firestore dokümanı → Postgres satırı. Saf fonksiyonlar: yalnızca
// `doc.id`, `doc.data()`, `doc.ref.parent.parent.id` ve `doc.createTime`
// okunur. E-posta ve kimlik alanları bilerek alınmaz.

const BOARD_POLICIES = new Set(['everyone', 'following', 'nobody']);

/** Firestore Timestamp, Date, epoch ms ya da ISO metni → Date | null. */
function toDate(value) {
  if (!value) return null;
  if (typeof value.toDate === 'function') return value.toDate();
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === 'number' || typeof value === 'string') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  return null;
}

const text = (value, fallback = null) => (typeof value === 'string' ? value : fallback);
const count = value => (Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);
const ownerOf = doc => doc.ref.parent.parent?.id ?? null;

export function userRow(doc) {
  const data = doc.data();
  const privacy = data.privacy ?? {};
  return {
    id: doc.id,
    username: text(data.username),
    display_name: text(data.displayName, ''),
    profile_image: text(data.profileImage),
    private_account: privacy.privateAccount === true,
    discoverable: privacy.discoverable !== false,
    board_posts: BOARD_POLICIES.has(privacy.boardPosts) ? privacy.boardPosts : 'everyone',
    // Ayarlar › Gizlilik › "Sadık Okur listelerinde görün" (PR 4.11); alan yoksa açık.
    show_in_loyal_readers: data.showInLoyalReaders !== false,
    created_at: toDate(data.createdAt) ?? toDate(doc.createTime),
  };
}

/** users/{follower}/following/{followee} */
export function followRow(doc) {
  const follower = ownerOf(doc);
  if (!follower || follower === doc.id) return null;
  return { follower_id: follower, followee_id: doc.id, created_at: toDate(doc.data().createdAt) ?? toDate(doc.createTime) };
}

/** users/{blocker}/blocked/{blocked} */
export function blockRow(doc) {
  const blocker = ownerOf(doc);
  if (!blocker || blocker === doc.id) return null;
  return { blocker_id: blocker, blocked_id: doc.id, created_at: toDate(doc.data().createdAt) ?? toDate(doc.createTime) };
}

export function conversationRow(doc) {
  const data = doc.data();
  const author = text(data.authorId);
  if (!author) return null;
  return {
    id: doc.id,
    author_id: author,
    // Alan HİÇ YOKSA eski istemci: yazarın kendi panosu (types/conversation.ts).
    board_owner_id: text(data.boardOwnerId) || author,
    title: text(data.title, ''),
    content: text(data.content, ''),
    image: text(data.image),
    likes_count: count(data.likesCount),
    comments_count: count(data.commentsCount),
    is_active: data.isActive !== false,
    created_at: toDate(data.createdAt) ?? toDate(doc.createTime),
    updated_at: toDate(data.updatedAt),
  };
}

const httpUrl = value => (typeof value === 'string' && /^https?:\/\//.test(value) ? value : null);
const textArray = (value, max) => (Array.isArray(value)
  ? value.map(item => (typeof item === 'string' ? item.slice(0, max) : '')) : []);

/**
 * stories/{id} — yalnız yayındakiler dinlenir (sync/index.js). İçerik
 * (`content`) ve bölüm metinleri alınmaz. Eski kapaklar base64 olabilir:
 * yalnız http(s) adresi yansır.
 */
export function storyRow(doc) {
  const data = doc.data();
  const author = text(data.authorId);
  if (!author) return null;
  return {
    id: doc.id,
    author_id: author,
    title: text(data.title, ''),
    cover_image: httpUrl(data.coverImage),
    category: text(data.category),
    chapters_count: count(data.chaptersCount),
    views_count: count(data.viewsCount),
    reading_time: count(data.readingTime),
    is_completed: data.isCompleted === true,
    is_adult: data.targetAudience === 'adult',
    is_hidden: data.isHidden === true || Boolean(data.deletingAt),
    chapter_ids: textArray(data.chapterIds, 128),
    chapter_titles: textArray(data.chapterTitles, 200),
    ...nextChapterColumns(data.nextChapter),
    created_at: toDate(data.createdAt) ?? toDate(doc.createTime),
    updated_at: toDate(data.updatedAt),
  };
}

/** stories.nextChapter (v4 Faz 3/4): eksik ya da bozuksa plan yok sayılır. */
function nextChapterColumns(value) {
  const chapterId = value && typeof value === 'object' ? text(value.chapterId) : null;
  const at = chapterId ? toDate(value.publishAt) : null;
  if (!chapterId || !at) return { next_chapter_id: null, next_chapter_at: null, next_chapter_premiere: false };
  return { next_chapter_id: chapterId.slice(0, 128), next_chapter_at: at, next_chapter_premiere: value.premiere === true };
}

const MOODS = new Set(['rain', 'fireplace', 'cafe', 'night', 'sea']);
const textOrNull = (value, max) => (typeof value === 'string' && value.trim() ? value.slice(0, max) : null);

/** chapterExtras.song (iTunes): okuyucunun parseSong'uyla aynı süzgeç; bozuksa null. */
function chapterSong(raw) {
  if (!raw || typeof raw !== 'object' || raw.provider !== 'itunes') return null;
  const { trackId } = raw;
  const title = textOrNull(raw.title, 300);
  const artist = textOrNull(raw.artist, 300);
  const artworkUrl = httpUrl(raw.artworkUrl);
  if (!Number.isSafeInteger(trackId) || trackId <= 0 || !title || !artist || !artworkUrl) return null;
  return {
    trackId, title, artist, artworkUrl,
    durationMs: Number.isSafeInteger(raw.durationMs) && raw.durationMs > 0 ? raw.durationMs : null,
    appleMusicUrl: httpUrl(raw.appleMusicUrl),
    storefront: textOrNull(raw.storefront, 8)?.toLowerCase() ?? 'tr',
  };
}

/** stories/{storyId}/chapterExtras/{chapterId} (v4 Faz 4: soundtrack). */
export function chapterExtrasRow(doc) {
  const storyId = ownerOf(doc);
  if (!storyId) return null;
  const data = doc.data();
  const song = chapterSong(data.song);
  return {
    chapter_id: doc.id,
    story_id: storyId,
    song: song ? JSON.stringify(song) : null,
    mood: MOODS.has(data.mood) ? data.mood : null,
    has_poll: data.hasPoll === true,
    updated_at: toDate(data.updatedAt) ?? toDate(doc.updateTime) ?? new Date(),
  };
}

/** users/{uid}/storyMutes/{storyId} (v4 Faz 4: hikâye bildirimlerini kapatma). */
export function storyMuteRow(doc) {
  const userId = ownerOf(doc);
  if (!userId) return null;
  return { user_id: userId, story_id: doc.id, created_at: toDate(doc.data().createdAt) ?? toDate(doc.createTime) ?? new Date() };
}

/** Dokümanın satır anahtarı: silme olayında `data()` boş olabilir, yoldan çıkarılır. */
export const keyOf = {
  users: doc => [doc.id],
  follows: doc => [ownerOf(doc), doc.id],
  blocks: doc => [ownerOf(doc), doc.id],
  conversations: doc => [doc.id],
  stories: doc => [doc.id],
  chapter_extras_mirror: doc => [doc.id],
  story_mutes: doc => [doc.id, ownerOf(doc)],
};
