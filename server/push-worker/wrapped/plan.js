// Kart seçiminin sunucu tarafı aynası: YALNIZ kuru çalıştırma raporu için.
// Asıl karar istemcide (features/wrapped/utils/selectCards.ts); iki tarafın aynı
// sonucu verdiği __tests__/wrappedPlanParity.test.ts ile korunur.
const ORDER = ['joined', 'founder', 'stories', 'genre', 'reader', 'author', 'traces', 'writer', 'community'];

const has = {
  joined: (d) => !!d.joinedAt && !Number.isNaN(Date.parse(d.joinedAt)),
  founder: (d) => Number.isInteger(d.founderNumber) && d.founderNumber >= 1 && d.founderNumber <= 1000,
  stories: (d) => d.visitedStories >= 1,
  genre: (d) => (d.topGenre ? d.visitedByGenre[d.topGenre] ?? 0 : 0) >= 3,
  reader: (d) => d.visitedStories > 1,
  author: (d) => !!d.topAuthor && d.topAuthor.stories >= 2,
  traces: (d) => (d.likesGiven ?? 0) > 0 || (d.commentsWritten ?? 0) > 0,
  writer: (d) => !!d.writer && d.writer.publishedStories >= 1,
  community: (_, c) => !!c && c.members > 0,
};

export const planCards = (doc, community) => ORDER.filter((id) => has[id](doc, community));
