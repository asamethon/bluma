import { base } from './wrappedFixtures';

export const reader = { id: 'isik', displayName: 'Işık', username: 'isikyazar', profileImage: null, visits: 3 };
export const rhythm = (moments: number, night: number, weekend: number) => ({ moments, night, weekend });
export const writer = { publishedStories: 2, publishedChapters: 5, readers: 0, newFollowers: 0, firstStory: null };

/** Her tip için en dar örnek (etkin set A): yalnız o tipin kuralı tutar. */
export const CASES = {
  night_owl: base({ visitedStories: 6, rhythm: rhythm(10, 4, 0) }),
  weekend: base({ visitedStories: 6, rhythm: rhythm(10, 1, 5) }),
  loyal: base({ visitedStories: 6, topAuthor: { ...reader, stories: 3 } }),
  explorer: base({ visitedStories: 6, visitedByGenre: { romance: 1, fantasy: 1, mystery: 1, drama: 1, horror: 2 } }),
  pen: base({ visitedStories: 3, writer }),
  heart: base({ visitedStories: 4, likesGiven: 7, commentsWritten: 3 }),
  devotee: base({ visitedStories: 4, visitedByGenre: { romance: 3, mystery: 1 }, topGenre: 'romance' }),
  hunter: base({ visitedStories: 4, visitedByGenre: { romance: 2, other: 2 }, topGenre: 'romance' }),
};
