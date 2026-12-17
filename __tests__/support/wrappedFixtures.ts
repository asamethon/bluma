import type { WrappedCommunityDoc, WrappedStoryRef, WrappedUserDoc } from '@/features/wrapped/types';

/** Tasarımdaki 6 durumun (Kart-sırası-ve-durumlar) sunucu dokümanı karşılıkları. */
export const NOW = new Date('2026-12-20T07:00:00.000Z');
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString();

export const story = (title: string, genre = 'mystery', chapterCount = 12): WrappedStoryRef => ({
  id: title, title, coverImage: null, genre, authorName: 'Işık', authorUsername: 'isikyazar', chapterCount,
});

export const community: WrappedCommunityDoc = { year: 2026, members: 1500, publishedStories: 135, computedAt: NOW.toISOString() };

export const base = (over: Partial<WrappedUserDoc> = {}): WrappedUserDoc => ({
  version: 1, year: 2026, joinedAt: daysAgo(288), founderNumber: null,
  visitedStories: 0, visitedByGenre: {}, topGenre: null, topGenreStory: null, onlyStory: null,
  topAuthor: null, followedAuthors: 0, likesGiven: 0, commentsWritten: 0, writer: null,
  computedAt: NOW.toISOString(), ...over,
});

const reader = { id: 'isik', displayName: 'Işık', username: 'isikyazar', profileImage: null };

export const STATES = {
  /** Dolu: okur + yazar + Kurucu. */
  defne: base({
    founderNumber: 347, visitedStories: 23, visitedByGenre: { mystery: 11, romance: 7, drama: 5 },
    topGenre: 'mystery', topGenreStory: story('Son Tren', 'mystery', 31),
    topAuthor: { ...reader, visits: 9, stories: 4 }, followedAuthors: 12, likesGiven: 312, commentsWritten: 47,
    writer: { publishedStories: 2, publishedChapters: 19, readers: 1204, newFollowers: 86, firstStory: story('Adanın Defteri', 'drama', 4) },
  }),
  /** Yazar olmayan, Kurucu değil. */
  elif: base({
    visitedStories: 9, visitedByGenre: { romance: 6, fantasy: 3 }, topGenre: 'romance',
    topAuthor: { ...reader, visits: 5, stories: 3 }, followedAuthors: 3, likesGiven: 128, commentsWritten: 0,
  }),
  /** Az etkileşimli: tek hikâye, beğeni/yorum/takip 0. */
  mert: base({
    founderNumber: 812, visitedStories: 1, visitedByGenre: { romance: 1 }, topGenre: 'romance',
    onlyStory: story('Kırık Camlar', 'romance'), topAuthor: { ...reader, visits: 1, stories: 1 },
  }),
  /** Bu ay katılan: 18 gün, 4 hikâye, takip 2 ama yazar ziyareti 1'er. */
  can: base({
    joinedAt: daysAgo(18), visitedStories: 4, visitedByGenre: { horror: 2, comedy: 2 }, topGenre: 'horror',
    topAuthor: { ...reader, visits: 1, stories: 1 }, followedAuthors: 0,
  }),
  /** Okuru olmayan yazar. */
  arda: base({
    founderNumber: 640, visitedStories: 5, visitedByGenre: { drama: 3, mystery: 2 }, topGenre: 'drama',
    topAuthor: { ...reader, visits: 4, stories: 2 }, followedAuthors: 2, likesGiven: 6, commentsWritten: 1,
    writer: { publishedStories: 1, publishedChapters: 4, readers: 0, newFollowers: 0, firstStory: story('Adanın Defteri', 'drama', 4) },
  }),
  /** Katılım tarihi yok (eski hesap). */
  eski: base({
    joinedAt: null, founderNumber: 12, visitedStories: 7, visitedByGenre: { fantasy: 4, other: 3 }, topGenre: 'fantasy',
    topAuthor: { ...reader, visits: 3, stories: 2 }, followedAuthors: 1, likesGiven: 40, commentsWritten: 12,
  }),
} satisfies Record<string, WrappedUserDoc>;
