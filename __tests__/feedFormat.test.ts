import { pollPercents, pollRemaining, singleMediaRatio } from '@/features/feed/utils/feedFormat';
import type { FeedPoll } from '@/features/feed/types';

const poll = (votes: number[], over: Partial<FeedPoll> = {}): FeedPoll => ({
  options: votes.map((count, index) => ({ label: `S${index}`, votes: count })),
  totalVotes: votes.reduce((sum, count) => sum + count, 0),
  endsAt: null, closed: false, myVote: null, ...over,
});

describe('feedFormat', () => {
  it('yüzdeler tam sayı ve toplamı 100', () => {
    expect(pollPercents(poll([59, 40, 29]))).toEqual([46, 31, 23]);
    expect(pollPercents(poll([1, 1, 1]))).toEqual([34, 33, 33]);
    expect(pollPercents(poll([0, 0]))).toEqual([0, 0]);
  });

  it('kalan süre gün, saat, dakika ya da sonuçlandı', () => {
    const now = Date.parse('2026-12-04T12:00:00.000Z');
    const at = (minutes: number) => new Date(now + minutes * 60000).toISOString();
    expect(pollRemaining(poll([1], { endsAt: at(60 * 30) }), now)).toEqual({ key: 'daysLeft', count: 1 });
    expect(pollRemaining(poll([1], { endsAt: at(150) }), now)).toEqual({ key: 'hoursLeft', count: 2 });
    expect(pollRemaining(poll([1], { endsAt: at(5) }), now)).toEqual({ key: 'minutesLeft', count: 5 });
    expect(pollRemaining(poll([1], { endsAt: at(-1) }), now)).toEqual({ key: 'closed' });
    expect(pollRemaining(poll([1], { closed: true }), now)).toEqual({ key: 'closed' });
    expect(pollRemaining(poll([1]), now)).toBeNull();
  });

  it('tek görsel oranı sınırlanır, ölçü yoksa 4:3', () => {
    expect(singleMediaRatio({ url: 'x', width: 1000, height: 4000, alt: null })).toBe(0.75);
    expect(singleMediaRatio({ url: 'x', width: 4000, height: 1000, alt: null })).toBe(1.8);
    expect(singleMediaRatio({ url: 'x', width: null, height: null, alt: null })).toBeCloseTo(4 / 3);
  });
});
