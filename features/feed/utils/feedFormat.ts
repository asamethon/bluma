/**
 * Akış kartlarının saf biçimlendirmeleri: kapak özeti, anket süresi ve
 * yüzdeleri, görsel ızgarası. Bileşenler hesap yapmaz, buradan okur.
 */
import type { CoverStory } from '@/components/ui/story-card/StoryCover';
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

/** Tam sayı yüzdeler, toplamı 100 (en büyük artık yöntemiyle). Oy yoksa hepsi 0. */
export function pollPercents(poll: FeedPoll): number[] {
  const total = poll.totalVotes || poll.options.reduce((sum, option) => sum + option.votes, 0);
  if (!total) return poll.options.map(() => 0);
  const raw = poll.options.map(option => (option.votes / total) * 100);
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
