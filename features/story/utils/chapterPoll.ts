import type { ChapterPoll } from '@/types';

/**
 * Bölüm anketinin saf mantığı (okuyucu, docs/V4-FAZ3-PLANI.md §6-§7): sunucu
 * yanıtının doğrulanması, iyimser oy ve demo verisi. Bileşen hesap yapmaz.
 */

type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw => !!value && typeof value === 'object' && !Array.isArray(value);
const count = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);

/** Sunucu yanıtı; şekli bozuksa null (kart çizilmez). */
export function parseChapterPoll(raw: unknown): ChapterPoll | null {
  if (!isRecord(raw) || typeof raw.question !== 'string' || !raw.question.trim()) return null;
  if (!Array.isArray(raw.options) || raw.options.length < 2 || raw.options.length > 4) return null;
  const options: ChapterPoll['options'] = [];
  for (const item of raw.options) {
    if (!isRecord(item) || typeof item.label !== 'string' || !item.label) return null;
    options.push(typeof item.votes === 'number' ? { label: item.label, votes: count(item.votes) } : { label: item.label });
  }
  const myVote = typeof raw.myVote === 'number' && raw.myVote >= 0 && raw.myVote < options.length ? raw.myVote : null;
  return {
    question: raw.question,
    options,
    totalVotes: count(raw.totalVotes),
    closed: raw.closed === true,
    myVote,
    notify: raw.notify === true,
    revealNext: raw.revealNext !== false,
  };
}

/** Sonuç çubukları yalnız bütün sayılar biliniyorsa (oy verildi ya da anket kapandı). */
export const pollHasResults = (poll: ChapterPoll) => (
  (poll.closed || poll.myVote !== null) && poll.options.every(option => typeof option.votes === 'number')
);

/**
 * İyimser oy: seçim hemen işaretlenir. Sayılar oy vermeden gelmediği için
 * (sunucu kuralı) bilinmiyorsa sunucu yanıtı gelene kadar sonuç çizilmez.
 */
export function pollWithMyVote(poll: ChapterPoll, option: number): ChapterPoll {
  const known = poll.options.every(item => typeof item.votes === 'number');
  return {
    ...poll,
    myVote: option,
    totalVotes: poll.totalVotes + 1,
    options: known
      ? poll.options.map((item, index) => ({ ...item, votes: (item.votes ?? 0) + (index === option ? 1 : 0) }))
      : poll.options,
  };
}

const DEMO_VOTES = [124, 58, 32];

/** Native testler › Okuyucu demo verisi: sunucusuz anket. Sayılar oy verince açılır. */
export function demoChapterPoll(): ChapterPoll {
  return {
    question: 'Nil trene binmeli miydi?',
    options: [
      { label: 'Evet, defter onu bekliyordu' },
      { label: 'Hayır, peronda kalmalıydı' },
      { label: 'Kadın onu zorla bindirdi' },
    ],
    totalVotes: DEMO_VOTES.reduce((sum, value) => sum + value, 0),
    closed: false,
    myVote: null,
    notify: false,
    revealNext: true,
  };
}

/** Demo oyu: sunucunun döneceği gövdenin aynısı (sayılar açılır). */
export function demoVoteResult(poll: ChapterPoll, option: number): ChapterPoll {
  return {
    ...poll,
    myVote: option,
    totalVotes: DEMO_VOTES.reduce((sum, value) => sum + value, 0) + 1,
    options: poll.options.map((item, index) => ({
      label: item.label,
      votes: (DEMO_VOTES[index] ?? 0) + (index === option ? 1 : 0),
    })),
  };
}
