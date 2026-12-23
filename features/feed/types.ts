/**
 * Akış API tipleri. Sözleşme: docs/AKIS-API.md (server/feed/lib/serialize.js).
 * Kimlikler metindir, zamanlar ISO 8601.
 */

import type { Song } from '@/types/song';

export interface FeedUser {
  id: string;
  username: string | null;
  displayName: string;
  profileImage: string | null;
}

export interface FeedStory {
  id: string;
  title: string;
  coverImage: string | null;
  category: string | null;
  chaptersCount: number;
  viewsCount: number;
  readingTime: number;
  isCompleted: boolean;
  /** +18: kapak örtülür, işaret görünür. */
  isAdult: boolean;
  author: FeedUser;
}

export interface FeedMediaItem {
  url: string;
  width: number | null;
  height: number | null;
  alt: string | null;
}

export type FeedSong = Song;

export interface FeedPoll {
  options: { label: string; votes: number }[];
  totalVotes: number;
  endsAt: string | null;
  closed: boolean;
  myVote: number | null;
}

export interface ChapterLink {
  storyId: string;
  chapterId: string;
  /** 1 tabanlı bugünkü sıra; bilinmiyorsa null (spoiler kararı istemcide). */
  chapterNumber: number | null;
  chapterTitle: string | null;
  storyTitle: string | null;
  storyAuthorId: string | null;
  storyAuthor: FeedUser | null;
}

export type ReplyPolicy = 'everyone' | 'following' | 'mentioned';
export type EventType = 'new_story' | 'new_chapter' | 'story_completed';
/** Kartta görünen olay: yeni bölüm prömiyerse ve oda açıksa "prömiyeri başladı" (istemci, PR 4.9). */
export type EventLabel = EventType | 'premiere_started';

export interface UnavailablePost {
  id: string;
  unavailable: true;
}

export interface Post {
  id: string;
  kind: 'post' | 'event';
  eventType: EventType | null;
  author: FeedUser;
  body: string;
  tags: string[];
  mentions: { id: string; username: string | null }[];
  media: { kind: 'image' | 'gif'; items: FeedMediaItem[] } | null;
  story: FeedStory | null;
  chapter: { id: string | null; number: number | null; title: string | null } | null;
  quote: { text: string } | null;
  song: FeedSong | null;
  poll: FeedPoll | null;
  chapterLink: ChapterLink | null;
  spoiler: boolean;
  theory: boolean;
  authorLiked: boolean;
  quotedPost: Post | UnavailablePost | null;
  /** Yazara Sor yanıtı (PR 4.10): QuestionBlock. Anonimde `asker` null. Eski sunucuda alan yok. */
  question?: PostQuestion | null;
  parentId: string | null;
  rootId: string | null;
  depth: number;
  replyPolicy: ReplyPolicy;
  canReply: boolean;
  counts: { likes: number; replies: number; reposts: number; quotes: number };
  viewer: { liked: boolean; reposted: boolean };
  createdAt: string;
}

export interface PostQuestion {
  id: string;
  body: string;
  anonymous: boolean;
  asker: FeedUser | null;
}

export interface BoardPost {
  id: string;
  author: FeedUser;
  owner: FeedUser;
  title: string;
  content: string;
  image: string | null;
  likesCount: number;
  commentsCount: number;
  createdAt: string;
}

/** Sunucudan gelen liste öğesi (bütün listelerde aynı zarf). */
export type FeedItem =
  | { type: 'post'; key: string; post: Post }
  | { type: 'repost'; key: string; by: FeedUser; /** Aynı gönderiyi paylaşan diğer takip edilenler. */ others?: number; at: string; post: Post }
  | { type: 'board'; key: string; board: BoardPost };

export interface Page<T = FeedItem> {
  items: T[];
  nextCursor: string | null;
  /** Yanıtın sunucu saati (yalnız Senin İçin; feedApi ekler, gövdede gelmez). */
  loadedAt?: string | null;
}

export interface NewCount {
  count: number;
  capped: boolean;
  authors: { id: string; displayName?: string; profileImage: string | null }[];
}

export interface ReplyThread {
  post: Post;
  replies: Post[];
  moreReplies: number;
}

export interface TrendingTag {
  tag: string;
  posts24h: number;
  totalPosts: number;
  category: string | null;
}

export interface TagHeader {
  name: string;
  totalPosts: number;
  posts24h: number;
  muted: boolean;
}

export type ReportReason = 'spam' | 'harassment' | 'hate' | 'sexual' | 'minors' | 'violence_self_harm'
  | 'untagged_spoiler' | 'other';

/** Birleşik kuyruktaki Yazara Sor sorusu (anonimde de soran yalnız admin'e görünür). */
export interface QueueQuestion {
  id: string;
  body: string;
  anonymous: boolean;
  status: string;
  recipient: FeedUser | null;
  asker: FeedUser | null;
}

/** Birleşik kuyruktaki prömiyer sohbeti mesajı. */
export interface QueueMessage {
  id: string;
  storyId: string;
  storyTitle: string | null;
  body: string;
  deleted: boolean;
  author: FeedUser | null;
}

/**
 * Moderasyon kuyruğu öğesi (GET /v1/admin/reports). PR 4.12'den beri gönderi + soru + sohbet
 * tek listede: `kind` hangi kartın dolu olduğunu söyler (eski sunucuda yok = gönderi).
 * `reports` Postgres sayısı: metin gelebilir.
 */
export interface ReportQueueItem {
  kind?: 'post' | 'question' | 'premiere_message';
  post?: Post | null;
  question?: QueueQuestion | null;
  message?: QueueMessage | null;
  reports: number | string;
  reasons: ReportReason[];
  firstAt: string;
  lastAt: string;
  entries: { reporterId: string; reason: ReportReason; note: string | null; createdAt: string }[];
}

export interface MuteList {
  users: { user: FeedUser; mutedAt: string }[];
  tags: { tag: string; mutedAt: string }[];
}

/** POST /v1/posts gövdesi. */
export interface NewPostInput {
  body: string;
  replyTo?: string;
  quotedPostId?: string;
  media?: { kind: 'image' | 'gif'; items: { url: string; width?: number; height?: number; alt?: string }[] };
  storyId?: string;
  quote?: { text: string; storyId: string };
  song?: Omit<FeedSong, 'provider'>;
  poll?: { options: string[]; durationHours: 24 | 72 | 168 };
  chapterLink?: { storyId: string; chapterId: string; spoiler: boolean; theory: boolean };
  replyPolicy?: ReplyPolicy;
}

export type FeedTab = 'for_you' | 'following';

/** Beğenen / yeniden paylaşan (yalnız yazara; GET /v1/posts/:id/likes|reposts). */
export type EngagerKind = 'likes' | 'reposts';
export interface Engager {
  user: FeedUser;
  at: string;
  /** Yazar bu kişiyi takip ediyor mu (FollowButton'ın ilk hâli). */
  isFollowing: boolean;
}
export interface EngagerPage {
  items: Engager[];
  nextCursor: string | null;
  total: number;
}
