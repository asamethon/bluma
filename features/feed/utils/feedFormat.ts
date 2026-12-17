/**
 * Akış kartlarının saf biçimlendirmeleri: kapak özeti, anket süresi ve
 * yüzdeleri, görsel ızgarası. Bileşenler hesap yapmaz, buradan okur.
 */
import type { CoverStory } from '@/components/ui/story-card/StoryCover';
import { CategoryMeta } from '@/constants/categories';
import type { FeedMediaItem, FeedPoll, FeedStory } from '../types';

export const coverOf = (story: FeedStory): CoverStory => ({
  id: story.id,
  coverImage: story.coverImage,
  category: story.category,
  isCompleted: story.isCompleted,
  chaptersCount: story.chaptersCount,
  targetAudience: story.isAdult ? 'adult' : 'all',
});

export type PollRemaining =
  | { key: 'daysLeft' | 'hoursLeft' | 'minutesLeft'; count: number }
  | { key: 'closed' }
  | null;

/** "1 gün kaldı" / "3 saat kaldı"; süresizse null. */
export function pollRemaining(poll: FeedPoll, now = Date.now()): PollRemaining {
  if (poll.closed) return { key: 'closed' };
  if (!poll.endsAt) return null;
  const minutes = Math.floor((Date.parse(poll.endsAt) - now) / 60000);
  if (minutes <= 0) return { key: 'closed' };
  if (minutes < 60) return { key: 'minutesLeft', count: minutes };
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? { key: 'hoursLeft', count: hours } : { key: 'daysLeft', count: Math.floor(hours / 24) };
}

/**
 * Tam sayı yüzdeler, toplamı 100 (en büyük artık yöntemiyle). Oy yoksa hepsi 0.
 * Okuyucunun bölüm anketi de kullanır (sayısı bilinmeyen seçenek 0 sayılır).
 */
export function pollPercents(poll: { totalVotes: number; options: readonly { votes?: number }[] }): number[] {
  const total = poll.totalVotes || poll.options.reduce((sum, option) => sum + (option.votes ?? 0), 0);
  if (!total) return poll.options.map(() => 0);
  const raw = poll.options.map(option => ((option.votes ?? 0) / total) * 100);
  const floors = raw.map(Math.floor);
  let left = 100 - floors.reduce((sum, value) => sum + value, 0);
  const order = raw.map((value, index) => ({ index, rest: value - floors[index] })).sort((a, b) => b.rest - a.rest);
  for (const { index } of order) {
    if (left <= 0) break;
    floors[index] += 1;
    left -= 1;
  }
  return floors;
}

/** Tek görselin en-boy oranı; aşırı uzun ya da geniş görseller kırpılır. */
export function singleMediaRatio(item: FeedMediaItem): number {
  if (!item.width || !item.height) return 4 / 3;
  return Math.min(Math.max(item.width / item.height, 0.75), 1.8);
}

/** Hikâye süresi: 120 dakikanın altında "96 dk", üstünde "3 sa" (tasarımdaki kısa biçim). */
export function storyDuration(minutes: number): { key: 'readingMinutesShort' | 'readingHoursShort'; count: number } {
  const safe = Math.max(Math.round(minutes || 0), 1);
  return safe < 120 ? { key: 'readingMinutesShort', count: safe } : { key: 'readingHoursShort', count: Math.round(safe / 60) };
}

/** Yeni bölüm kartında bölümün tahmini süresi: hikâye süresi / bölüm sayısı (bölüm başına süre sunucuda yok). */
export const chapterMinutes = (story: Pick<FeedStory, 'readingTime' | 'chaptersCount'>) =>
  Math.max(Math.round((story.readingTime || 0) / Math.max(story.chaptersCount, 1)), 1);

const AVATAR_TINTS = Object.entries(CategoryMeta).filter(([id]) => id !== 'other').map(([, meta]) => meta.color);

/** Görselsiz avatarın rengi: kimlikten kararlı seçim (tasarımda kişi başına ton). */
export function avatarTint(userId: string): string {
  let hash = 0;
  for (let index = 0; index < userId.length; index += 1) hash = (hash * 31 + userId.charCodeAt(index)) >>> 0;
  return AVATAR_TINTS[hash % AVATAR_TINTS.length];
}

/** Detay künyesi: "21:14 · 2 Ara 2026" (dile göre). */
export function fullTimestamp(iso: string, language: string): string {
  const date = new Date(iso);
  const time = date.toLocaleTimeString(language, { hour: '2-digit', minute: '2-digit' });
  const day = date.toLocaleDateString(language, { day: 'numeric', month: 'short', year: 'numeric' });
  return `${time} · ${day}`;
}

/** Gönderinin bağlı olduğu hikâye (bölüm bağı ya da hikâye eki): Sadık Okur rozeti bu bağlamda (PR 4.11). */
export const linkedStoryId = (post: { chapterLink: { storyId: string } | null; story: { id: string } | null }) =>
  post.chapterLink?.storyId ?? post.story?.id ?? null;
