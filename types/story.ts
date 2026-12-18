import type { FirestoreDate } from './firestore';
import type { Song } from './song';
import type { User } from './user';

export type StoryCategory =
  | 'romance'
  | 'fantasy'
  | 'mystery'
  | 'drama'
  | 'adventure'
  | 'horror'
  | 'comedy'
  | 'poetry'
  | 'sci_fi'
  | 'other';

export interface Story {
  id: string;
  title: string;
  description: string;
  content: string;
  authorId: string;
  author: User;
  coverImage?: string;
  category: StoryCategory;
  tags: string[];
  isCompleted: boolean;
  isPublished: boolean;
  chaptersCount: number;
  readingTime: number;
  likesCount: number;
  commentsCount: number;
  /** v4: paragraf yorumları (yanıtlar dahil); `commentsCount`'un içinde. Eski kayıtlarda yok. */
  paragraphCommentsCount?: number;
  viewsCount: number;
  createdAt: Date;
  updatedAt: Date;
  isPremium: boolean;
  isEditorsPick?: boolean;
  isMock?: boolean;
  bookId?: string;
  chapterNumber?: number;
  isBook?: boolean;
  language?: string;
  targetAudience?: 'all' | 'teen' | 'adult';
  contentWarnings?: string[];
  chapterTitles?: string[];
  isHidden?: boolean;
  chaptersInSubcollection?: boolean;
  chapterWordCounts?: number[];
  lastNotifiedChapterCount?: number;
  /** Silme başladı ama bitmedi: hikâye gizlidir, silme tekrar denenince tamamlanır (storyDeletion.ts). */
  deletingAt?: FirestoreDate;
  /** Bölümlerin kalıcı kimlikleri, sırayla (features/story/utils/chapterIdentity.ts). */
  chapterIds?: string[];
  /** Her bölüm metninin özeti; eski sürümün kaydırdığı içeriği tanımak için. */
  chapterHashes?: string[];
  /** Planlı sonraki bölüm (Faz 4 editörü yazar, yayında `null`). Ham hâli: `readNextChapter` ile okunur. */
  nextChapter?: {
    chapterId?: unknown;
    number?: unknown;
    title?: unknown;
    publishAt?: FirestoreDate;
    premiere?: unknown;
  } | null;
}

/** Okuyucunun ambiyans önerisi (bölümün ruh hali). */
export type ReaderMood = 'rain' | 'fireplace' | 'cafe' | 'night' | 'sea';

/** Bölüm şarkısı: aramanın yapıldığı mağaza ülkesiyle (bölge dışı uyarısı). */
export type ChapterSong = Song & { storefront: string };

/**
 * `stories/{storyId}/chapterExtras/{chapterId}`: bölümün durağan ekleri.
 * Zamanlar milisaniyeye çevrilmiş hâliyle (bkz. utils/chapterExtras).
 */
export interface ChapterExtras {
  song: ChapterSong | null;
  mood: ReaderMood | null;
  hasPoll: boolean;
  premiereStartsAt: number | null;
}

/** Planlı sonraki bölüm, okunmuş ve doğrulanmış hâliyle. */
export interface NextChapterInfo {
  chapterId: string;
  number: number;
  title: string;
  publishAt: number;
  premiere: boolean;
}

/**
 * `stories/{storyId}/scheduledChapters/{chapterId}` (v4 Faz 4, yalnız yazar):
 * planlanan bölüm, zamanı milisaniyeye çevrilmiş hâliyle (utils/scheduledDraft).
 */
export interface ScheduledChapterInfo {
  chapterId: string;
  title: string;
  content: string;
  wordCount: number;
  publishAt: number;
  premiere: boolean;
}

/** Akış servisindeki kişi künyesi ("N kişi bekliyor" avatarları). */
export interface ReaderUserRef {
  id: string;
  username: string | null;
  displayName: string;
  profileImage: string | null;
}

/**
 * Planlı bölümün hatırlatma durumu (`GET /v1/stories/:id/next-chapter`). Bekleyen
 * 3'ten azsa `waiting` null; avatarlar yalnız izleyicinin takip ettiklerinden.
 */
export interface NextChapterStatus {
  chapterId: string;
  waiting: number | null;
  waitingAvatars: ReaderUserRef[];
  reminded: boolean;
}

/** `chapterStats/{chapterId}` içindeki paragraf ve bölüm yorum sayaçları. */
export interface ChapterCommentStats {
  paragraphCounts: Record<string, number>;
  paragraphAnchors: Record<string, string>;
  commentsCount: number;
}

/**
 * Bölüm anketi (`GET /v1/chapters/:id/poll`). Oy vermeden ve anket açıkken
 * seçeneklerin oy sayıları gelmez (`votes` yok).
 */
export interface ChapterPoll {
  question: string;
  options: { label: string; votes?: number }[];
  totalVotes: number;
  closed: boolean;
  myVote: number | null;
  notify: boolean;
  /** "Sonucu sonraki bölümde açıkla" (Faz 4); eski sunucu göndermezse açık sayılır. */
  revealNext: boolean;
}

export interface Comment {
  id: string;
  storyId: string;
  userId: string;
  user: User;
  content: string;
  likesCount: number;
  createdAt: Date;
  parentId?: string;
  replies?: Comment[];
  chapterIndex?: number;
  /** Bölümün kalıcı kimliği; eski yorumlarda yok (features/story/utils/chapterIdentity.ts). */
  chapterId?: string;
  /** Paragraf yorumu (v4 Faz 3): satırın çapası, yazıldığı andaki sıra ve satır alıntısı. */
  paragraphKey?: string;
  paragraphOrder?: number;
  paragraphExcerpt?: string;
  /** Yalnız istemcide: iyimser gönderim, sunucu henüz onaylamadı ("gönderiliyor"). */
  sending?: boolean;
}
