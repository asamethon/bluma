import { pollPercents } from '@/features/feed/utils/feedFormat';
import {
  demoChapterPoll, demoVoteResult, parseChapterPoll, pollHasResults, pollWithMyVote,
} from '@/features/story/utils/chapterPoll';

const open = {
  question: 'Nil trene binmeli miydi?',
  options: [{ label: 'Evet' }, { label: 'Hayır' }],
  totalVotes: 7,
  closed: false,
  myVote: null,
  notify: false,
  revealNext: true,
};

describe('bölüm anketi', () => {
  it('sunucu gövdesini okur; bozuk şekilde null', () => {
    expect(parseChapterPoll(open)).toEqual(open);
    expect(parseChapterPoll({ ...open, options: [{ label: 'tek' }] })).toBeNull();
    expect(parseChapterPoll({ ...open, question: ' ' })).toBeNull();
    expect(parseChapterPoll(null)).toBeNull();
    expect(parseChapterPoll({ ...open, revealNext: false })?.revealNext).toBe(false);
    expect(parseChapterPoll({ ...open, revealNext: undefined })?.revealNext).toBe(true);
    expect(parseChapterPoll({ ...open, myVote: 5, totalVotes: -3 })).toMatchObject({ myVote: null, totalVotes: 0 });
    expect(parseChapterPoll({ ...open, options: [{ label: 'a', votes: 2 }, { label: 'b', votes: 1.7 }] })?.options)
      .toEqual([{ label: 'a', votes: 2 }, { label: 'b', votes: 1 }]);
  });

  it('sayılar bilinmeden sonuç çizilmez; oy ya da kapanışla çizilir', () => {
    expect(pollHasResults(open)).toBe(false);
    const pending = pollWithMyVote(open, 1);
    expect(pending).toMatchObject({ myVote: 1, totalVotes: 8 });
    expect(pollHasResults(pending)).toBe(false);
    const counted = { ...open, closed: true, options: [{ label: 'Evet', votes: 5 }, { label: 'Hayır', votes: 2 }] };
    expect(pollHasResults(counted)).toBe(true);
  });

  it('sayılar biliniyorsa iyimser oy seçeneğe eklenir', () => {
    const known = { ...open, options: [{ label: 'Evet', votes: 5 }, { label: 'Hayır', votes: 2 }], myVote: null };
    const voted = pollWithMyVote(known, 1);
    expect(voted.options.map(option => option.votes)).toEqual([5, 3]);
    expect(pollPercents(voted)).toEqual([63, 37]);
  });

  it('demo oyu sonuçları açar, toplam tutarlı', () => {
    const result = demoVoteResult(demoChapterPoll(), 0);
    expect(pollHasResults(result)).toBe(true);
    expect(result.options.reduce((sum, option) => sum + (option.votes ?? 0), 0)).toBe(result.totalVotes);
    expect(pollPercents(result).reduce((sum, value) => sum + value, 0)).toBe(100);
  });
});
